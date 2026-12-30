import Message from '../models/Message.js';
import { clearedDate, requireMembership } from '../services/conversationService.js';
import { createMessage, deleteMessage, markMessageRead } from '../services/messageService.js';
import { ApiError, send } from '../utils/http.js';
import { serializeMessage } from '../utils/serialize.js';

/** Cursor pagination: returns the newest messages, or those older than `before`. */
export async function list(req, res) {
  const conversation = await requireMembership(req.params.conversationId, req.user._id);
  const limit = Number(req.query.limit || 30);
  const filter = {
    conversationId: conversation._id,
    createdAt: { $gt: clearedDate(conversation, req.user._id) },
  };
  if (req.query.before) {
    const cursor = await Message.findOne({ _id: req.query.before, conversationId: conversation._id });
    if (!cursor) throw new ApiError(400, 'Invalid cursor.');
    filter.$or = [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }];
  }
  const rows = await Message.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1);
  const hasMore = rows.length > limit;
  send(res, { messages: rows.slice(0, limit).reverse().map(serializeMessage) }, { meta: { hasMore } });
}

export async function create(req, res) {
  const { conversationId, content, clientId } = req.body;
  const { message, duplicate } = await createMessage({ userId: req.user._id, conversationId, content, clientId });
  send(res, { message }, { status: duplicate ? 200 : 201 });
}

export async function read(req, res) {
  send(res, { message: await markMessageRead(req.user._id, req.params.id) });
}

export async function remove(req, res) {
  send(res, { message: await deleteMessage(String(req.user._id), req.params.id) });
}
