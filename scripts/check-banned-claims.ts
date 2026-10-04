import fs from 'node:fs';
import path from 'node:path';

// Banned claims per docs/DESIGN_LOCK.md
const BANNED_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /\buntracked\b/i, reason: 'Claims of "untracked" are banned' },
  { pattern: /\buntraceable\b/i, reason: 'Claims of "untraceable" are banned' },
  { pattern: /\bzero-knowledge\b/i, reason: 'Claims of "zero-knowledge" are banned' },
  { pattern: /\bzero\s+data\b/i, reason: 'Claims of "zero data" are banned' },
  { pattern: /\bcryptographic\b/i, reason: 'Overpromising "cryptographic" claims are banned' },
  { pattern: /\b100%\s+anonymous\b/i, reason: 'Claims of "100% anonymous" are banned' },
  { pattern: /\b100%\s+private\b/i, reason: 'Claims of "100% private" are banned' },
  { pattern: /\bunhackable\b/i, reason: 'Claims of "unhackable" are banned' },
  { pattern: /\bunhinged\b/i, reason: 'Unprofessional claim "unhinged" is banned' },
  { pattern: /\bunfiltered\b/i, reason: 'Claims of "unfiltered" are banned' },
  { pattern: /\bzero\s+author\s+leakage\b/i, reason: 'Overpromising "zero author leakage" claim is banned' },
  { pattern: /\bmoderated\s+before\s+publication\s+with\b/i, reason: 'Unapproved phrasing "moderated before publication with" is banned' },
];

const SCAN_DIRS = ['apps/web/src', 'docs', 'README.md'];
const EXCLUDE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif']);

function scanFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  if (EXCLUDE_EXT.has(ext)) return true;
  if (filePath.includes('check-banned-claims.ts') || filePath.includes('DESIGN_LOCK.md')) return true;

  const content = fs.readFileSync(filePath, 'utf-8');
  let hasError = false;

  for (const { pattern, reason } of BANNED_PATTERNS) {
    if (pattern.test(content)) {
      console.error(`❌ [banned-claims] ${reason} in ${filePath}`);
      hasError = true;
    }
  }

  return !hasError;
}

function scanDir(dir: string): boolean {
  let clean = true;
  if (!fs.existsSync(dir)) return true;

  const stat = fs.statSync(dir);
  if (!stat.isDirectory()) {
    return scanFile(dir);
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
      clean = scanDir(fullPath) && clean;
    } else {
      clean = scanFile(fullPath) && clean;
    }
  }

  return clean;
}

console.log('🔍 Scanning codebase for banned claims...');
let allClean = true;
for (const target of SCAN_DIRS) {
  allClean = scanDir(target) && allClean;
}

if (!allClean) {
  console.error('\n❌ Banned claims check FAILED. Please remove unapproved claims.');
  process.exit(1);
} else {
  console.log('✅ Banned claims check PASSED cleanly. Zero prohibited claims found.');
}
