import jwt from 'jsonwebtoken';
import Session from '../models/Session.js';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { disconnectSessions } from '../utils/realtime.js';

export const COOKIE_NAME = 'connectify_token';

const lifetimeMs = () => env.jwtExpiresDays * 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: 'lax',
  path: '/',
});

export async function startSession(res, userId) {
  const session = await Session.create({ user: userId, expiresAt: new Date(Date.now() + lifetimeMs()) });
  const token = jwt.sign({ sub: String(userId), sid: String(session._id) }, env.jwtSecret, {
    expiresIn: Math.floor(lifetimeMs() / 1000),
    algorithm: 'HS256',
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: lifetimeMs() });
}

export const clearSessionCookie = (res) => res.clearCookie(COOKIE_NAME, cookieOptions());

/** Returns { user, sessionId, expiresAt } or throws an error whose name explains why. */
export async function verifyToken(token) {
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  const [session, user] = await Promise.all([
    Session.findOne({ _id: payload.sid, user: payload.sub, expiresAt: { $gt: new Date() } }),
    User.findById(payload.sub),
  ]);
  if (!session || !user) {
    const error = new Error('Session is no longer valid');
    error.name = 'SessionRevokedError';
    throw error;
  }
  return { user, sessionId: String(session._id), expiresAt: payload.exp * 1000 };
}

export async function revokeSession(sessionId) {
  await Session.deleteOne({ _id: sessionId });
  disconnectSessions([sessionId]);
}

export async function revokeOtherSessions(userId, keepSessionId) {
  const others = await Session.find({ user: userId, _id: { $ne: keepSessionId } }).select('_id');
  await Session.deleteMany({ _id: { $in: others.map((s) => s._id) } });
  disconnectSessions(others.map((s) => String(s._id)));
}
