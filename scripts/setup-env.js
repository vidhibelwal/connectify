// Creates .env from .env.example on first install and fills in a random JWT secret.
// An existing .env is never modified.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const target = fileURLToPath(new URL('.env', root));

if (!existsSync(target)) {
  const template = readFileSync(new URL('.env.example', root), 'utf8');
  const secret = randomBytes(48).toString('hex');
  writeFileSync(target, template.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`));
  console.log('Created .env with a random JWT secret.');
}
