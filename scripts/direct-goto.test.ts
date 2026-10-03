import { chromium, type Browser, type Page } from 'playwright';
import { db } from '../apps/api/src/db/connection.js';
import { users, sessions } from '../apps/api/src/db/schema/index.js';
import { hashEmail } from '../apps/api/src/lib/crypto.js';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { ensureDefaultRooms } from '../apps/api/src/lib/default-rooms.js';

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');
const SESSION_COOKIE_NAME = 'af_session';

const DIRECT_TEST_URLS = [
  '/home',
  '/rooms/general',
  '/rooms/brutal',
  '/rooms/confessions',
  '/rooms/collab',
  '/settings',
  '/confessions',
  '/admin',
];

async function setupTestAdmin() {
  await ensureDefaultRooms();

  const adminEmail = `direct-url-test-${Date.now()}@atria.edu`;
  const [adminUser] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(adminEmail),
      handle: `DirectTest_${Math.floor(Math.random() * 10000)}`,
      role: 'admin',
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      rulesAcceptedAt: new Date(),
    })
    .returning();

  const token = generateSessionToken();
  await db.insert(sessions).values({
    userId: adminUser!.id,
    tokenHash: token.tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return token.rawToken;
}

async function runDirectUrlTests() {
  console.log(`🌐 Running Direct page.goto() URL Navigation Tests against: ${BASE_URL}...`);
  const adminCookie = await setupTestAdmin();

  const browser: Browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });

  const parsedUrl = new URL(BASE_URL);
  await context.addCookies([
    {
      name: SESSION_COOKIE_NAME,
      value: adminCookie,
      domain: parsedUrl.hostname,
      path: '/',
    },
  ]);

  const page: Page = await context.newPage();
  const failures: string[] = [];

  for (const route of DIRECT_TEST_URLS) {
    const target = `${BASE_URL}${route}`;
    console.log(`Testing direct page.goto("${target}")...`);

    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('favicon')) {
        consoleErrors.push(msg.text());
      }
    });

    try {
      const response = await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 15000 });
      const status = response?.status() || 0;
      await page.waitForTimeout(600);

      const bodyText = await page.innerText('body');
      const is404 = bodyText.includes('404 - Archive Missing') || bodyText.includes('Page Not Found');

      if (status !== 200 || is404) {
        failures.push(`Route ${route} failed with status ${status}, 404 text: ${is404}`);
      } else {
        console.log(`✅ Direct load ${route} passed (200 OK)`);
      }
    } catch (err: any) {
      failures.push(`Route ${route} threw exception: ${err.message}`);
    }
  }

  await browser.close();

  if (failures.length > 0) {
    console.error('❌ Direct URL navigation tests failed:');
    failures.forEach((f) => console.error(`  - ${f}`));
    process.exit(1);
  } else {
    console.log(`🎉 All ${DIRECT_TEST_URLS.length} direct page.goto() navigation routes loaded cleanly!`);
  }
}

runDirectUrlTests().catch((err) => {
  console.error('❌ Direct URL test error:', err);
  process.exit(1);
});
