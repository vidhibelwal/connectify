import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '../services/api';
import useDebounce from './useDebounce';

/** Debounced, paginated user search. Stale responses are ignored. */
export default function useUserSearch(query, { enabled = true } = {}) {
  const term = useDebounce(query.trim(), 300);
  const [state, setState] = useState({ users: [], hasMore: false, page: 1, loading: false, error: '', term: null });
  const request = useRef(0);

  const fetchPage = useCallback(
    async (page) => {
      const id = (request.current += 1);
      setState((s) => ({ ...s, loading: true, error: '' }));
      try {
        const { data } = await api.get('/users/search', { params: { q: term, page, limit: 20 } });
        if (id !== request.current) return;
        setState((s) => ({
          users: page === 1 ? data.data.users : [...s.users, ...data.data.users],
          hasMore: data.meta.hasMore,
          page,
          loading: false,
          error: '',
          term,
        }));
      } catch (error) {
        if (id === request.current) setState((s) => ({ ...s, loading: false, error: errorMessage(error), term }));
      }
    },
    [term],
  );

  useEffect(() => {
    if (enabled) fetchPage(1);
  }, [enabled, fetchPage]);

  return {
    ...state,
    loading: state.loading || state.term !== query.trim(),
    loadMore: () => fetchPage(state.page + 1),
  };
}
