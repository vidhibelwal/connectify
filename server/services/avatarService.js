import Avatar from '../models/Avatar.js';
import { ApiError } from '../utils/http.js';

/** Identifies the image by its bytes, never by the client-supplied name or MIME type. */
export function detectImageType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function assertImage(file) {
  const contentType = detectImageType(file.buffer);
  if (!contentType) throw new ApiError(400, 'Avatar must be a JPG, PNG or WebP image.', { avatar: 'Unsupported image' });
  return contentType;
}

/** Stores a new avatar, removes older ones and returns its URL. */
export async function saveAvatar(userId, file) {
  const contentType = assertImage(file);
  const avatar = await Avatar.create({ user: userId, contentType, data: file.buffer });
  await Avatar.deleteMany({ user: userId, _id: { $ne: avatar._id } });
  return `/api/avatars/${avatar._id}`;
}
