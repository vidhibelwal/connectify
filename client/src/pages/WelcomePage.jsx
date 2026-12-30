import { CheckCheck, MessageSquarePlus, Search, ShieldCheck } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import Avatar from '../components/common/Avatar';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';

const tips = [
  [Search, 'Find people', 'Search by name or username and start a private chat.'],
  [CheckCheck, 'Know it arrived', 'One tick is sent, two is delivered, coloured is read.'],
  [ShieldCheck, 'Yours only', 'Only the two people in a chat can open it.'],
];

export default function WelcomePage() {
  const { user } = useAuth();
  const { conversations, withPresence } = useChat();
  const { openNewChat } = useOutletContext();

  return (
    <div className="scroll-area flex-1 p-6 lg:p-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <header>
          <h1 className="text-2xl font-extrabold tracking-tight break-words">Welcome, {user.name.split(' ')[0]}</h1>
          <p className="mt-1 text-muted">Conversations that bring us closer.</p>
        </header>

        <section className="card flex flex-wrap items-center gap-4">
          <Avatar user={user} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{user.name}</p>
            <p className="truncate text-sm text-muted">@{user.username}</p>
            <p className="mt-1 text-sm break-words">{user.bio || 'Add a bio so people know who you are.'}</p>
          </div>
          <Link to="/settings" className="btn-secondary">
            Edit profile
          </Link>
        </section>

        <ul className="grid gap-3 lg:grid-cols-3">
          {tips.map(([Icon, title, text]) => (
            <li key={title} className="card">
              <Icon className="mb-2 size-5 text-brand" />
              <h2 className="text-sm font-bold">{title}</h2>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ul>

        <section className="card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">Recent conversations</h2>
            <button type="button" className="btn-primary" onClick={openNewChat}>
              <MessageSquarePlus className="size-4" /> New conversation
            </button>
          </div>
          {conversations.length === 0 ? (
            <p className="text-sm text-muted">Nothing here yet. Start your first conversation.</p>
          ) : (
            <ul className="divide-y divide-line">
              {conversations.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <Link to={`/chat/${c.id}`} className="flex items-center gap-3 rounded-lg py-2.5 hover:bg-surface-2">
                    <Avatar user={withPresence(c.user)} size="sm" showStatus />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{c.user.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {!c.lastMessage ? 'No messages yet' : c.lastMessage.deletedAt ? 'Message deleted' : c.lastMessage.content}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
