import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

let embedded = null;

async function canConnect(uri) {
  try {
    const probe = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1000 }).asPromise();
    await probe.close();
    return true;
  } catch {
    return false;
  }
}

/** Development only: runs a real mongod that stores its data in server/.data. */
async function startEmbedded() {
  const uri = `mongodb://127.0.0.1:${env.embeddedDbPort}/connectify`;
  // Reuse the instance if another process (for example the dev server) already runs it.
  if (await canConnect(uri)) return uri;

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const dbPath = fileURLToPath(new URL('../.data/db', import.meta.url));
  mkdirSync(dbPath, { recursive: true });
  console.log('Starting the built-in MongoDB (the first run downloads it, which can take several minutes)...');
  embedded = await MongoMemoryServer.create({
    instance: { port: env.embeddedDbPort, dbPath, storageEngine: 'wiredTiger' },
  });
  return uri;
}

export async function connectDatabase(uri = env.mongoUri) {
  const target = uri || (await startEmbedded());
  mongoose.connection.removeAllListeners('disconnected');
  await mongoose.connect(target, { serverSelectionTimeoutMS: 10000 });
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected, retrying...'));
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

export async function disconnectDatabase() {
  mongoose.connection.removeAllListeners('disconnected');
  await mongoose.disconnect();
  if (embedded) await embedded.stop({ doCleanup: false });
  embedded = null;
}
