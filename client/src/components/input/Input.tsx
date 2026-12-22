import React from 'react'

function Input({setInput, input, ask, upload, busy}:{setInput:(input:string)=>void, input:string, ask:()=>void, upload:(file:File)=>void, busy:boolean}) {
  return (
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
  )
}

export default Input