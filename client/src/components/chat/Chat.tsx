import {useState,useEffect} from 'react'
import SideMenu from '../sidemenu/SideMenu';
import Notes from '../notes/Notes';
import Input from '../input/Input';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
type Source = { id: number; documentName: string; content: string };
type Msg = { role: 'user' | 'assistant'; text: string; sources?: Source[]; tools?: string[] };

function Chat() {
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
     <main className="flex h-screen w-screen overflow-hidden">
        <SideMenu 
          sidebarOpen={sidebarOpen}
          docs={docs}
          setSidebarOpen={setSidebarOpen}
        />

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

         <Notes
          notes={notes}
         />
        </div>
        
        <Input 
          setInput={setInput}
          input={input}
          ask={ask}
          upload={upload}
          busy={busy}
        />
      </div>

     
      </main>
  )
}

export default Chat