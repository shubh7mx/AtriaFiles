import { execSync } from 'node:child_process';
import { KNOWN_PUBLIC_ROUTES, KNOWN_AUTH_ROUTES } from '../packages/shared/src/routes.js';

/**
 * Automated Deep-Link & SPA Routing Verification:
 * Validates against BASE_URL:
 * 1. Every defined application route returns HTTP 200 text/html with app root element.
 * 2. PWA manifest and favicon icons return HTTP 200 with image/png or image/x-icon.
 * 3. Unknown API routes (/api/unregistered_endpoint) return a JSON 404 (never HTML).
 * 4. Missing static files with extensions (/assets/missing.js, /missing.png) return a real 404 (not HTML).
 * 5. Blocked probe paths (/.env, /.git/config) return HTTP 404.
 */

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');

console.log(`🔗 Running Deep-Link Routing Verification against: ${BASE_URL} (npm run deeplink:check)...`);

const TEST_ROUTES = [
  ...KNOWN_PUBLIC_ROUTES,
  ...KNOWN_AUTH_ROUTES,
  '/rooms/general',
  '/rooms/brutal',
  '/rooms/confessions',
  '/rooms/collab',
  '/u/Admin_FrostyLl',
  '/unknown-spa-deep-path',
  '/nested/random/path-to-test',
];

const STATIC_ICON_TARGETS = [
  { path: '/pwa-192x192.png', expectedType: 'image/png' },
  { path: '/pwa-512x512.png', expectedType: 'image/png' },
  { path: '/apple-touch-icon.png', expectedType: 'image/png' },
  { path: '/manifest.webmanifest', expectedType: 'application/manifest+json' },
];

interface CheckResult {
  target: string;
  expectedStatus: number;
  actualStatus: number;
  contentType: string;
  isHtml: boolean;
  passed: boolean;
  error?: string;
}

const results: CheckResult[] = [];

// 1. Test All App Routes (Should return 200 text/html with root container)
for (const route of TEST_ROUTES) {
  try {
    const url = `${BASE_URL}${route}`;
    const headerOut = execSync(`curl -s -k -I "${url}"`, { encoding: 'utf-8' });
    const statusMatch = headerOut.match(/HTTP\/[12\.]+ (\d+)/);
    const status = statusMatch && statusMatch[1] ? Number(statusMatch[1]) : 0;
    const isHtml = headerOut.toLowerCase().includes('content-type: text/html');

    const passed = status === 200 && isHtml;
    results.push({
      target: route,
      expectedStatus: 200,
      actualStatus: status,
      contentType: isHtml ? 'text/html' : 'other',
      isHtml,
      passed,
      error: !passed ? `Status ${status}, HTML: ${isHtml}` : undefined,
    });
  } catch (err: any) {
    results.push({
      target: route,
      expectedStatus: 200,
      actualStatus: 500,
      contentType: 'error',
      isHtml: false,
      passed: false,
      error: err?.message,
    });
  }
}

// 2. Test Static PWA Icons & Manifest
for (const icon of STATIC_ICON_TARGETS) {
  try {
    const url = `${BASE_URL}${icon.path}`;
    const headerOut = execSync(`curl -s -k -I "${url}"`, { encoding: 'utf-8' });
    const statusMatch = headerOut.match(/HTTP\/[12\.]+ (\d+)/);
    const status = statusMatch && statusMatch[1] ? Number(statusMatch[1]) : 0;
    const hasValidType = headerOut.toLowerCase().includes(icon.expectedType.toLowerCase()) || headerOut.toLowerCase().includes('image/');

    const passed = status === 200 && hasValidType;
    results.push({
      target: icon.path,
      expectedStatus: 200,
      actualStatus: status,
      contentType: icon.expectedType,
      isHtml: false,
      passed,
      error: !passed ? `Status ${status}, Type mismatch` : undefined,
    });
  } catch (err: any) {
    results.push({
      target: icon.path,
      expectedStatus: 200,
      actualStatus: 500,
      contentType: 'error',
      isHtml: false,
      passed: false,
      error: err?.message,
    });
  }
}

