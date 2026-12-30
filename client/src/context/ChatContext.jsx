import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useMatch, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { errorMessage } from '../services/api';
import { createClientId, keyOf, mergeMessages, sortConversations } from '../utils/messages';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';

const ChatContext = createContext(null);
export const useChat = () => useContext(ChatContext);

const emptyThread = { messages: [], hasMore: false, loading: false, loadingMore: false, loaded: false, error: '' };

export function ChatProvider({ children }) {
  const { user, setUser, checkSession } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const activeId = useMatch('/chat/:conversationId')?.params.conversationId || null;

  const [conversations, setConversations] = useState([]);
  const [listState, setListState] = useState({ loading: true, error: '' });
  const [threads, setThreads] = useState({});
  const [typing, setTyping] = useState({});
  const [presence, setPresence] = useState({});
  const [connection, setConnection] = useState('connecting');

  const socketRef = useRef(null);
  const drafts = useRef(new Map());
  const typingTimers = useRef(new Map());
  const seen = useRef(new Set());
  const latest = useRef({});
  useEffect(() => {
    latest.current = { activeId, conversations, threads, settings, navigate };
  });

  const patchThread = useCallback((id, update) => {
    setThreads((all) => {
      const current = all[id] || emptyThread;
      return { ...all, [id]: { ...current, ...update(current) } };
    });
  }, []);

  const patchConversation = useCallback((id, update) => {
    setConversations((list) => sortConversations(list.map((c) => (c.id === id ? { ...c, ...update(c) } : c))));
  }, []);

  const upsertConversation = useCallback((conversation) => {
    setConversations((list) => sortConversations([...list.filter((c) => c.id !== conversation.id), conversation]));
  }, []);

  const fetchConversation = useCallback(
    async (id) => {
      const { data } = await api.get(`/conversations/${id}`);
      upsertConversation(data.data.conversation);
      return data.data.conversation;
    },
    [upsertConversation],
  );

  const refreshConversations = useCallback(async () => {
    try {
      const all = [];
      for (let page = 1, more = true; more; page += 1) {
        const { data } = await api.get('/conversations', { params: { page, limit: 100 } });
        all.push(...data.data.conversations);
        more = data.meta.hasMore;
      }
      setConversations(sortConversations(all));
      setListState({ loading: false, error: '' });
      // Everything just fetched has reached this device.
      if (socketRef.current?.connected) socketRef.current.emit('message_delivered', {});
    } catch (error) {
      setListState({ loading: false, error: errorMessage(error) });
    }
  }, []);

  /** Loads the newest page. Unsent messages and ones that arrived meanwhile are kept. */
  const loadMessages = useCallback(
    async (id) => {
      patchThread(id, () => ({ loading: true, error: '' }));
      try {
        const { data } = await api.get(`/messages/${id}`);
        const page = data.data.messages;
        const newest = page.length ? new Date(page[page.length - 1].createdAt) : 0;
        patchThread(id, (t) => {
          const keep = t.messages.filter((m) => !m.id || new Date(m.createdAt) > newest);
          const known = t.messages.filter((m) => page.some((p) => p.id === m.id));
          return {
            messages: mergeMessages(mergeMessages(known, page), keep),
            hasMore: data.meta.hasMore,
            loading: false,
            loaded: true,
          };
        });
      } catch (error) {
        patchThread(id, () => ({ loading: false, error: errorMessage(error) }));
      }
    },
    [patchThread],
  );

  const loadOlder = useCallback(
    async (id) => {
      const thread = latest.current.threads[id];
      const first = thread?.messages.find((m) => m.id);
      if (!thread?.hasMore || thread.loadingMore || !first) return;
      latest.current.threads = { ...latest.current.threads, [id]: { ...thread, loadingMore: true } };
      patchThread(id, () => ({ loadingMore: true }));
      try {
        const { data } = await api.get(`/messages/${id}`, { params: { before: first.id } });
        patchThread(id, (t) => ({
          messages: mergeMessages(t.messages, data.data.messages),
          hasMore: data.meta.hasMore,
          loadingMore: false,
        }));
      } catch (error) {
        patchThread(id, () => ({ loadingMore: false }));
        toast.error(errorMessage(error));
      }
    },
    [patchThread],
  );

  const applyMessage = useCallback(
    (message) => {
      const id = message.conversationId;
      setThreads((all) =>
        all[id] ? { ...all, [id]: { ...all[id], messages: mergeMessages(all[id].messages, [message]) } } : all,
      );
      setConversations((list) =>
        sortConversations(
          list.map((c) => {
            if (c.id !== id) return c;
            if (c.lastMessage && new Date(c.lastMessage.createdAt) > new Date(message.createdAt)) return c;
            return { ...c, lastMessage: message, lastMessageAt: message.createdAt };
          }),
        ),
      );
    },
    [],
  );

  const setTypingFor = useCallback((conversationId, active) => {
    clearTimeout(typingTimers.current.get(conversationId));
    setTyping((t) => ({ ...t, [conversationId]: active }));
    // Safety net in case the "stop_typing" event is lost.
    if (active) typingTimers.current.set(conversationId, setTimeout(() => setTyping((t) => ({ ...t, [conversationId]: false })), 5000));
  }, []);

  const notify = useCallback((conversation, message) => {
    const { activeId: open, settings: prefs, navigate: go } = latest.current;
    const hidden = document.visibilityState !== 'visible';
    if (!hidden && open === conversation.id) return;
    const title = conversation.user.name;
    const body = message.content.slice(0, 120);
    if (hidden) {
      if (prefs.browser && window.Notification?.permission === 'granted') {
        try {
          const note = new Notification(title, { body, tag: conversation.id, icon: '/favicon.svg' });
          note.onclick = () => {
            window.focus();
            go(`/chat/${conversation.id}`);
            note.close();
          };
        } catch {
          // Some mobile browsers only allow notifications from a service worker.
        }
      }
    } else if (prefs.toasts) {
      toast(
        (t) => (
          <button
            className="max-w-64 text-left"
            onClick={() => {
              toast.dismiss(t.id);
              go(`/chat/${conversation.id}`);
            }}
          >
            <strong className="block">{title}</strong>
            <span className="line-clamp-2 break-all text-muted">{body}</span>
          </button>
        ),
        { id: `message-${conversation.id}` },
      );
    }
  }, []);

  /** Sends through the socket, or over REST while the socket is down. Retries are idempotent. */
  const deliver = useCallback(
    async (message) => {
      const { conversationId, content, clientId } = message;
      const payload = { conversationId, content, clientId };
      try {
        let saved;
        const socket = socketRef.current;
        if (socket?.connected) {
          const reply = await socket.timeout(8000).emitWithAck('send_message', payload);
          if (!reply.success) throw Object.assign(new Error(reply.message), { rejected: true });
          saved = reply.message;
        } else {
          saved = (await api.post('/messages', payload)).data.data.message;
        }
        applyMessage(saved);
      } catch (error) {
        const reason = error.rejected ? error.message : error.isAxiosError ? errorMessage(error) : 'No response from the server.';
        const retryable = !error.rejected && !(error.response?.status < 500);
        patchThread(conversationId, (t) => ({
          messages: t.messages.map((m) =>
            m.clientId === clientId && !m.id ? { ...m, status: 'failed', error: reason, retryable } : m,
          ),
        }));
        toast.error(`Message not sent. ${reason}`, { id: 'send-failed' });
      }
    },
    [applyMessage, patchThread],
  );

  const sendMessage = useCallback(
    (conversationId, content) => {
      const message = {
        id: null,
        clientId: createClientId(),
        conversationId,
        sender: user.id,
        content,
        messageType: 'text',
        status: 'sending',
        createdAt: new Date().toISOString(),
      };
      patchThread(conversationId, (t) => ({ messages: [...t.messages, message] }));
      deliver(message);
    },
    [user.id, patchThread, deliver],
  );

  const retryMessage = useCallback(
    (message) => {
      patchThread(message.conversationId, (t) => ({
        messages: t.messages.map((m) => (keyOf(m) === keyOf(message) ? { ...m, status: 'sending' } : m)),
      }));
      deliver(message);
    },
    [patchThread, deliver],
  );

  const discardMessage = useCallback(
    (message) => {
      patchThread(message.conversationId, (t) => ({ messages: t.messages.filter((m) => keyOf(m) !== keyOf(message)) }));
    },
    [patchThread],
  );

  const deleteMessage = useCallback(
    async (message) => {
      try {
        const socket = socketRef.current;
        if (socket?.connected) {
          const reply = await socket.timeout(8000).emitWithAck('delete_message', { messageId: message.id });
          if (!reply.success) throw new Error(reply.message);
          applyMessage(reply.message);
        } else {
          applyMessage((await api.delete(`/messages/${message.id}`)).data.data.message);
        }
        toast.success('Message deleted');
      } catch (error) {
        toast.error(error.isAxiosError ? errorMessage(error) : error.message || 'Could not delete the message.');
      }
    },
    [applyMessage],
  );

  const markRead = useCallback(async (conversationId) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    try {
      const reply = await socket.timeout(8000).emitWithAck('message_read', { conversationId });
      if (reply.success && reply.count === 0) {
        setConversations((list) => list.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)));
      }
    } catch {
      // It is marked again the next time the conversation is open and connected.
    }
  }, []);

  const startConversation = useCallback(
    async (userId) => {
      try {
        const { data } = await api.post('/conversations', { userId });
        upsertConversation(data.data.conversation);
        navigate(`/chat/${data.data.conversation.id}`);
        return true;
      } catch (error) {
        toast.error(errorMessage(error));
        return false;
      }
    },
    [upsertConversation, navigate],
  );

  const forgetConversation = useCallback((id) => {
    setConversations((list) => list.filter((c) => c.id !== id));
    setThreads((all) => {
      const next = { ...all };
      delete next[id];
      return next;
    });
    drafts.current.delete(id);
    if (latest.current.activeId === id) latest.current.navigate('/');
  }, []);

  const removeConversation = useCallback(
    async (id) => {
      try {
        await api.delete(`/conversations/${id}`);
        forgetConversation(id);
        toast.success('Conversation deleted');
      } catch (error) {
        toast.error(errorMessage(error));
      }
    },
    [forgetConversation],
  );

  const emit = useCallback((event, payload) => {
    if (socketRef.current?.connected) socketRef.current.emit(event, payload);
  }, []);

  useEffect(() => {
    refreshConversations();
    const socket = io({ withCredentials: true, autoConnect: false });
    socketRef.current = socket;
    let retryTimer;
    let disposed = false;

    // Socket.IO does not retry by itself after the server closes or rejects a connection
    // (server restart, expired session), so keep trying while the session is valid.
    const keepReconnecting = () => {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(async () => {
        if (disposed || socket.connected) return;
        if (await checkSession()) socket.connect();
        if (!disposed) keepReconnecting();
      }, 3000);
    };

    socket.on('connect', async () => {
      clearTimeout(retryTimer);
      setConnection('connected');
      setPresence({});
      const open = latest.current.activeId;
      if (open) socket.emit('join_conversation', { conversationId: open });
      await refreshConversations();
      // Catch up on anything missed while disconnected, then resend what is still waiting.
      const { threads: current } = latest.current;
      // Cached history of other chats may be stale, so drop it, but never drop unsent messages.
      setThreads((all) =>
        Object.fromEntries(
          Object.entries(all).flatMap(([id, thread]) => {
            if (id === open) return [[id, thread]];
            const unsent = thread.messages.filter((m) => !m.id);
            return unsent.length ? [[id, { ...emptyThread, messages: unsent }]] : [];
          }),
        ),
      );
      if (open) loadMessages(open);
      Object.values(current)
        .flatMap((t) => t.messages)
        .filter((m) => m.status === 'failed' && m.retryable)
        .forEach((m) => deliver(m));
    });
    socket.on('disconnect', (reason) => {
      setConnection('offline');
      setTyping({});
      if (reason === 'io server disconnect') keepReconnecting();
    });
    socket.on('connect_error', (error) => {
      setConnection('offline');
      if (error.message === 'Unauthorized') keepReconnecting();
    });

    const onPresence = ({ userId, isOnline, lastSeen }) =>
      setPresence((p) => ({ ...p, [userId]: { isOnline, lastSeen } }));
    socket.on('user_online', onPresence);
    socket.on('user_offline', onPresence);

    socket.on('user_updated', ({ user: updated }) => {
      setConversations((list) => list.map((c) => (c.user.id === updated.id ? { ...c, user: updated } : c)));
      if (updated.id === user.id) setUser((me) => me && { ...me, ...updated, email: me.email });
    });

    socket.on('receive_message', async ({ message }) => {
      if (seen.current.has(message.id)) return;
      seen.current.add(message.id);
      applyMessage(message);
      const mine = message.sender === user.id;
      if (!mine) {
        socket.emit('message_delivered', { messageId: message.id });
        setTypingFor(message.conversationId, false);
      }
      let conversation = latest.current.conversations.find((c) => c.id === message.conversationId);
      if (!conversation) {
        conversation = await fetchConversation(message.conversationId).catch(() => null);
      } else if (!mine) {
        patchConversation(conversation.id, (c) => ({ unreadCount: c.unreadCount + 1 }));
      }
      if (conversation && !mine) notify(conversation, message);
    });

    const onReceipt = (status) => ({ conversationId, messageIds, userId }) => {
      // My own receipts only matter for the unread badge (possibly read in another tab).
      if (userId === user.id) {
        if (status === 'read') {
          patchConversation(conversationId, (c) => ({ unreadCount: Math.max(0, c.unreadCount - messageIds.length) }));
        }
        return;
      }
      const ids = new Set(messageIds);
      const upgrade = (m) =>
        m && ids.has(m.id) && (status === 'read' || m.status !== 'read') ? { ...m, status } : m;
      patchThread(conversationId, (t) => ({ messages: t.messages.map(upgrade) }));
      patchConversation(conversationId, (c) => ({ lastMessage: upgrade(c.lastMessage) }));
    };
    socket.on('message_delivered', onReceipt('delivered'));
    socket.on('message_read', onReceipt('read'));

    socket.on('delete_message', ({ message }) => {
      applyMessage(message);
      fetchConversation(message.conversationId).catch(() => {});
    });
    socket.on('conversation_deleted', ({ conversationId }) => forgetConversation(conversationId));
    socket.on('typing', ({ conversationId }) => setTypingFor(conversationId, true));
    socket.on('stop_typing', ({ conversationId }) => setTypingFor(conversationId, false));

    socket.connect();
    const timers = typingTimers.current;
    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      timers.forEach(clearTimeout);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      toast.dismiss();
    };
  }, [
    user.id, setUser, checkSession, refreshConversations, loadMessages, deliver, applyMessage, fetchConversation,
    patchConversation, patchThread, forgetConversation, setTypingFor, notify,
  ]);

  const unreadTotal = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  useEffect(() => {
    document.title = unreadTotal ? `(${unreadTotal}) Connectify` : 'Connectify';
    return () => {
      document.title = 'Connectify';
    };
  }, [unreadTotal]);

  const withPresence = useCallback((person) => (person ? { ...person, ...presence[person.id] } : person), [presence]);

  const value = useMemo(
    () => ({
      activeId, conversations, listState, threads, typing, connection, drafts, withPresence, refreshConversations,
      fetchConversation, loadMessages, loadOlder, sendMessage, retryMessage, discardMessage, deleteMessage, markRead,
      startConversation, removeConversation, emit,
    }),
    [
      activeId, conversations, listState, threads, typing, connection, withPresence, refreshConversations,
      fetchConversation, loadMessages, loadOlder, sendMessage, retryMessage, discardMessage, deleteMessage, markRead,
      startConversation, removeConversation, emit,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
