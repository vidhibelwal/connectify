import bcrypt from 'bcryptjs';
import Avatar from '../models/Avatar.js';
import User from '../models/User.js';
import { revokeOtherSessions } from '../services/authService.js';
import { saveAvatar } from '../services/avatarService.js';
import { ApiError, send } from '../utils/http.js';
import { emitToAll } from '../utils/realtime.js';
import { privateUser, publicUser } from '../utils/serialize.js';
import { BCRYPT_ROUNDS } from './authController.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Lists users other than the caller, optionally filtered by name or username. */
export async function listUsers(req, res) {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const q = String(req.query.q || '').trim().replace(/^@/, '');
  const filter = { _id: { $ne: req.user._id } };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { username: pattern }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ name: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  send(res, { users: users.map(publicUser) }, { meta: { page, limit, total, hasMore: page * limit < total } });
}

export async function getUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  send(res, { user: publicUser(user) });
}

export async function updateProfile(req, res) {
  const user = req.user;
  const { name, username, bio, removeAvatar } = req.body;
  if (username && username !== user.username && (await User.exists({ username }))) {
    throw new ApiError(409, 'This username is already taken.', { username: 'This username is already taken.' });
  }
  if (name !== undefined) user.name = name;
  if (username !== undefined) user.username = username;
  if (bio !== undefined) user.bio = bio;
  if (req.file) {
    user.avatar = await saveAvatar(user._id, req.file);
  } else if (String(removeAvatar) === 'true') {
    await Avatar.deleteMany({ user: user._id });
    user.avatar = '';
  }
  await user.save();
  emitToAll('user_updated', { user: publicUser(user) });
  send(res, { user: privateUser(user) }, { message: 'Profile updated.' });
}

export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+password');
  const { currentPassword, newPassword } = req.body;
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    throw new ApiError(400, 'Current password is incorrect.', { currentPassword: 'Current password is incorrect.' });
  }
  if (currentPassword === newPassword) {
    throw new ApiError(400, 'Choose a different new password.', { newPassword: 'Choose a different new password.' });
  }
  user.password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();
  await revokeOtherSessions(user._id, req.sessionId);
  send(res, null, { message: 'Password changed. Other devices have been signed out.' });
}

export async function getAvatar(req, res) {
  const avatar = await Avatar.findById(req.params.id);
  if (!avatar) throw new ApiError(404, 'Image not found.');
  res.set({
    'Content-Type': avatar.contentType,
    'Cache-Control': 'private, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy': 'same-site',
  });
  res.send(avatar.data);
}
