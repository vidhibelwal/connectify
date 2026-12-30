import { useState } from 'react';
import { useChat } from '../../context/ChatContext';
import Modal from '../common/Modal';
import Spinner from '../common/Spinner';
import UserProfile from '../user/UserProfile';
import UserRow from './UserRow';

/** Search results for people, with a profile preview. */
export default function PeopleResults({ search, onStarted }) {
  const { withPresence, startConversation } = useChat();
  const [viewing, setViewing] = useState(null);

  const start = async (user) => {
    if (await startConversation(user.id)) {
      setViewing(null);
      onStarted?.();
    }
  };

  return (
    <>
      {search.error && <p className="p-3 text-sm text-danger">{search.error}</p>}
      <ul>
        {search.users.map((user) => (
          <UserRow key={user.id} user={withPresence(user)} onStart={() => start(user)} onView={() => setViewing(user)} />
        ))}
      </ul>
      {search.loading && (
        <div className="py-4 text-center">
          <Spinner label="Searching" />
        </div>
      )}
      {!search.loading && !search.error && search.users.length === 0 && (
        <p className="px-3 py-4 text-center text-sm text-muted">No people found. Try another name or username.</p>
      )}
      {!search.loading && search.hasMore && (
        <button type="button" className="btn-secondary mt-2 w-full" onClick={search.loadMore}>
          Show more
        </button>
      )}
      {viewing && (
        <Modal title="Profile" onClose={() => setViewing(null)}>
          <UserProfile user={withPresence(viewing)} />
          <button type="button" className="btn-primary mt-4 w-full" onClick={() => start(viewing)}>
            Send a message
          </button>
        </Modal>
      )}
    </>
  );
}
