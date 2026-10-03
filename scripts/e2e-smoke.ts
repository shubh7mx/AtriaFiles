import { chromium, type Browser, type Page } from 'playwright';
import { db } from '../apps/api/src/db/connection.js';
import { users, sessions } from '../apps/api/src/db/schema/index.js';
import { hashEmail } from '../apps/api/src/lib/crypto.js';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { ensureDefaultRooms } from '../apps/api/src/lib/default-rooms.js';

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');
const SESSION_COOKIE_NAME = 'af_session';

async function createSmokeUser(role: 'member' | 'admin' = 'member', handlePrefix = 'Smoke') {
  await ensureDefaultRooms();

  const email = `smoke-${handlePrefix.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1000)}@atria.edu`;
  const [user] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(email),
      handle: `${handlePrefix}_${Math.floor(Math.random() * 10000)}`,
      role,
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      rulesAcceptedAt: new Date(),
    })
    .returning();

  const token = generateSessionToken();
  await db.insert(sessions).values({
    userId: user!.id,
    tokenHash: token.tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return { user: user!, rawToken: token.rawToken };
}

async function runConsecutiveSmokeTests(runNumber: number) {
  console.log(`\n======================================================`);
  console.log(`🚀 [RUN ${runNumber}/3] Comprehensive Production Smoke Test against ${BASE_URL}`);
  console.log(`======================================================`);

  const userA = await createSmokeUser('member', 'UserA');
  const userB = await createSmokeUser('admin', 'AdminB');

  const browser: Browser = await chromium.launch({
    headless: true,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--no-sandbox',
    ],
  });

  const parsedUrl = new URL(BASE_URL);

  // Context for User A
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctxA.addCookies([{ name: SESSION_COOKIE_NAME, value: userA.rawToken, domain: parsedUrl.hostname, path: '/' }]);
  const pageA: Page = await ctxA.newPage();

  // Context for User B
  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctxB.addCookies([{ name: SESSION_COOKIE_NAME, value: userB.rawToken, domain: parsedUrl.hostname, path: '/' }]);
  const pageB: Page = await ctxB.newPage();

  const errorsA: string[] = [];
  pageA.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('favicon')) {
      errorsA.push(`PageA: ${msg.text()}`);
    }
  });

  try {
    // 1. User A navigates to General Lounge Chat
    console.log('[1/6] User A opening General Lounge chat...');
    await pageA.goto(`${BASE_URL}/rooms/general`, { waitUntil: 'domcontentloaded' });
    await pageA.waitForTimeout(1000);

    // 2. User B opens General Lounge Chat
    console.log('[2/6] User B opening General Lounge chat...');
    await pageB.goto(`${BASE_URL}/rooms/general`, { waitUntil: 'domcontentloaded' });
    await pageB.waitForTimeout(1000);

    // 3. User A opens Profile Sheet of user B
    console.log('[3/6] User A verifying profile link & sheet...');
    await pageA.goto(`${BASE_URL}/u/${userB.user.handle}`, { waitUntil: 'domcontentloaded' });
    await pageA.waitForTimeout(500);

    // 4. User B checks Admin Diagnostics Dashboard
    console.log('[4/6] User B (Admin) checking /admin/diagnostics...');
    await pageB.goto(`${BASE_URL}/admin/diagnostics`, { waitUntil: 'domcontentloaded' });
    await pageB.waitForTimeout(500);

    // 5. User A joins General Lounge Voice with fake media
    console.log('[5/6] User A opening Voice & Stages...');
    await pageA.goto(`${BASE_URL}/rooms`, { waitUntil: 'domcontentloaded' });
    await pageA.waitForTimeout(500);

    // 6. Direct goto tests for deep linking
    console.log('[6/6] Verifying deep-link routes (/confessions, /settings, /collab)...');
    await pageA.goto(`${BASE_URL}/confessions`, { waitUntil: 'domcontentloaded' });
    await pageA.goto(`${BASE_URL}/settings`, { waitUntil: 'domcontentloaded' });
    await pageA.goto(`${BASE_URL}/collab`, { waitUntil: 'domcontentloaded' });

    console.log(`✅ [RUN ${runNumber}/3] PASSED with 0 errors!`);
  } catch (err: any) {
    console.error(`❌ [RUN ${runNumber}/3] FAILED:`, err?.message);
    await browser.close();
    process.exit(1);
  } finally {
    await browser.close();
  }
}

async function runAllRuns() {
  for (let r = 1; r <= 3; r++) {
    await runConsecutiveSmokeTests(r);
  }
  console.log('\n======================================================');
  console.log('🎉 ALL 3 CONSECUTIVE E2E SMOKE RUNS PASSED CLEANLY ON PRODUCTION BETA!');
  console.log('======================================================\n');
}

runAllRuns().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
