import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message, { MAX_MESSAGE_LENGTH } from '../models/Message.js';
import { ApiError } from '../utils/http.js';
import { serializeMessage } from '../utils/serialize.js';
import { emitToUsers } from '../utils/realtime.js';
import { requireMembership } from './conversationService.js';

/* REST controllers and socket handlers both go through these functions,
   so authorization and real-time events behave identically for both. */

const EMOJI_ONLY = /^(?=.*\p{Extended_Pictographic})(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u;

/** Strips invisible control characters. HTML is kept as plain text and escaped by React on render. */
export function cleanContent(value) {
  if (typeof value !== 'string') throw new ApiError(400, 'Message text is required.');
  const content = value
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim();
  if (!content) throw new ApiError(400, 'Message cannot be empty.');
  if (content.length > MAX_MESSAGE_LENGTH) {
    throw new ApiError(400, `Message cannot be longer than ${MAX_MESSAGE_LENGTH} characters.`);
  }
  return content;
}

export async function createMessage({ userId, conversationId, content, clientId }) {
  const conversation = await requireMembership(conversationId, userId);
  const text = cleanContent(content);
  const key = typeof clientId === 'string' && /^[\w-]{8,64}$/.test(clientId) ? clientId : undefined;

  const findDuplicate = () => (key ? Message.findOne({ sender: userId, clientId: key }) : null);
  const existing = await findDuplicate();
  if (existing) return { message: serializeMessage(existing), duplicate: true };

  let doc;
  try {
    doc = await Message.create({
      conversationId: conversation._id,
      sender: userId,
      content: text,
      messageType: text.length <= 32 && EMOJI_ONLY.test(text) ? 'emoji' : 'text',
      clientId: key,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return { message: serializeMessage(await findDuplicate()), duplicate: true };
  }

  await Conversation.updateOne(
    { _id: conversation._id, $or: [{ lastMessage: null }, { lastMessageAt: { $lte: doc.createdAt } }] },
    { $set: { lastMessage: doc._id, lastMessageAt: doc.createdAt, hiddenFor: [] } },
  );

  const message = serializeMessage(doc);
  emitToUsers(conversation.participants.map(String), 'receive_message', { message });
  return { message, duplicate: false };
}

/** Groups updated messages by sender and conversation and notifies everyone involved. */
function announceReceipts(event, messages, userId, at) {
  const groups = new Map();
  for (const m of messages) {
    const key = `${m.sender}:${m.conversationId}`;
    if (!groups.has(key)) {
      groups.set(key, { sender: String(m.sender), conversationId: String(m.conversationId), messageIds: [] });
    }
    groups.get(key).messageIds.push(String(m._id));
  }
  for (const { sender, conversationId, messageIds } of groups.values()) {
    emitToUsers([sender, String(userId)], event, { conversationId, messageIds, userId: String(userId), at });
  }
}

async function addDeliveryReceipts(ids, userId, at) {
  await Message.updateMany(
    { _id: { $in: ids }, 'deliveredTo.user': { $ne: userId } },
    { $push: { deliveredTo: { user: userId, at } } },
  );
}

/** Marks messages addressed to this user as delivered: one message, or all pending ones. */
export async function markDelivered(userId, messageId) {
  const conversations = await Conversation.find({ participants: userId }).select('_id');
  const filter = {
    conversationId: { $in: conversations.map((c) => c._id) },
    sender: { $ne: userId },
    'deliveredTo.user': { $ne: userId },
  };
  if (messageId !== undefined) {
    if (!mongoose.isValidObjectId(messageId)) throw new ApiError(400, 'Invalid message ID.');
    filter._id = messageId;
  }
  const messages = await Message.find(filter).select('_id sender conversationId').limit(2000);
  if (!messages.length) return 0;

  const ids = messages.map((m) => m._id);
  const at = new Date();
  await addDeliveryReceipts(ids, userId, at);
  await Message.updateMany({ _id: { $in: ids }, status: 'sent' }, { $set: { status: 'delivered' } });
  announceReceipts('message_delivered', messages, userId, at);
  return messages.length;
}

async function applyRead(messages, userId) {
  if (!messages.length) return 0;
  const ids = messages.map((m) => m._id);
  const at = new Date();
  await addDeliveryReceipts(ids, userId, at);
  await Message.updateMany(
    { _id: { $in: ids }, 'readBy.user': { $ne: userId } },
    { $push: { readBy: { user: userId, at } }, $set: { status: 'read' } },
  );
  announceReceipts('message_read', messages, userId, at);
  return messages.length;
}

export async function markConversationRead(userId, conversationId) {
  const conversation = await requireMembership(conversationId, userId);
  const messages = await Message.find({
    conversationId: conversation._id,
    sender: { $ne: userId },
    'readBy.user': { $ne: userId },
  }).select('_id sender conversationId');
  return applyRead(messages, userId);
}

async function requireMessage(messageId, userId) {
  if (typeof messageId !== 'string' || !mongoose.isValidObjectId(messageId)) {
    throw new ApiError(400, 'Invalid message ID.');
  }
  const message = await Message.findById(messageId);
  if (!message) throw new ApiError(404, 'Message not found.');
  const conversation = await Conversation.findOne({ _id: message.conversationId, participants: userId });
  if (!conversation) throw new ApiError(404, 'Message not found.');
  return { message, conversation };
}

export async function markMessageRead(userId, messageId) {
  const { message } = await requireMessage(messageId, userId);
  if (String(message.sender) === String(userId)) throw new ApiError(400, 'You cannot mark your own message as read.');
  if (!message.readBy.some((r) => String(r.user) === String(userId))) await applyRead([message], userId);
  return serializeMessage(await Message.findById(message._id));
}

export async function deleteMessage(userId, messageId) {
  const { message, conversation } = await requireMessage(messageId, userId);
  if (String(message.sender) !== String(userId)) throw new ApiError(403, 'You can only delete your own messages.');
  if (!message.deletedAt) {
    message.deletedAt = new Date();
    message.content = undefined;
    await message.save();
    emitToUsers(conversation.participants.map(String), 'delete_message', { message: serializeMessage(message) });
  }
  return serializeMessage(message);
}
