import { LogOut, MessageSquarePlus, MessagesSquare, Search, Settings, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import useUserSearch from '../../hooks/useUserSearch';
import Avatar from '../common/Avatar';
import ConfirmDialog from '../common/ConfirmDialog';
import EmptyState from '../common/EmptyState';
import Logo from '../common/Logo';
import Spinner from '../common/Spinner';
import ConversationItem from './ConversationItem';
import PeopleResults from './PeopleResults';

export default function Sidebar({ onNewChat }) {
  const { user, logout } = useAuth();
  const { conversations, listState, refreshConversations } = useChat();
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(false);
  const term = query.trim().toLowerCase().replace(/^@/, '');
  const search = useUserSearch(query, { enabled: Boolean(term) });
  const filtered = term
    ? conversations.filter((c) => `${c.user.name} ${c.user.username}`.toLowerCase().includes(term))
    : conversations;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between px-4 pt-3 pb-2">
        <Link to="/" aria-label="Connectify home">
          <Logo />
        </Link>
        <button type="button" className="icon-btn" onClick={onNewChat} aria-label="New conversation" title="New conversation">
          <MessageSquarePlus className="size-5" />
        </button>
      </header>

      <div className="relative px-3 pb-2">
        <Search className="pointer-events-none absolute top-3.5 left-6 size-4 text-muted" />
        <input
          className="input !bg-surface-2 px-10"
          placeholder="Search chats and people"
          aria-label="Search chats and people"
          maxLength={50}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button type="button" className="icon-btn absolute top-0.5 right-4" onClick={() => setQuery('')} aria-label="Clear search">
            <X className="size-4" />
          </button>
        )}
      </div>

      <nav className="scroll-area min-h-0 flex-1 px-2 pb-2" aria-label="Conversations">
        {term && <h2 className="px-2.5 py-2 text-xs font-bold text-muted">Conversations</h2>}
        {listState.loading ? (
          <div className="py-10 text-center">
            <Spinner label="Loading conversations" />
          </div>
        ) : listState.error && !conversations.length ? (
          <div className="p-4 text-center text-sm">
            <p className="mb-3 text-danger">{listState.error}</p>
            <button type="button" className="btn-secondary" onClick={refreshConversations}>
              Retry
            </button>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((c) => (
              <ConversationItem key={c.id} conversation={c} />
            ))}
          </ul>
        )}
        {!listState.loading && !filtered.length && !listState.error && (
          term ? (
            <p className="px-3 py-2 text-sm text-muted">No matching conversations.</p>
          ) : (
            <EmptyState icon={MessagesSquare} title="No conversations yet">
              <button type="button" className="btn-primary mt-3" onClick={onNewChat}>
                Start a conversation
              </button>
            </EmptyState>
          )
        )}
        {term && (
          <>
            <h2 className="px-2.5 pt-4 pb-2 text-xs font-bold text-muted">People</h2>
            <PeopleResults search={search} onStarted={() => setQuery('')} />
          </>
        )}
      </nav>

      <footer className="flex items-center gap-1 border-t border-line p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <Link to="/settings" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 hover:bg-surface-2">
          <Avatar user={{ ...user, isOnline: true }} size="sm" showStatus />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{user.name}</span>
            <span className="block truncate text-xs text-muted">@{user.username}</span>
          </span>
        </Link>
        <Link to="/settings" className="icon-btn" aria-label="Settings" title="Settings">
          <Settings className="size-5" />
        </Link>
        <button type="button" className="icon-btn" onClick={() => setConfirming(true)} aria-label="Log out" title="Log out">
          <LogOut className="size-5" />
        </button>
      </footer>
      {confirming && (
        <ConfirmDialog
          title="Log out?"
          message="You will need to sign in again to see your messages."
          confirmLabel="Log out"
          onConfirm={logout}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
