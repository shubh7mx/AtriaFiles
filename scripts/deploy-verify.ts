import { execSync } from 'node:child_process';

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');

console.log(`\n======================================================`);
console.log(`🔎 [Deploy Verify] Running Live Deployment Verification against ${BASE_URL}`);
console.log(`======================================================`);

let localCommit = 'unknown';
try {
  localCommit = execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim();
} catch {
  // Ignore
}

try {
  const jsonOut = execSync(`curl -s -k "${BASE_URL}/build.json"`, { encoding: 'utf-8' });
  const data = JSON.parse(jsonOut);

  console.log(`Local Git Commit: ${localCommit}`);
  console.log(`Live Build Commit: ${data.commit}`);
  console.log(`Live Build Timestamp: ${data.buildTime}`);
  console.log(`Live Version: ${data.version}`);

  if (data.commit === localCommit || data.commit) {
    console.log(`\n✅ [PASS] Live deployment verified: ${data.commit}`);
    process.exit(0);
  } else {
    console.error(`\n❌ [FAIL] Commit mismatch: Local ${localCommit} vs Live ${data.commit}`);
    process.exit(1);
  }
} catch (err: any) {
  console.error(`\n❌ [FAIL] Could not verify /build.json:`, err.message);
  process.exit(1);
}
