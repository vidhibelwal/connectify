import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import {
  clearedDate,
  findOrCreateConversation,
  hideConversation,
  listConversationsQuery,
  requireMembership,
  serializeConversations,
} from '../services/conversationService.js';
import { send } from '../utils/http.js';
import { emitToUsers } from '../utils/realtime.js';

export async function create(req, res) {
  const { conversation, created } = await findOrCreateConversation(req.user._id, req.body.userId);
  const [data] = await serializeConversations([conversation], req.user._id);
  send(res, { conversation: data }, { status: created ? 201 : 200 });
}

export async function list(req, res) {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 30);
  const filter = listConversationsQuery(req.user._id);
  const [rows, total] = await Promise.all([
    Conversation.find(filter).sort({ lastMessageAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    Conversation.countDocuments(filter),
  ]);
  const conversations = await serializeConversations(rows, req.user._id);
  send(res, { conversations }, { meta: { page, limit, total, hasMore: page * limit < total } });
}

export async function get(req, res) {
  const conversation = await requireMembership(req.params.id, req.user._id);
  const [[data], messageCount] = await Promise.all([
    serializeConversations([conversation], req.user._id),
    Message.countDocuments({
      conversationId: conversation._id,
      deletedAt: null,
      createdAt: { $gt: clearedDate(conversation, req.user._id) },
    }),
  ]);
  send(res, { conversation: { ...data, messageCount } });
}

export async function remove(req, res) {
  const conversation = await requireMembership(req.params.id, req.user._id);
  await hideConversation(conversation, req.user._id);
  emitToUsers([String(req.user._id)], 'conversation_deleted', { conversationId: String(conversation._id) });
  send(res, null, { message: 'Conversation removed from your list.' });
}
