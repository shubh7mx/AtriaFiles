import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const PUBLIC_DIR = path.resolve(process.cwd(), 'apps/web/public');
const DIST_DIR = path.resolve(process.cwd(), 'apps/web/dist');

let commitHash = 'unknown';
try {
  commitHash = execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim();
} catch {
  // Ignore in environments without git
}

const buildStamp = {
  commit: commitHash,
  buildTime: new Date().toISOString(),
  version: '1.2.0',
  environment: 'production',
};

// Write to both public and dist if dist exists
fs.writeFileSync(path.join(PUBLIC_DIR, 'build.json'), JSON.stringify(buildStamp, null, 2), 'utf-8');

if (fs.existsSync(DIST_DIR)) {
  fs.writeFileSync(path.join(DIST_DIR, 'build.json'), JSON.stringify(buildStamp, null, 2), 'utf-8');
}

console.log(`🏷️ Generated build.json with commit: ${commitHash} at ${buildStamp.buildTime}`);
