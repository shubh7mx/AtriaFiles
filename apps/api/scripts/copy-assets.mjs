import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const srcAssets = path.resolve(__dirname, '../src/assets');
const distAssets = path.resolve(__dirname, '../dist/assets');

if (fs.existsSync(srcAssets)) {
  fs.mkdirSync(distAssets, { recursive: true });
  fs.cpSync(srcAssets, distAssets, { recursive: true });
  console.log('✅ [build] Copied assets folder to dist/assets');
}
