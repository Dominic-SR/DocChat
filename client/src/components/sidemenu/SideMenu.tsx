import React from 'react'

const SideMenu = ({ sidebarOpen, docs, setSidebarOpen }: { sidebarOpen: boolean; docs: any[]; setSidebarOpen: (open: boolean) => void }) => {
  return (
     <>
     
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
          <h3 className="mt-6 text-sm font-semibold text-gray-400">Documents</h3>
          <ul className="list-disc pl-2 pt-3">{docs.map((d) => <li className="ml-2 pr-2 py-2 wrap-break-word" key={d.id}>{d.name} ({d.status})</li>)}</ul>
    </aside>
    </>
  )
}

export default SideMenu