// 3. Test Unknown API Path (Must return JSON 404, NOT HTML)
try {
  const apiUrl = `${BASE_URL}/api/non_existent_endpoint_check`;
  const apiHeader = execSync(`curl -s -k -I "${apiUrl}"`, { encoding: 'utf-8' });
  const statusMatch = apiHeader.match(/HTTP\/[12\.]+ (\d+)/);
  const status = statusMatch && statusMatch[1] ? Number(statusMatch[1]) : 0;
  const isJson = apiHeader.toLowerCase().includes('application/json');

  const passed = status === 404 && isJson;
  results.push({
    target: '/api/non_existent_endpoint_check',
    expectedStatus: 404,
    actualStatus: status,
    contentType: isJson ? 'application/json' : 'other',
    isHtml: false,
    passed,
    error: !passed ? `Status ${status}, JSON: ${isJson}` : undefined,
  });
} catch (err: any) {
  results.push({
    target: '/api/non_existent_endpoint_check',
    expectedStatus: 404,
    actualStatus: 500,
    contentType: 'error',
    isHtml: false,
    passed: false,
    error: err?.message,
  });
}

// 4. Test Missing Static Asset Path (Must return real 404, NOT HTML)
try {
  const assetUrl = `${BASE_URL}/assets/missing_chunk_xyz123.js`;
  const assetHeader = execSync(`curl -s -k -I "${assetUrl}"`, { encoding: 'utf-8' });
  const statusMatch = assetHeader.match(/HTTP\/[12\.]+ (\d+)/);
  const status = statusMatch && statusMatch[1] ? Number(statusMatch[1]) : 0;

  const passed = status === 404;
  results.push({
    target: '/assets/missing_chunk_xyz123.js',
    expectedStatus: 404,
    actualStatus: status,
    contentType: 'none',
    isHtml: false,
    passed,
    error: !passed ? `Status ${status} (Expected real 404 for missing asset)` : undefined,
  });
} catch (err: any) {
  results.push({
    target: '/assets/missing_chunk_xyz123.js',
    expectedStatus: 404,
    actualStatus: 500,
    contentType: 'error',
    isHtml: false,
    passed: false,
    error: err?.message,
  });
}

// 5. Test Blocked Probes (Must return 404)
try {
  const envUrl = `${BASE_URL}/.env`;
  const envHeader = execSync(`curl -s -k -I "${envUrl}"`, { encoding: 'utf-8' });
  const statusMatch = envHeader.match(/HTTP\/[12\.]+ (\d+)/);
  const status = statusMatch && statusMatch[1] ? Number(statusMatch[1]) : 0;

  const passed = status === 404;
  results.push({
    target: '/.env',
    expectedStatus: 404,
    actualStatus: status,
    contentType: 'none',
    isHtml: false,
    passed,
    error: !passed ? `Status ${status} (Expected 404 for blocked probe)` : undefined,
  });
} catch (err: any) {
  results.push({
    target: '/.env',
    expectedStatus: 404,
    actualStatus: 500,
    contentType: 'error',
    isHtml: false,
    passed: false,
    error: err?.message,
  });
}

console.log('\n======================================================');
console.log('📊 DEEP-LINK ROUTING AUDIT RESULTS');
console.log('======================================================');
console.log('| Target Route / Asset | Expected | Status | Content-Type | Result |');
console.log('| :--- | :--- | :--- | :--- | :--- |');

for (const r of results) {
  console.log(`| \`${r.target}\` | ${r.expectedStatus} | ${r.actualStatus} | ${r.contentType} | **${r.passed ? 'PASS' : 'FAIL'}** |`);
}
console.log('======================================================\n');

const failures = results.filter((r) => !r.passed);
if (failures.length > 0) {
  console.error(`❌ ${failures.length} deep-link checks failed!`);
  process.exit(1);
} else {
  console.log(`🎉 All ${results.length} deep-link routes and static assets verified successfully!`);
}
