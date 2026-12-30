import { ArrowDown, MessageCircle } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { formatDayLabel } from '../../utils/format';
import { keyOf } from '../../utils/messages';
import ConfirmDialog from '../common/ConfirmDialog';
import EmptyState from '../common/EmptyState';
import Spinner from '../common/Spinner';
import MessageBubble from './MessageBubble';

const NONE = [];

export default function MessageList({ conversationId, name, isTyping }) {
  const { user } = useAuth();
  const { threads, loadMessages, loadOlder, deleteMessage, retryMessage, discardMessage } = useChat();
  const thread = threads[conversationId];
  const messages = thread?.messages || NONE;
  const scroller = useRef(null);
  const content = useRef(null);
  const position = useRef({ atBottom: true, fromBottom: 0, first: null, last: null });
  const [showJump, setShowJump] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const toBottom = () => {
    const el = scroller.current;
    if (!el) return; // The observer can fire once more while the chat is closing.
    el.scrollTop = el.scrollHeight;
    position.current.atBottom = true;
    setShowJump(false);
  };

  // Stick to the newest message, but never yank the reader away from older ones.
  useLayoutEffect(() => {
    const el = scroller.current;
    const state = position.current;
    const first = messages.length ? keyOf(messages[0]) : null;
    const lastMessage = messages[messages.length - 1];
    const last = lastMessage ? keyOf(lastMessage) : null;

    if (last !== state.last) {
      if (!state.last || state.atBottom || lastMessage?.sender === user.id) toBottom();
      else setShowJump(true);
    } else if (first !== state.first) {
      el.scrollTop = el.scrollHeight - state.fromBottom; // Older page was added above.
    } else if (state.atBottom) {
      toBottom();
    }
    Object.assign(state, { first, last, fromBottom: el.scrollHeight - el.scrollTop });
  }, [messages, isTyping, user.id]);

  // Keeps the latest message visible when the keyboard opens or the composer grows.
  useEffect(() => {
    const observer = new ResizeObserver(() => position.current.atBottom && toBottom());
    observer.observe(scroller.current);
    observer.observe(content.current);
    return () => observer.disconnect();
  }, []);

  const onScroll = () => {
    const el = scroller.current;
    const state = position.current;
    state.fromBottom = el.scrollHeight - el.scrollTop;
    state.atBottom = state.fromBottom - el.clientHeight < 80;
    if (state.atBottom) setShowJump(false);
    if (el.scrollTop < 100 && thread?.hasMore) loadOlder(conversationId);
  };

  let previousDay = '';

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} onScroll={onScroll} className="scroll-area h-full px-3 py-4 sm:px-6">
        <div ref={content}>
          {thread?.error && (
            <div className="py-4 text-center text-sm">
              <p className="mb-2 text-danger">{thread.error}</p>
              <button type="button" className="btn-secondary" onClick={() => loadMessages(conversationId)}>
                Retry
              </button>
            </div>
          )}
          {thread?.loading && !messages.length && (
            <div className="py-10 text-center">
              <Spinner label="Loading messages" />
            </div>
          )}
          {thread?.hasMore && (
            <div className="mb-3 text-center">
              {thread.loadingMore ? (
                <Spinner label="Loading older messages" />
              ) : (
                <button type="button" className="btn-secondary" onClick={() => loadOlder(conversationId)}>
                  Load earlier messages
                </button>
              )}
            </div>
          )}
          {thread?.loaded && !thread.error && !messages.length && (
            <EmptyState icon={MessageCircle} title="No messages yet">
              Say hello to {name}.
            </EmptyState>
          )}
          <ul className="space-y-1.5" role="log" aria-label={`Messages with ${name}`}>
            {messages.map((message) => {
              const day = formatDayLabel(message.createdAt);
              const newDay = day !== previousDay;
              previousDay = day;
              return (
                <Fragment key={keyOf(message)}>
                  {newDay && (
                    <li className="py-2 text-center">
                      <span className="rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-muted">{day}</span>
                    </li>
                  )}
                  <MessageBubble
                    message={message}
                    mine={message.sender === user.id}
                    onDelete={setDeleting}
                    onRetry={retryMessage}
                    onDiscard={discardMessage}
                  />
                </Fragment>
              );
            })}
          </ul>
          {isTyping && (
            <div className="mt-2 flex items-center gap-2 text-xs text-muted" role="status">
              <span className="flex gap-1 rounded-2xl border border-line bg-surface px-3 py-2.5" aria-hidden="true">
                {[0, 150, 300].map((delay) => (
                  <span key={delay} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${delay}ms` }} />
                ))}
              </span>
              {name} is typing…
            </div>
          )}
        </div>
      </div>
      {showJump && (
        <button type="button" onClick={toBottom} className="btn-primary absolute bottom-3 left-1/2 -translate-x-1/2 !rounded-full shadow-lg">
          <ArrowDown className="size-4" /> New messages
        </button>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete message?"
          message="It will be removed for both of you. This cannot be undone."
          confirmLabel="Delete"
          onConfirm={() => deleteMessage(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
