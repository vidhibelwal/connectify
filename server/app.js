import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';
import { createLimiters, originGuard, rejectOperators } from './middleware/security.js';
import { createRouter } from './routes/index.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.trustProxy);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': ["'self'", 'data:', 'blob:'],
          'connect-src': ["'self'", 'ws:', 'wss:'],
          'upgrade-insecure-requests': env.cookieSecure ? [] : null,
        },
      },
    }),
  );

  const limit = createLimiters();
  app.use(
    '/api',
    cors({ origin: env.clientOrigins, credentials: true }),
    limit.api,
    originGuard,
    express.json({ limit: '32kb' }),
    cookieParser(),
    rejectOperators,
    createRouter(limit),
    notFound,
  );

  // In production the built React app is served from the same origin.
  const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
  if (env.isProduction && existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dist }));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
