import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { formatListTime } from '../../utils/format';
import MessageStatus from '../chat/MessageStatus';
import Avatar from '../common/Avatar';

export default function ConversationItem({ conversation }) {
  const { user } = useAuth();
  const { activeId, typing, withPresence } = useChat();
  const other = withPresence(conversation.user);
  const last = conversation.lastMessage;
  const active = activeId === conversation.id;
  const unread = active ? 0 : conversation.unreadCount;
  const mine = last?.sender === user.id;

  return (
    <li>
      <Link
        to={`/chat/${conversation.id}`}
        aria-current={active ? 'page' : undefined}
        className={`flex items-center gap-3 rounded-xl p-2.5 transition-colors ${active ? 'bg-brand-soft' : 'hover:bg-surface-2'}`}
      >
        <Avatar user={other} showStatus />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-bold">{other.name}</span>
            {last && (
              <time className={`shrink-0 text-[11px] ${unread ? 'font-bold text-brand-ink' : 'text-muted'}`}>
                {formatListTime(last.createdAt)}
              </time>
            )}
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted">
              {typing[conversation.id] ? (
                <span className="font-semibold text-online">typing…</span>
              ) : (
                <>
                  {last && mine && !last.deletedAt && <MessageStatus status={last.status} />}
                  <span className={`truncate ${unread ? 'font-semibold text-ink' : ''}`}>
                    {!last ? 'No messages yet' : last.deletedAt ? 'Message deleted' : last.content}
                  </span>
                </>
              )}
            </span>
            {unread > 0 && (
              <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 text-[11px] leading-5 font-bold text-white">
                {unread > 99 ? '99+' : unread}
                <span className="sr-only"> unread</span>
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}
