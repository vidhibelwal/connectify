import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { clearSessionCookie, revokeSession, startSession } from '../services/authService.js';
import { assertImage, saveAvatar } from '../services/avatarService.js';
import { ApiError, send } from '../utils/http.js';
import { privateUser } from '../utils/serialize.js';

export const BCRYPT_ROUNDS = 12;
// Compared against when no account matches, so response time does not reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('connectify-timing-equaliser', BCRYPT_ROUNDS);

export async function register(req, res) {
  const { name, username, email, password } = req.body;
  const taken = await User.find({ $or: [{ email }, { username }] }).select('email username');
  if (taken.length) {
    const errors = {};
    if (taken.some((u) => u.email === email)) errors.email = 'An account with this email already exists.';
    if (taken.some((u) => u.username === username)) errors.username = 'This username is already taken.';
    throw new ApiError(409, Object.values(errors)[0], errors);
  }
  if (req.file) assertImage(req.file); // Fail before creating the account.

  const user = new User({
    _id: new mongoose.Types.ObjectId(),
    name,
    username,
    email,
    password: await bcrypt.hash(password, BCRYPT_ROUNDS),
  });
  await user.save();
  if (req.file) {
    user.avatar = await saveAvatar(user._id, req.file);
    await user.save();
  }
  await startSession(res, user._id);
  send(res, { user: privateUser(user) }, { status: 201, message: 'Account created.' });
}

export async function login(req, res) {
  const identifier = req.body.identifier.toLowerCase();
  const field = identifier.includes('@') ? 'email' : 'username';
  const user = await User.findOne({ [field]: identifier }).select('+password');
  const ok = await bcrypt.compare(req.body.password, user?.password || DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, 'Incorrect email/username or password.');
  await startSession(res, user._id);
  send(res, { user: privateUser(user) }, { message: 'Signed in.' });
}

export async function logout(req, res) {
  await revokeSession(req.sessionId);
  clearSessionCookie(res);
  send(res, null, { message: 'Signed out.' });
}

export function me(req, res) {
  send(res, { user: privateUser(req.user) });
}
