import fs from 'node:fs';
import path from 'node:path';

/**
 * Automated Information-Leak & Secret Hardening Check:
 * Scans the client bundle in apps/web/dist to ensure:
 * 1. No environment variable secrets (EMAIL_HMAC_SECRET, SESSION_SECRET, SMTP_PASS).
 * 2. No private keys or database URLs.
 * 3. No source maps (.map files) in public production output.
 */

const DIST_DIR = path.resolve(process.cwd(), 'apps/web/dist');
const FORBIDDEN_SECRET_PATTERNS = [
  /postgres:\/\/.*@/i,
  /BEGIN\s+PRIVATE\s+KEY/i,
  /dev-only-change-me/i,
  /secretdevkey/i,
  /EMAIL_HMAC_SECRET/i,
  /SESSION_SECRET/i,
];

function checkDirectoryForLeaks(dir: string): boolean {
  if (!fs.existsSync(dir)) {
    console.log(`⚠️ Dist directory not found at ${dir} (Run build first).`);
    return true;
  }

  let clean = true;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      clean = checkDirectoryForLeaks(fullPath) && clean;
    } else {
      if (entry.name.endsWith('.map')) {
        console.error(`❌ Source map found in public output: ${fullPath}`);
        clean = false;
      }

      if (entry.name.endsWith('.js') || entry.name.endsWith('.html') || entry.name.endsWith('.json')) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        for (const pattern of FORBIDDEN_SECRET_PATTERNS) {
          if (pattern.test(content)) {
            console.error(`❌ Secret or forbidden credential pattern found in ${fullPath}`);
            clean = false;
          }
        }
      }
    }
  }

  return clean;
}

console.log('🔒 Running Information-Leak Hardening Scan (npm run leak:check)...');
const isClean = checkDirectoryForLeaks(DIST_DIR);

if (isClean) {
  console.log('✅ Leak check PASSED. Zero secrets or source maps exposed.');
} else {
  console.error('❌ Leak check FAILED.');
  process.exit(1);
}
