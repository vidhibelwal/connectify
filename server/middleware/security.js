import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/http.js';
import { isAllowedOrigin } from '../utils/origin.js';

const limiter = (limit, message, extra = {}) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ApiError(429, message)),
    ...extra,
  });

export const createLimiters = () => ({
  api: limiter(env.apiRateLimit, 'Too many requests. Please slow down.'),
  // Only failed attempts count, which targets password guessing.
  login: limiter(env.authRateLimit, 'Too many login attempts. Try again in 15 minutes.', { skipSuccessfulRequests: true }),
  register: limiter(env.authRateLimit * 3, 'Too many sign-up attempts. Try again later.'),
  password: limiter(env.authRateLimit, 'Too many attempts. Try again in 15 minutes.', { skipSuccessfulRequests: true }),
});

/** CSRF defence in depth on top of SameSite cookies. */
export function originGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (!isAllowedOrigin(req.headers.origin, req.headers.host)) return next(new ApiError(403, 'Request origin is not allowed.'));
  next();
}

/** Rejects MongoDB operator keys such as { "$ne": null } anywhere in the body. */
export function rejectOperators(req, _res, next) {
  const unsafe = (value, depth = 0) =>
    value !== null &&
    typeof value === 'object' &&
    (depth > 5 || Object.entries(value).some(([k, v]) => k.startsWith('$') || k.includes('.') || unsafe(v, depth + 1)));
  if (unsafe(req.body)) return next(new ApiError(400, 'Invalid request body.'));
  next();
}

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1, fields: 10, fieldSize: 2000 },
}).single('avatar');
