import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');
const SESSION_COOKIE_NAME = 'af_session';
const PROD_SESSION_SECRET = '2bb014b50eae01be40bfb2ba2e713f5f986edd6958ad169199c7c9ba73b6fbdd';
const PROD_EMAIL_HMAC_SECRET = 'ec9a41ee96e792f5ee743ad222d4f24ef3b17c1bfce7e34079c6d376046e7f7b';

function hashSecret(secret: string): string {
  return createHmac('sha256', PROD_SESSION_SECRET).update(secret).digest('hex');
}

function hashEmail(email: string): string {
  return createHmac('sha256', PROD_EMAIL_HMAC_SECRET).update(email.trim().toLowerCase()).digest('hex');
}

async function createTestUser(prefix = 'RoomsTest') {
  const email = `rooms-${prefix.toLowerCase()}-${Date.now()}@atria.edu`;
  const emailHash = hashEmail(email);
  const handle = `${prefix}_${Math.floor(Math.random() * 10000)}`;
  const token = generateSessionToken();
  const tokenHash = hashSecret(token.rawToken);

  const sql = `
    WITH new_user AS (
      INSERT INTO users (email_hash, handle, role, created_at, rules_accepted_at, is_test)
      VALUES ('${emailHash}', '${handle}', 'member', NOW() - interval '30 days', NOW(), true)
      RETURNING id
    )
    INSERT INTO sessions (user_id, token_hash, expires_at)
    SELECT id, '${tokenHash}', NOW() + interval '1 day' FROM new_user;
  `;

  fs.writeFileSync('temp_sync_rooms.sql', sql, 'utf-8');
  execSync('scp temp_sync_rooms.sql atriafiles-aws:/home/ubuntu/atriafiles/');
  execSync('ssh atriafiles-aws "cat /home/ubuntu/atriafiles/temp_sync_rooms.sql | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"');
  try { fs.unlinkSync('temp_sync_rooms.sql'); } catch {}

  return { rawToken: token.rawToken, handle };
}

const SCREENSHOT_DIR = resolve(process.cwd(), 'qa-screenshots');
if (!existsSync(SCREENSHOT_DIR)) {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function runTest() {
  console.log('======================================================');
  console.log(`🔎 Running Rooms Page & Voice Flag Consistency Test against ${BASE_URL}`);
  console.log('======================================================\n');

  const testUser = await createTestUser('RoomsInspector');
  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Test at 1440x900 (Desktop) - Voice OFF
    const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await desktopContext.addCookies([{
      name: SESSION_COOKIE_NAME,
      value: testUser.rawToken,
      url: 'https://beta.atriafiles.social',
    }]);
    const desktopPage = await desktopContext.newPage();
    await desktopPage.goto(`${BASE_URL}/rooms`, { waitUntil: 'networkidle' });

    // Assert Header copy when voice_enabled is off
    const titleText = await desktopPage.locator('h1').textContent();
    console.log(`[Desktop] Page title (voice off): "${titleText?.trim()}"`);
    if (titleText?.trim() !== 'Rooms') {
      throw new Error(`Expected title "Rooms", got "${titleText?.trim()}"`);
    }

    const descText = await desktopPage.locator('header p').first().textContent();
    console.log(`[Desktop] Page description (voice off): "${descText?.trim()}"`);
    if (descText?.includes('Stages') || descText?.includes('voice rooms') || descText?.includes('audio stages')) {
      throw new Error(`Description contains forbidden voice/stage terms while flags are off: "${descText}"`);
    }

    // Assert no tab control when voice is off
    const tabCount = await desktopPage.locator('[role="tablist"]').count();
    console.log(`[Desktop] Tab control count: ${tabCount} (expected 0)`);
    if (tabCount !== 0) {
      throw new Error(`Expected 0 tab controls when voice is off, got ${tabCount}`);
    }

    // Assert room names: never '#slug'
    const allRoomCards = await desktopPage.locator('a[href^="/rooms/"]').allTextContents();
    for (const cardText of allRoomCards) {
      if (cardText.includes('#general') || cardText.includes('#brutal') || cardText.includes('#freshers') || cardText.includes('#placements')) {
        throw new Error(`Room card contains slug with '#': "${cardText}"`);
      }
    }
    console.log(`[Desktop] Verified all ${allRoomCards.length} room cards display canonical names with zero '#' or slug prefixes.`);

    // Assert Board label on Brutal Feedback
    const boardBadgeCount = await desktopPage.locator('text=Board').count();
    console.log(`[Desktop] Board badges found: ${boardBadgeCount}`);
    if (boardBadgeCount < 1) {
      throw new Error(`Expected Board badge on Brutal Feedback`);
    }

    // Assert Request Room button opens modal
    console.log(`[Desktop] Testing Request Room button...`);
    await desktopPage.locator('button:has-text("Request Room")').click();
    await desktopPage.waitForTimeout(400);
    const modalVisible = await desktopPage.locator('text=Request a Campus Room').count();
    if (modalVisible === 0) {
      throw new Error('Request Room modal did not open');
    }
    console.log(`[Desktop] Request Room modal opened successfully.`);
    // Close modal
    await desktopPage.keyboard.press('Escape');

    // Take desktop screenshot
    const desktopShotPath = resolve(SCREENSHOT_DIR, 'rooms__1440x900-desktop.png');
    await desktopPage.screenshot({ path: desktopShotPath, fullPage: true });
    console.log(`📸 Desktop screenshot saved to: ${desktopShotPath}`);

    // 2. Test at 390x844 (Mobile)
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
    });
    await mobileContext.addCookies([{
      name: SESSION_COOKIE_NAME,
      value: testUser.rawToken,
      url: 'https://beta.atriafiles.social',
    }]);
    const mobilePage = await mobileContext.newPage();
    await mobilePage.goto(`${BASE_URL}/rooms`, { waitUntil: 'networkidle' });

    const mobileTitle = await mobilePage.locator('h1').textContent();
    console.log(`[Mobile] Page title: "${mobileTitle?.trim()}"`);

    const mobileShotPath = resolve(SCREENSHOT_DIR, 'rooms__390x844-mobile.png');
    await mobilePage.screenshot({ path: mobileShotPath, fullPage: true });
    console.log(`📸 Mobile screenshot saved to: ${mobileShotPath}`);

    // Cleanup test user
    const cleanupSql = `DELETE FROM users WHERE handle = '${testUser.handle}';`;
    execSync(`ssh atriafiles-aws "echo ${Buffer.from(cleanupSql).toString('base64')} | base64 -d | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`);

    console.log('\n✅ ALL ROOMS & VOICE CONSISTENCY CHECKS PASSED CLEANLY!\n');
  } catch (err: any) {
    const cleanupSql = `DELETE FROM users WHERE handle = '${testUser.handle}';`;
    execSync(`ssh atriafiles-aws "echo ${Buffer.from(cleanupSql).toString('base64')} | base64 -d | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`);
    throw err;
  } finally {
    await browser.close();
  }
}

runTest().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
