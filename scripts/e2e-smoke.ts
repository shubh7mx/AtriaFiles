import { chromium, type Browser, type Page } from 'playwright';
import { spawn, type ChildProcess } from 'node:child_process';
import { db } from '../apps/api/src/db/connection.js';
import { users, sessions } from '../apps/api/src/db/schema/index.js';
import { hashEmail } from '../apps/api/src/lib/crypto.js';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { ensureDefaultRooms } from '../apps/api/src/lib/default-rooms.js';

interface SmokeRouteResult {
  route: string;
  role: 'member' | 'admin' | 'guest';
  status: 'PASS' | 'FAIL';
  httpStatus: number;
  errors: string[];
}

const PUBLIC_PAGES = ['/', '/login', '/rules', '/terms', '/privacy', '/grievance', '/security'];
const AUTH_PAGES = ['/home', '/rooms', '/rooms/general', '/confessions', '/collab', '/messages', '/me', '/settings'];
const ADMIN_PAGES = ['/admin'];

const SESSION_COOKIE_NAME = 'atria_session';

async function setupTestUsers() {
  await ensureDefaultRooms();

  // Fresh regular member
  const memberEmail = `smoke-member-${Date.now()}@atria.edu`;
  const [memberUser] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(memberEmail),
      handle: `Member_${Math.floor(Math.random() * 10000)}`,
      role: 'member',
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      rulesAcceptedAt: new Date(),
    })
    .returning();

  const memberToken = generateSessionToken();
  await db.insert(sessions).values({
    userId: memberUser!.id,
    tokenHash: memberToken.tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  // Admin member
  const adminEmail = `smoke-admin-${Date.now()}@atria.edu`;
  const [adminUser] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(adminEmail),
      handle: `Admin_${Math.floor(Math.random() * 10000)}`,
      role: 'admin',
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      rulesAcceptedAt: new Date(),
    })
    .returning();

  const adminToken = generateSessionToken();
  await db.insert(sessions).values({
    userId: adminUser!.id,
    tokenHash: adminToken.tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return {
    memberCookie: memberToken.rawToken,
    adminCookie: adminToken.rawToken,
  };
}

let apiProcess: ChildProcess | null = null;
let webProcess: ChildProcess | null = null;

async function startServers(): Promise<{ baseUrl: string }> {
  const isPortAvailable = async (port: number) => {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`).catch(() => null);
      return res !== null;
    } catch {
      return false;
    }
  };

  const isWebAvailable = async () => {
    try {
      const res = await fetch('http://127.0.0.1:5173/').catch(() => null);
      return res !== null;
    } catch {
      return false;
    }
  };

  if (!(await isPortAvailable(3001))) {
    console.log('[smoke] Starting API backend on port 3001...');
    apiProcess = spawn('npm', ['run', 'dev:api'], { shell: true, stdio: 'ignore' });
    let ready = false;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      if (await isPortAvailable(3001)) {
        ready = true;
        break;
      }
    }
    if (!ready) throw new Error('API server failed to start within 30s');
  }

  if (!(await isWebAvailable())) {
    console.log('[smoke] Starting Web frontend on port 5173...');
    webProcess = spawn('npm', ['run', 'dev:web'], { shell: true, stdio: 'ignore' });
    let ready = false;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      if (await isWebAvailable()) {
        ready = true;
        break;
      }
    }
    if (!ready) throw new Error('Web server failed to start within 30s');
  }

  return { baseUrl: 'http://127.0.0.1:5173' };
}

async function runSmokeTests() {
  console.log('🚀 Starting Zero-Error E2E Smoke Suite (npm run e2e:smoke)...');
  const { baseUrl } = await startServers();
  const { memberCookie, adminCookie } = await setupTestUsers();

  const browser: Browser = await chromium.launch({ headless: true });
  const results: SmokeRouteResult[] = [];

  // Helper to visit and assert zero-error state
  const testRoute = async (
    route: string,
    role: 'guest' | 'member' | 'admin',
    cookieValue?: string,
    reducedMotion = false,
  ) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
    });

    if (cookieValue) {
      await context.addCookies([
        {
          name: SESSION_COOKIE_NAME,
          value: cookieValue,
          domain: '127.0.0.1',
          path: '/',
        },
      ]);
    }

    const page: Page = await context.newPage();
    const consoleErrors: string[] = [];
    const httpErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected favicon or benign font errors
        if (!text.includes('favicon') && !text.includes('404 (Not Found)')) {
          consoleErrors.push(text);
        }
      }
    });

    page.on('response', (res) => {
      if (res.status() >= 400) {
        const url = res.url();
        // Ignore expected 404s for deliberate missing probes or icons
        if (!url.includes('favicon') && !url.includes('.map')) {
          httpErrors.push(`${res.status()} on ${url}`);
        }
      }
    });

    let httpStatus = 200;
    try {
      const response = await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      httpStatus = response?.status() || 200;
      await page.waitForTimeout(500);

      // Assert no full page 404
      const bodyText = await page.innerText('body');
      const isFull404 = bodyText.includes('404 - Archive Missing') || bodyText.includes('Page Not Found');

      const isPass = consoleErrors.length === 0 && httpErrors.length === 0 && !isFull404;

      results.push({
        route: `${route}${reducedMotion ? ' (reduced-motion)' : ''}`,
        role,
        status: isPass ? 'PASS' : 'FAIL',
        httpStatus,
        errors: [...consoleErrors, ...httpErrors, ...(isFull404 ? ['Full page 404 detected'] : [])],
      });
    } catch (err: any) {
      results.push({
        route,
        role,
        status: 'FAIL',
        httpStatus: 500,
        errors: [err?.message || 'Navigation timeout'],
      });
    } finally {
      await context.close();
    }
  };

  // 1. Test Public Pages as Guest
  for (const p of PUBLIC_PAGES) {
    await testRoute(p, 'guest');
  }

  // 2. Test Authenticated Pages as Member
  for (const p of AUTH_PAGES) {
    await testRoute(p, 'member', memberCookie);
    await testRoute(p, 'member', memberCookie, true); // Reduced motion check
  }

  // 3. Test Admin Page as Admin
  for (const p of ADMIN_PAGES) {
    await testRoute(p, 'admin', adminCookie);
  }

  await browser.close();

  if (apiProcess) apiProcess.kill();
  if (webProcess) webProcess.kill();

  console.log('\n======================================================');
  console.log('📊 E2E SMOKE TEST ROUTE AUDIT MATRIX');
  console.log('======================================================');
  console.log('| Route | Role | HTTP | Result | Issues |');
  console.log('| :--- | :--- | :--- | :--- | :--- |');
  for (const r of results) {
    console.log(`| \`${r.route}\` | ${r.role} | ${r.httpStatus} | **${r.status}** | ${r.errors.length > 0 ? r.errors.join('; ') : 'None'} |`);
  }
  console.log('======================================================\n');

  const failed = results.filter((r) => r.status === 'FAIL');
  if (failed.length > 0) {
    console.error(`❌ ${failed.length} smoke test routes FAILED.`);
    process.exit(1);
  } else {
    console.log(`🎉 All ${results.length} tested routes passed with zero errors!`);
  }
}

runSmokeTests().catch((err) => {
  console.error('❌ Fatal smoke test error:', err);
  if (apiProcess) apiProcess.kill();
  if (webProcess) webProcess.kill();
  process.exit(1);
});
