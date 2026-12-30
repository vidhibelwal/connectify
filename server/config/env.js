import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const number = (value, fallback) => (Number.isFinite(Number(value)) && value !== '' && value != null ? Number(value) : fallback);

export const env = {
  nodeEnv,
  isProduction,
  port: number(process.env.PORT, 5050),
  mongoUri: process.env.MONGODB_URI || '',
  embeddedDbPort: number(process.env.EMBEDDED_DB_PORT, 27018),
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresDays: number(process.env.JWT_EXPIRES_IN_DAYS, 7),
  clientOrigins: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProduction,
  trustProxy: number(process.env.TRUST_PROXY, 0),
  apiRateLimit: number(process.env.API_RATE_LIMIT, 1000),
  authRateLimit: number(process.env.AUTH_RATE_LIMIT, 10),
};

export function assertEnv() {
  if (env.jwtSecret.length < 32 || env.jwtSecret.startsWith('replace-with')) {
    throw new Error('JWT_SECRET must be a random string of at least 32 characters. Set it in .env.');
  }
  if (env.isProduction && !env.mongoUri) {
    throw new Error('MONGODB_URI is required when NODE_ENV=production.');
  }
}
