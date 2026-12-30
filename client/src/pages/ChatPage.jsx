import { ArrowLeft, MessageCircleOff, PanelRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import InfoPanel from '../components/chat/InfoPanel';
import MessageInput from '../components/chat/MessageInput';
import MessageList from '../components/chat/MessageList';
import Avatar from '../components/common/Avatar';
import EmptyState from '../components/common/EmptyState';
import Spinner from '../components/common/Spinner';
import { useChat } from '../context/ChatContext';
import usePageVisible from '../hooks/usePageVisible';
import { errorMessage } from '../services/api';
import { formatPresence } from '../utils/format';

export default function ChatPage() {
  const { conversationId } = useParams();
  const { conversations, listState, threads, typing, connection, withPresence, fetchConversation, loadMessages, markRead, emit } = useChat();
  const conversation = conversations.find((c) => c.id === conversationId);
  const [failure, setFailure] = useState({ id: null, message: '' });
  const [showInfo, setShowInfo] = useState(() => window.matchMedia('(min-width: 1280px)').matches);
  const visible = usePageVisible();
  const known = Boolean(conversation);
  const loaded = threads[conversationId]?.loaded;
  const unread = conversation?.unreadCount || 0;

  // A conversation opened by URL may not be in the list (yet), or may not be ours at all.
  useEffect(() => {
    if (!listState.loading && !known) {
      fetchConversation(conversationId).catch((error) => setFailure({ id: conversationId, message: errorMessage(error) }));
    }
  }, [conversationId, known, listState.loading, fetchConversation]);

  useEffect(() => {
    if (!known) return undefined;
    loadMessages(conversationId);
    emit('join_conversation', { conversationId });
    return () => emit('leave_conversation', { conversationId });
  }, [conversationId, known, loadMessages, emit]);

  useEffect(() => {
    if (visible && loaded && unread > 0 && connection === 'connected') markRead(conversationId);
  }, [conversationId, visible, loaded, unread, connection, markRead]);

  if (!conversation) {
    return (
      <div className="grid flex-1 place-items-center">
        {failure.id === conversationId ? (
          <EmptyState icon={MessageCircleOff} title="Conversation unavailable">
            <p>{failure.message}</p>
            <Link to="/" className="btn-primary mt-4">
              Back to chats
            </Link>
          </EmptyState>
        ) : (
          <Spinner label="Opening conversation" />
        )}
      </div>
    );
  }

  const user = withPresence(conversation.user);
  const isTyping = Boolean(typing[conversationId]);

  return (
    <div className="relative flex min-h-0 flex-1">
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-16 items-center gap-2 border-b border-line bg-surface px-2 sm:px-4">
          <Link to="/" className="icon-btn md:hidden" aria-label="Back to conversations">
            <ArrowLeft className="size-5" />
          </Link>
          <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setShowInfo(true)}>
            <Avatar user={user} size="sm" showStatus />
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">{user.name}</span>
              <span className={`block truncate text-xs ${user.isOnline || isTyping ? 'font-semibold text-online' : 'text-muted'}`}>
                {isTyping ? 'typing…' : formatPresence(user)}
              </span>
            </span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowInfo((s) => !s)}
            aria-label="Toggle conversation details"
            aria-pressed={showInfo}
          >
            <PanelRight className="size-5" />
          </button>
        </header>
        <MessageList key={`list-${conversationId}`} conversationId={conversationId} name={user.name} isTyping={isTyping} />
        <MessageInput key={`input-${conversationId}`} conversationId={conversationId} />
      </section>
      {showInfo && <InfoPanel key={conversationId} conversation={conversation} user={user} onClose={() => setShowInfo(false)} />}
    </div>
  );
}
