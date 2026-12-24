// import { CiSettings } from "react-icons/ci";

const SideMenu = ({ sidebarOpen, docs, setSidebarOpen, userName, onLogout, logoutError }: {
  sidebarOpen: boolean;
  docs: any[];
  setSidebarOpen: (open: boolean) => void;
  userName: string;
  onLogout: () => void;
  logoutError: string;
}) => {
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
     <aside id="side-menu" aria-label="Side navigation" hidden={!sidebarOpen} className="fixed inset-y-0 left-0 z-40 h-screen w-[min(85vw,300px)] overflow-y-auto border-r border-gray-300 p-4 md:static md:z-auto md:w-[300px] md:shrink-0">
       <div className="relative h-full">
          <h2 className="title text-2xl font-bold">Document Chat</h2>
          <h3 className="mt-6 text-sm font-semibold text-gray-400">Documents</h3>
          <ul className="list-disc pl-2 pt-3">{docs.map((d) => <li className="ml-2 pr-2 py-2 wrap-break-word" key={d.id}>{d.name} ({d.status})</li>)}</ul>
        <div className="absolute bottom-0 left-0 w-full border-t border-gray-300 p-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="truncate font-semibold">{userName}</h4>
            <button type="button" className="shrink-0 text-sm text-gray-300 hover:text-white" onClick={onLogout}>
              Sign out
            </button>
          </div>
          {logoutError && <p className="mt-2 text-sm text-red-300" role="alert">{logoutError}</p>}
        </div>
        </div>
    </aside>
    </>
  )
}

export default SideMenu