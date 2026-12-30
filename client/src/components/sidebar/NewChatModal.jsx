import { Search } from 'lucide-react';
import { useState } from 'react';
import useUserSearch from '../../hooks/useUserSearch';
import Modal from '../common/Modal';
import PeopleResults from './PeopleResults';

export default function NewChatModal({ onClose }) {
  const [query, setQuery] = useState('');
  const search = useUserSearch(query);

  return (
    <Modal title="New conversation" onClose={onClose}>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-muted" />
        <input
          autoFocus
          className="input pl-10"
          placeholder="Search by name or username"
          aria-label="Search people"
          maxLength={50}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="min-h-64">
        <PeopleResults search={search} onStarted={onClose} />
      </div>
    </Modal>
  );
}
