import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

type Source = { id: number; documentName: string; content: string };
type Msg = { role: 'user' | 'assistant'; text: string; sources?: Source[]; tools?: string[] };

export default function App() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [docs, setDocs] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia('(min-width: 768px)').matches);

  const refresh = async () => {
    setDocs(await (await fetch(API + '/upload')).json());
    setNotes(await (await fetch(API + '/notes')).json());
  };
  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 768px)');
    const updateSidebar = (event: MediaQueryListEvent) => setSidebarOpen(event.matches);
    breakpoint.addEventListener('change', updateSidebar);
    return () => breakpoint.removeEventListener('change', updateSidebar);
  }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 4000); return () => clearInterval(t); }, []);

  async function upload(file: File) {
    const form = new FormData();
    form.append('file', file);
    await fetch(API + '/upload', { method: 'POST', body: form });
    refresh();
  }

  async function ask() {
    if (!input.trim() || busy) return;
    const question = input;
    setInput('');
    setBusy(true);
    setMessages((m) => [...m, { role: 'user', text: question }, { role: 'assistant', text: '', tools: [] }]);

    const update = (fn: (a: Msg) => Msg) =>
      setMessages((m) => [...m.slice(0, -1), fn(m[m.length - 1])]);

    const res = await fetch(API + '/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    if (!res.body) { setBusy(false); return; }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const ev = JSON.parse(line);
        if (ev.type === 'sources') update((a) => ({ ...a, sources: ev.data }));
        if (ev.type === 'token') update((a) => ({ ...a, text: a.text + ev.data }));
        if (ev.type === 'tool') update((a) => ({ ...a, tools: [...(a.tools ?? []), 'Calling ' + ev.data.name] }));
        if (ev.type === 'tool_result') update((a) => ({ ...a, tools: [...(a.tools ?? []), 'Result: ' + ev.data.result] }));
        if (ev.type === 'error') update((a) => ({ ...a, text: a.text + ' [error: ' + ev.data + ']' }));
      }
    }
    setBusy(false);
    refresh();
  }

  return (
    <div className="h-screen w-screen block m-0 relative">

     
      <main className="flex h-screen w-screen overflow-hidden">
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close side navigation"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/60 md:hidden"
          />
        )}

        <aside id="side-menu" aria-label="Side navigation" hidden={!sidebarOpen} className="fixed inset-y-0 left-0 z-40 h-screen w-[min(85vw,300px)] overflow-y-auto border-r border-gray-300 bg-black p-4 md:static md:z-auto md:w-[300px] md:shrink-0">
          <h2 className="title text-2xl font-bold">Document Chat</h2>
          {/* <nav className="mt-6 flex flex-col gap-2" aria-label="Main navigation">
            <a className="rounded px-3 py-2 hover:bg-gray-800" href="#chat">Chat</a>
            <a className="rounded px-3 py-2 hover:bg-gray-800" href="#notes">Notes</a>
          </nav> */}
          <h3 className="mt-6 text-sm font-semibold text-gray-400">Documents</h3>
          <ul className="list-disc pl-2 pt-3">{docs.map((d) => <li className="ml-2 pr-2 py-2 wrap-break-word" key={d.id}>{d.name} ({d.status})</li>)}</ul>
        </aside>

      <div className="relative min-w-0 flex-1">
        <div className="flex h-full flex-col gap-6 overflow-y-auto px-4 pt-4 pb-32 sm:px-6 md:px-8 lg:flex-row lg:justify-between lg:gap-0 lg:py-8">
          
          <div className="w-full min-w-0 lg:w-[60%]">
            <div className="mb-4 flex items-center gap-3">
              <button
                type="button"
                aria-label={sidebarOpen ? 'Hide side navigation' : 'Show side navigation'}
                aria-expanded={sidebarOpen}
                aria-controls="side-menu"
                onClick={() => setSidebarOpen((open) => !open)}
                className="rounded-lg border border-gray-600 p-2 hover:bg-gray-800"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <h3 id="chat" className='text-2xl font-bold title'>Chat</h3>
            </div>
            {messages.map((m, i) => (
              <div key={i} className="p-4 my-2 rounded-lg border border-gray-300" >
                <b>{m.role === 'user' ? 'You' : 'DocChat'}:</b> <span style={{ whiteSpace: 'pre-wrap' }}>{m.text}</span>
                {m.tools?.map((t, j) => <div key={j} style={{ fontSize: 12, color: '#666' }}>Tool: {t}</div>)}
                {m.sources && m.sources.length > 0 && (
                  <details><summary>Sources</summary>
                    {m.sources.map((s, j) => (
                      <p key={s.id} style={{ fontSize: 12 }}><b>[{j + 1}] {s.documentName}</b>: {s.content.slice(0, 200)}...</p>
                    ))}
                  </details>
                )}
              </div>
            ))}
          </div>

          <div id="notes" className="max-h-[40vh] w-full min-w-0 overflow-y-auto rounded-3xl border-2 border-gray-300 p-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] lg:max-h-[600px] lg:w-[35%]">
            <h3 className='text-2xl font-bold title'>Notes (via MCP)</h3>
            <ul className="list-disc pl-2 pt-3">{notes.map((n) => <li className="ml-2 pr-2 py-2 wrap-break-word" key={n.id}>{n.content}</li>)}</ul>
          </div>
        </div>
        
        <div className="absolute bottom-0 left-0 flex w-full items-center gap-2 border-t border-gray-300 bg-black p-3 sm:p-4">
          {/* <input type='file' accept='.pdf,.txt,.md' onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /> */}

        
        <div className="flex shrink-0 items-center">
          <label
            htmlFor="file-upload"
            className="flex h-11 w-11 cursor-pointer items-center justify-center
                  rounded-lg border-2 border-dashed border-gray-300
                  bg-white text-gray-500 transition
                  hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
          </label>

          <input
            id="file-upload"
            type="file"
            className="hidden"
            accept='.pdf,.txt,.md' onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
        </div>


        <input className="min-w-0 flex-1" value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ask()}
          placeholder='Ask about your documents...' />
        <button className="shrink-0" onClick={ask} disabled={busy}>Send</button>
        </div>
      </div>

     
      </main>


    </div>
  );
}