// Copies .env.example -> .env when .env is missing, so a fresh clone can
// `npm run dev` without a manual step. Never overwrites an existing .env.
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const example = join(root, '.env.example');
const target = join(root, '.env');

if (existsSync(target)) {
  process.exit(0);
}

if (!existsSync(example)) {
  console.warn('[init-env] .env.example not found — skipping .env creation.');
  process.exit(0);
}

copyFileSync(example, target);
console.warn('[init-env] Created .env from .env.example (dev defaults). Edit it for real secrets.');