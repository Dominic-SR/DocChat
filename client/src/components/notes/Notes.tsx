import React from 'react'

const Notes = ({notes}:{notes:any[]}) => {
  return (
     <div id="notes" className="max-h-[40vh] w-full min-w-0 overflow-y-auto rounded-3xl border-2 border-gray-300 p-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] lg:max-h-[600px] lg:w-[35%]">
        <h3 className='text-2xl font-bold title'>Notes (via MCP)</h3>
        <ul className="list-disc pl-2 pt-3">{notes?.map((n) => <li className="ml-2 pr-2 py-2 wrap-break-word" key={n.id}>{n.content}</li>)}</ul>
     </div>
  )
}

export default Notes