import { Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../../services/api';
import { useChat } from '../../context/ChatContext';
import { formatDate } from '../../utils/format';
import ConfirmDialog from '../common/ConfirmDialog';
import UserProfile from '../user/UserProfile';

export default function InfoPanel({ conversation, user, onClose }) {
  const { removeConversation } = useChat();
  const [count, setCount] = useState(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let current = true;
    api
      .get(`/conversations/${conversation.id}`)
      .then(({ data }) => current && setCount(data.data.conversation.messageCount))
      .catch(() => current && setCount(null));
    return () => {
      current = false;
    };
  }, [conversation.id, conversation.lastMessage?.id, conversation.lastMessage?.deletedAt]);

  return (
    <aside
      aria-label="Conversation information"
      className="absolute inset-y-0 right-0 z-30 flex w-full flex-col border-line bg-surface shadow-xl sm:w-80 sm:border-l lg:static lg:shrink-0 lg:shadow-none xl:w-80"
    >
      <header className="flex min-h-16 items-center justify-between border-b border-line pr-2 pl-4">
        <h2 className="font-bold">Details</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
          <X className="size-5" />
        </button>
      </header>
      <div className="scroll-area min-h-0 flex-1 p-5">
        <UserProfile user={user} />
        <dl className="mt-3 space-y-2 rounded-xl bg-surface-2 p-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Messages</dt>
            <dd className="font-semibold">{count ?? '–'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Chat started</dt>
            <dd className="text-right font-semibold">{formatDate(conversation.createdAt)}</dd>
          </div>
        </dl>
        <button type="button" className="btn-danger mt-4 w-full" onClick={() => setConfirming(true)}>
          <Trash2 className="size-4" /> Delete conversation
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Delete conversation?"
          message={`This clears the history for you only. ${user.name} keeps their copy.`}
          confirmLabel="Delete"
          onConfirm={() => removeConversation(conversation.id)}
          onClose={() => setConfirming(false)}
        />
      )}
    </aside>
  );
}
