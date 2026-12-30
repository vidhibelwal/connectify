import { COOKIE_NAME, clearSessionCookie, verifyToken } from '../services/authService.js';
import { ApiError } from '../utils/http.js';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw new ApiError(401, 'Please sign in to continue.');
  try {
    const { user, sessionId } = await verifyToken(token);
    req.user = user;
    req.sessionId = sessionId;
  } catch (error) {
    if (!['TokenExpiredError', 'JsonWebTokenError', 'SessionRevokedError', 'CastError'].includes(error.name)) throw error;
    clearSessionCookie(res);
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }
  next();
}
