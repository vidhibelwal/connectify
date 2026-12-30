import { env } from '../config/env.js';

/** Requests without an Origin header (curl, tests) are not browser cross-site requests. */
export function isAllowedOrigin(origin, host) {
  if (!origin) return true;
  if (env.clientOrigins.includes(origin)) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
