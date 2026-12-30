import { Info } from 'lucide-react';
import Avatar from '../common/Avatar';

export default function UserRow({ user, onStart, onView }) {
  return (
    <li className="flex items-center gap-1">
      <button type="button" onClick={onStart} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-surface-2">
        <Avatar user={user} showStatus />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-muted">@{user.username}</span>
        </span>
      </button>
      <button type="button" className="icon-btn" onClick={onView} aria-label={`View ${user.name}'s profile`}>
        <Info className="size-4" />
      </button>
    </li>
  );
}
