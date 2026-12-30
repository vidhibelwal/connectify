import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [{ type: ObjectId, ref: 'User' }],
      required: true,
      validate: {
        validator: (ids) => ids.length === 2 && String(ids[0]) !== String(ids[1]),
        message: 'A conversation needs exactly two different participants.',
      },
    },
    // Sorted "idA:idB". The unique index makes duplicate one-to-one chats impossible.
    participantsKey: { type: String, required: true, unique: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    lastMessage: { type: ObjectId, ref: 'Message', default: null },
    lastMessageAt: { type: Date, default: Date.now },
    // "Delete conversation" only affects the person who asked for it.
    hiddenFor: [{ type: ObjectId, ref: 'User' }],
    clearedAt: { type: Map, of: Date, default: {} },
  },
  { timestamps: true },
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

export default mongoose.model('Conversation', conversationSchema);
