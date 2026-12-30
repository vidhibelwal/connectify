import { formatDate, formatPresence } from '../../utils/format';
import Avatar from '../common/Avatar';

export default function UserProfile({ user }) {
  return (
    <div className="text-center">
      <Avatar user={user} size="xl" showStatus />
      <h3 className="mt-3 text-lg font-bold break-words">{user.name}</h3>
      <p className="text-sm text-muted">@{user.username}</p>
      <p className={`mt-1 text-xs font-semibold ${user.isOnline ? 'text-online' : 'text-muted'}`}>{formatPresence(user)}</p>
      <dl className="mt-5 space-y-3 text-left text-sm">
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-xs font-semibold text-muted">Bio</dt>
          <dd className="mt-0.5 break-words">{user.bio || 'No bio yet.'}</dd>
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-xs font-semibold text-muted">Joined</dt>
          <dd className="mt-0.5">{formatDate(user.createdAt)}</dd>
        </div>
      </dl>
    </div>
  );
}
