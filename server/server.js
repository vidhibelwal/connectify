import { createServer } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { assertEnv, env } from './config/env.js';
import User from './models/User.js';
import { createSocketServer } from './sockets/index.js';

async function main() {
  assertEnv();
  await connectDatabase();
  // Nobody is connected yet; clears flags left over from an unclean shutdown.
  await User.updateMany({ isOnline: true }, { isOnline: false }, { timestamps: false });

  const server = createServer(createApp());
  const io = createSocketServer(server);
  server.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${env.port} is already in use.` : error);
    process.exit(1);
  });
  server.listen(env.port, () => console.log(`Connectify API ready on http://localhost:${env.port}`));

  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    io.cleanup();
    await new Promise((resolve) => io.close(resolve));
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('Failed to start:', error.message);
  process.exit(1);
});
