import { useEffect, useState } from 'react';
import Chat from './components/chat/Chat';


export default function App() {
  return (
    <div className="h-screen w-screen block m-0 relative">
     <Chat />
    </div>
  );
}