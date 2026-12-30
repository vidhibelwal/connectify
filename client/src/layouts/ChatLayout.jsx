import { WifiOff } from 'lucide-react';
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import NewChatModal from '../components/sidebar/NewChatModal';
import Sidebar from '../components/sidebar/Sidebar';
import { useChat } from '../context/ChatContext';

export default function ChatLayout() {
  const { connection } = useChat();
  const atHome = useLocation().pathname === '/';
  const [newChat, setNewChat] = useState(false);
  const openNewChat = () => setNewChat(true);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {connection === 'offline' && (
        <div role="status" className="flex items-center justify-center gap-2 bg-amber-100 px-3 py-1.5 text-center text-xs font-semibold text-amber-900">
          <WifiOff className="size-3.5 shrink-0" /> Connection lost. Reconnecting…
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        {/* On phones the list and the open screen take turns; from tablet up they sit side by side. */}
        <aside className={`${atHome ? 'block' : 'hidden md:block'} w-full shrink-0 border-line bg-surface md:w-80 md:border-r`}>
          <Sidebar onNewChat={openNewChat} />
        </aside>
        <main className={`${atHome ? 'hidden md:flex' : 'flex'} min-w-0 flex-1 flex-col`}>
          <Outlet context={{ openNewChat }} />
        </main>
      </div>
      {newChat && <NewChatModal onClose={() => setNewChat(false)} />}
    </div>
  );
}
