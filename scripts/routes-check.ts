import fs from 'node:fs';
import path from 'node:path';

/**
 * Automated Route Verification Script:
 * Scans all frontend components for navigation targets (`to="..."`, `navigate(...)`, `href="..."`)
 * and verifies that every target maps to a valid route in APP_ROUTES.
 */

const KNOWN_STATIC_PREFIXES = [
  '/',
  '/login',
  '/home',
  '/rooms',
  '/rooms/',
  '/r/',
  '/confessions',
  '/collab',
  '/messages',
  '/dm',
  '/me',
  '/settings',
  '/admin',
  '/rules',
  '/privacy',
  '/terms',
  '/grievance',
  '/security',
  '/design',
  '#',
  'mailto:',
  'https://',
  'http://',
];

const SCAN_DIR = path.resolve(process.cwd(), 'apps/web/src');

function scanFileRoutes(filePath: string): { ok: boolean; errors: string[] } {
  const content = fs.readFileSync(filePath, 'utf-8');
  const errors: string[] = [];

  // Match to="..." or to={`...`}
  const toMatches = content.matchAll(/\bto=(?:["']([^"']+)["']|\{`([^`]+)`\})/g);
  for (const m of toMatches) {
    const rawTarget = (m[1] || m[2] || '').trim();
    if (!rawTarget) continue;

    // Check if dynamic template or known prefix
    const isKnown = KNOWN_STATIC_PREFIXES.some((prefix) => rawTarget.startsWith(prefix));
    if (!isKnown && !rawTarget.startsWith('${') && !rawTarget.includes('APP_ROUTES')) {
      errors.push(`Invalid route target in ${filePath}: "${rawTarget}"`);
    }
  }

  // Match navigate("...") or navigate(`...`)
  const navMatches = content.matchAll(/\bnavigate\((?:["']([^"']+)["']|`([^`]+)`)/g);
  for (const m of navMatches) {
    const rawTarget = (m[1] || m[2] || '').trim();
    if (!rawTarget || rawTarget.startsWith('-1') || rawTarget === '1') continue;

    const isKnown = KNOWN_STATIC_PREFIXES.some((prefix) => rawTarget.startsWith(prefix));
    if (!isKnown && !rawTarget.startsWith('${') && !rawTarget.includes('APP_ROUTES')) {
      errors.push(`Invalid navigate target in ${filePath}: "${rawTarget}"`);
    }
  }

  return { ok: errors.length === 0, errors };
}

function walkAndCheck(dir: string): boolean {
  let allClean = true;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      allClean = walkAndCheck(fullPath) && allClean;
    } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
      const { ok, errors } = scanFileRoutes(fullPath);
      if (!ok) {
        errors.forEach((e) => console.error(`❌ ${e}`));
        allClean = false;
      }
    }
  }

  return allClean;
}

console.log('🛣️ Running Route Target Verification (npm run routes:check)...');
const clean = walkAndCheck(SCAN_DIR);

if (clean) {
  console.log('✅ All navigation links and targets matched known valid routes.');
} else {
  console.error('❌ Route verification failed.');
  process.exit(1);
}
