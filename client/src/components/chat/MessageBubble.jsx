import { Ban, Trash2 } from 'lucide-react';
import { memo, useState } from 'react';
import { formatTime } from '../../utils/format';
import MessageStatus from './MessageStatus';

function MessageBubble({ message, mine, onDelete, onRetry, onDiscard }) {
  const [selected, setSelected] = useState(false);
  const deleted = Boolean(message.deletedAt);
  const emoji = !deleted && message.messageType === 'emoji';
  const canDelete = mine && !deleted && message.id;

  return (
    <li className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <div className={`flex max-w-[85%] items-center gap-1 sm:max-w-[70%] ${mine ? 'flex-row-reverse' : ''}`}>
        <div
          // Tapping a bubble reveals the delete button on touch screens.
          onClick={() => canDelete && setSelected((s) => !s)}
          className={`min-w-0 rounded-2xl px-3.5 py-2 shadow-xs ${
            mine ? 'rounded-br-md bg-bubble-own' : 'rounded-bl-md border border-line bg-surface'
          }`}
        >
          {deleted ? (
            <p className="flex items-center gap-1.5 text-sm text-muted italic">
              <Ban className="size-3.5" /> This message was deleted
            </p>
          ) : (
            // Rendered as a text node, so any markup in a message is shown literally.
            <p className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${emoji ? 'text-4xl leading-tight' : 'text-sm leading-relaxed'}`}>
              {message.content}
            </p>
          )}
          <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-muted">
            <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
            {mine && !deleted && <MessageStatus status={message.status} />}
          </p>
        </div>
        {canDelete && (
          <button
            type="button"
            className={`icon-btn !size-8 focus-visible:opacity-100 ${selected ? '' : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'}`}
            onClick={() => {
              setSelected(false);
              onDelete(message);
            }}
            aria-label="Delete message"
            title="Delete message"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {message.status === 'failed' && (
        <p className="mt-1 flex items-center gap-3 text-xs text-danger">
          Not sent
          <button type="button" className="font-bold underline" onClick={() => onRetry(message)}>
            Retry
          </button>
          <button type="button" className="font-bold underline" onClick={() => onDiscard(message)}>
            Discard
          </button>
        </p>
      )}
    </li>
  );
}

export default memo(MessageBubble);
