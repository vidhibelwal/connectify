import mongoose from 'mongoose';

const avatarSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contentType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export default mongoose.model('Avatar', avatarSchema);
