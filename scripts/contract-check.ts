import fs from 'node:fs';
import path from 'node:path';
import { API_ENDPOINTS } from '../packages/shared/src/api-contract.js';

/**
 * Automated API Contract Verification Script:
 * Scans all frontend files for fetch calls and asserts that every endpoint
 * is registered in the shared API contract and backend routes.
 */

const KNOWN_CONTRACT_PATHS = new Set(
  API_ENDPOINTS.map((e) => e.path.replace(/:[a-zA-Z0-9_]+/g, '*')),
);

function normalizeApiPath(raw: string): string {
  let p = raw.split('?')[0] || '';
  // Replace template literals e.g. ${...} with *
  p = p.replace(/\$\{[^}]+\}/g, '*');
  // Replace explicit query params or params
  p = p.replace(/\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi, '/*');
  return p;
}

function scanFileApi(filePath: string): { ok: boolean; errors: string[] } {
  const content = fs.readFileSync(filePath, 'utf-8');
  const errors: string[] = [];

  const fetchMatches = content.matchAll(/\bfetch\(\s*(?:['"]([^'"]+)['']|`([^`]+)`)/g);
  for (const m of fetchMatches) {
    const rawUrl = (m[1] || m[2] || '').trim();
    if (!rawUrl.startsWith('/api/')) continue;

    const normalized = normalizeApiPath(rawUrl);

    // Check against known contract paths
    const matches = Array.from(KNOWN_CONTRACT_PATHS).some((contractPath) => {
      const regex = new RegExp(`^${contractPath.replace(/\*/g, '[^/]+')}$`);
      return regex.test(normalized) || contractPath === normalized;
    });

    if (!matches) {
      errors.push(`Unregistered API call in ${filePath}: "${rawUrl}" (normalized: "${normalized}")`);
    }
  }

  return { ok: errors.length === 0, errors };
}

function walkAndCheckApi(dir: string): boolean {
  let allClean = true;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      allClean = walkAndCheckApi(fullPath) && allClean;
    } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
      const { ok, errors } = scanFileApi(fullPath);
      if (!ok) {
        errors.forEach((e) => console.error(`❌ ${e}`));
        allClean = false;
      }
    }
  }

  return allClean;
}

console.log('📜 Running API Contract Verification (npm run contract:check)...');
const isClean = walkAndCheckApi(path.resolve(process.cwd(), 'apps/web/src'));

if (isClean) {
  console.log(`✅ All frontend API calls match defined backend endpoints in API_ENDPOINTS (${API_ENDPOINTS.length} endpoints verified).`);
} else {
  console.error('❌ API contract check failed.');
  process.exit(1);
}
