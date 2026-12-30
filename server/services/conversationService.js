import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { ApiError } from '../utils/http.js';
import { publicUser, serializeMessage } from '../utils/serialize.js';

const toId = (id) => new mongoose.Types.ObjectId(String(id));

/**
 * The single authorization gate for conversations. A missing conversation and one that
 * belongs to other people give the same answer, so IDs cannot be probed.
 */
export async function requireMembership(conversationId, userId) {
  if (typeof conversationId !== 'string' || !mongoose.isValidObjectId(conversationId)) {
    throw new ApiError(400, 'Invalid conversation ID.');
  }
  const conversation = await Conversation.findOne({ _id: conversationId, participants: userId });
  if (!conversation) throw new ApiError(404, 'Conversation not found.');
  return conversation;
}

export const otherParticipant = (conversation, userId) =>
  String(conversation.participants.find((p) => String(p._id || p) !== String(userId)));

export const clearedDate = (conversation, userId) => conversation.clearedAt?.get(String(userId)) || new Date(0);

async function countUnread(conversations, userId) {
  if (!conversations.length) return new Map();
  const me = toId(userId);
  const rows = await Message.aggregate([
    {
      $match: {
        $or: conversations.map((c) => ({ conversationId: c._id, createdAt: { $gt: clearedDate(c, userId) } })),
        sender: { $ne: me },
        'readBy.user': { $ne: me },
        deletedAt: null,
      },
    },
    { $group: { _id: '$conversationId', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

export async function serializeConversations(conversations, userId) {
  const userIds = conversations.map((c) => otherParticipant(c, userId));
  const messageIds = conversations.map((c) => c.lastMessage).filter(Boolean);
  const [users, messages, unread] = await Promise.all([
    User.find({ _id: { $in: userIds } }),
    Message.find({ _id: { $in: messageIds } }),
    countUnread(conversations, userId),
  ]);
  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const messageMap = new Map(messages.map((m) => [String(m._id), m]));

  return conversations
    .map((c) => {
      const user = userMap.get(otherParticipant(c, userId));
      if (!user) return null;
      const last = messageMap.get(String(c.lastMessage));
      return {
        id: String(c._id),
        user: publicUser(user),
        lastMessage: last && last.createdAt > clearedDate(c, userId) ? serializeMessage(last) : null,
        lastMessageAt: c.lastMessageAt,
        unreadCount: unread.get(String(c._id)) || 0,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    })
    .filter(Boolean);
}

export async function findOrCreateConversation(userId, otherId) {
  if (String(userId) === String(otherId)) throw new ApiError(400, 'You cannot start a conversation with yourself.');
  if (!(await User.exists({ _id: otherId }))) throw new ApiError(404, 'User not found.');

  const participantsKey = [String(userId), String(otherId)].sort().join(':');
  let conversation = await Conversation.findOne({ participantsKey });
  let created = false;
  if (!conversation) {
    try {
      conversation = await Conversation.create({ participants: [userId, otherId], participantsKey, createdBy: userId });
      created = true;
    } catch (error) {
      if (error.code !== 11000) throw error; // The other person created it at the same moment.
      conversation = await Conversation.findOne({ participantsKey });
    }
  }
  if (!created) {
    // Re-opening a conversation makes it visible again, even if it has no messages yet.
    conversation = await Conversation.findByIdAndUpdate(
      conversation._id,
      { $pull: { hiddenFor: userId }, ...(!conversation.lastMessage && { createdBy: userId }) },
      { returnDocument: 'after' },
    );
  }
  return { conversation, created };
}

export function listConversationsQuery(userId) {
  return {
    participants: userId,
    hiddenFor: { $ne: userId },
    // Empty conversations are only listed for the person who opened them.
    $or: [{ lastMessage: { $ne: null } }, { createdBy: userId }],
  };
}

export async function hideConversation(conversation, userId) {
  await Conversation.updateOne(
    { _id: conversation._id },
    { $addToSet: { hiddenFor: userId }, $set: { [`clearedAt.${userId}`]: new Date() } },
  );
}
