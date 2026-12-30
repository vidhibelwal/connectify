import { parse } from 'cookie';
import { Server } from 'socket.io';
import User from '../models/User.js';
import { COOKIE_NAME, verifyToken } from '../services/authService.js';
import { otherParticipant, requireMembership } from '../services/conversationService.js';
import { createMessage, deleteMessage, markConversationRead, markDelivered } from '../services/messageService.js';
import { ApiError } from '../utils/http.js';
import { isAllowedOrigin } from '../utils/origin.js';
import { emitToAll, emitToUsers, sessionRoom, setIo, userRoom } from '../utils/realtime.js';

const OFFLINE_GRACE_MS = 2000; // Avoids offline/online flicker on page refresh.
const MESSAGES_PER_10S = 30;

export function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    maxHttpBufferSize: 32 * 1024,
    cors: { origin: (origin, cb) => cb(null, !origin || isAllowedOrigin(origin)), credentials: true },
    allowRequest: (req, cb) => cb(null, isAllowedOrigin(req.headers.origin, req.headers.host)),
  });
  setIo(io);

  const connections = new Map(); // userId -> number of open sockets
  const offlineTimers = new Map();
  const sendLog = new Map(); // userId -> recent send timestamps

  io.use(async (socket, next) => {
    try {
      const token = parse(socket.handshake.headers.cookie || '')[COOKIE_NAME];
      if (!token) throw new Error('missing token');
      const { user, sessionId, expiresAt } = await verifyToken(token);
      socket.data = { userId: String(user._id), name: user.name, sessionId, expiresAt };
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  async function setPresence(userId, isOnline) {
    const lastSeen = new Date();
    await User.updateOne({ _id: userId }, { isOnline, lastSeen }, { timestamps: false });
    emitToAll(isOnline ? 'user_online' : 'user_offline', { userId, isOnline, lastSeen });
  }

  function rateLimited(userId) {
    const now = Date.now();
    const recent = (sendLog.get(userId) || []).filter((t) => now - t < 10_000);
    const limited = recent.length >= MESSAGES_PER_10S;
    if (!limited) recent.push(now);
    sendLog.set(userId, recent);
    return limited;
  }

  io.on('connection', (socket) => {
    const { userId, sessionId, expiresAt } = socket.data;
    const typingIn = new Map(); // conversationId -> other participant

    socket.join([userRoom(userId), sessionRoom(sessionId)]);
    const expiry = setTimeout(() => socket.disconnect(true), Math.min(expiresAt - Date.now(), 2 ** 31 - 1));

    clearTimeout(offlineTimers.get(userId));
    offlineTimers.delete(userId);
    connections.set(userId, (connections.get(userId) || 0) + 1);
    setPresence(userId, true).catch(console.error);

    /** Wraps a handler with payload checks, error reporting and an optional acknowledgement. */
    const on = (event, handler) => {
      socket.on(event, async (payload, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {};
        try {
          const data = payload && typeof payload === 'object' ? payload : {};
          reply({ success: true, ...(await handler(data)) });
        } catch (error) {
          if (!(error instanceof ApiError)) console.error(`socket ${event}`, error);
          reply({ success: false, message: error instanceof ApiError ? error.message : 'Something went wrong.' });
        }
      });
    };

    const stopTyping = (conversationId) => {
      const other = typingIn.get(conversationId);
      if (!other) return;
      typingIn.delete(conversationId);
      emitToUsers([other], 'stop_typing', { conversationId, userId });
    };

    on('join_conversation', async ({ conversationId }) => {
      await requireMembership(conversationId, userId);
      await socket.join(`conversation:${conversationId}`);
    });

    on('leave_conversation', async ({ conversationId }) => {
      if (typeof conversationId !== 'string') return;
      stopTyping(conversationId);
      await socket.leave(`conversation:${conversationId}`);
    });

    on('send_message', async ({ conversationId, content, clientId }) => {
      if (rateLimited(userId)) throw new ApiError(429, 'You are sending messages too quickly.');
      const { message } = await createMessage({ userId, conversationId, content, clientId });
      stopTyping(message.conversationId);
      return { message };
    });

    on('typing', async ({ conversationId }) => {
      const conversation = await requireMembership(conversationId, userId);
      const other = otherParticipant(conversation, userId);
      typingIn.set(conversationId, other);
      emitToUsers([other], 'typing', { conversationId, userId, name: socket.data.name });
    });

    on('stop_typing', async ({ conversationId }) => stopTyping(conversationId));

    // Sent by the recipient's client: one message ID, or nothing for "everything pending".
    on('message_delivered', async ({ messageId }) => ({ count: await markDelivered(userId, messageId) }));

    on('message_read', async ({ conversationId }) => ({ count: await markConversationRead(userId, conversationId) }));

    on('delete_message', async ({ messageId }) => ({ message: await deleteMessage(userId, messageId) }));

    socket.on('disconnect', () => {
      clearTimeout(expiry);
      for (const conversationId of [...typingIn.keys()]) stopTyping(conversationId);
      const remaining = (connections.get(userId) || 1) - 1;
      if (remaining > 0) return connections.set(userId, remaining);
      connections.delete(userId);
      sendLog.delete(userId);
      offlineTimers.set(
        userId,
        setTimeout(() => {
          offlineTimers.delete(userId);
          setPresence(userId, false).catch(console.error);
        }, OFFLINE_GRACE_MS),
      );
    });
  });

  io.cleanup = () => {
    for (const timer of offlineTimers.values()) clearTimeout(timer);
  };
  return io;
}
