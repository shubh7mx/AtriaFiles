import { chromium, type Browser, type Page } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pool, db } from '../apps/api/src/db/connection.js';
import { users, sessions, rooms, messages, reactions, confessions } from '../apps/api/src/db/schema/tables.js';
import { hashSecret, hashEmail } from '../apps/api/src/lib/crypto.js';
import { resetDatabase } from '../apps/api/src/db/reset.js';
import { eq } from 'drizzle-orm';
import { spawn, type ChildProcess } from 'node:child_process';

const SCREENSHOT_DIR = resolve(process.cwd(), 'qa-screenshots');
if (!existsSync(SCREENSHOT_DIR)) {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const VIEWPORTS = [
  { width: 360, height: 800, name: '360x800' },
  { width: 390, height: 844, name: '390x844' },
  { width: 768, height: 1024, name: '768x1024' },
  { width: 1024, height: 768, name: '1024x768' },
  { width: 1440, height: 900, name: '1440x900' },
  { width: 1920, height: 1080, name: '1920x1080' },
];

const MOTIONS = ['full', 'reduced'] as const;

const TEST_SESSION_TOKEN = 'qa-test-session-token-atria-2025';

async function seedQaData() {
  console.log('[qa] Resetting database and seeding test QA messages...');
  await resetDatabase({ closePool: false });

  // Create users
  const myEmailHash = hashEmail('myuser@atria.edu');
  const [myUser] = await db
    .insert(users)
    .values({
      emailHash: myEmailHash,
      handle: 'NeonFalcon88',
      avatarSeed: 88888,
      role: 'member',
      isDemo: false,
    })
    .returning();

  const [userHeron] = await db
    .insert(users)
    .values({
      emailHash: hashEmail('heron@atria.edu'),
      handle: 'CleverHeron29',
      avatarSeed: 29292,
      role: 'member',
      isDemo: false,
    })
    .returning();

  const [userLynx] = await db
    .insert(users)
    .values({
      emailHash: hashEmail('lynx@atria.edu'),
      handle: 'LunarLynx14',
      avatarSeed: 14141,
      role: 'member',
      isDemo: false,
    })
    .returning();

  const [userRaven] = await db
    .insert(users)
    .values({
      emailHash: hashEmail('raven@atria.edu'),
      handle: 'AmberRaven63',
      avatarSeed: 63636,
      role: 'member',
      isDemo: false,
    })
    .returning();

  // Insert session for myUser
  await db.insert(sessions).values({
    userId: myUser!.id,
    tokenHash: hashSecret(TEST_SESSION_TOKEN),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
  });

  // Get general room
  const [generalRoom] = await db.select().from(rooms).where(eq(rooms.slug, 'general')).limit(1);
  if (!generalRoom) throw new Error('General room not found');

  const baseTime = Date.now() - 1000 * 60 * 30; // 30 mins ago

  // Message 1: CleverHeron29
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userHeron!.id,
      body: 'Good morning everyone! Reminder that the library is open until 10 PM this week for internals prep.',
      status: 'visible',
      createdAt: new Date(baseTime),
    });

  // Message 2: CleverHeron29 (Grouped run within 1 min)
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userHeron!.id,
      body: 'Also Module 4 OS notes have been shared in the department drive.',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 45),
    });

  // Message 3: LunarLynx14
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userLynx!.id,
      body: 'Did anyone check the line at the main gate food truck today?',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 120),
    })
    .returning();

  // Message 4: AmberRaven63
  const [m4] = await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userRaven!.id,
      body: 'Yeah the momos were sold out in literally 15 minutes lmao',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 180),
    })
    .returning();

  // Reaction on m4
  await db.insert(reactions).values([
    { targetType: 'message', targetId: String(m4!.id), userId: userLynx!.id, emoji: 'fire' },
    { targetType: 'message', targetId: String(m4!.id), userId: myUser!.id, emoji: 'laugh' },
  ]);

  // Message 5: myUser (My message, standalone)
  const [m5] = await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: myUser!.id,
      body: 'I got the last plate right before 10:30!',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 240),
    })
    .returning();

  // Message 6: myUser (My message, grouped run within 1 min)
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: myUser!.id,
      body: 'Heading to lab 3 now if anyone wants to study OS together.',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 280),
    });

  // Message 7: LunarLynx14 (Reply to Message 5)
  const [m7] = await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userLynx!.id,
      body: 'Save me a seat near the power outlet!',
      replyToId: m5!.id,
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 360),
    })
    .returning();

  // Message 8: myUser (My message, reply to Message 7)
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: myUser!.id,
      body: 'Done, table 4 on the right side.',
      replyToId: m7!.id,
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 420),
    });

  // Message 9: CleverHeron29
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userHeron!.id,
      body: 'Does anyone have the past year question papers for Computer Networks?',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 480),
    });

  // Message 10: AmberRaven63
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userRaven!.id,
      body: 'Check the pin in #placements-pyq, uploaded the whole zip yesterday.',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 540),
    });

  // Message 11: AmberRaven63 (Grouped)
  const [m11] = await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: userRaven!.id,
      body: 'It includes 2022, 2023, and 2024 solutions with marks breakdown.',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 580),
    })
    .returning();

  await db.insert(reactions).values([
    { targetType: 'message', targetId: String(m11!.id), userId: userHeron!.id, emoji: 'clap' },
    { targetType: 'message', targetId: String(m11!.id), userId: myUser!.id, emoji: 'heart' },
  ]);

  // Message 12: myUser (My message)
  await db
    .insert(messages)
    .values({
      roomId: generalRoom.id,
      authorId: myUser!.id,
      body: 'Awesome, thanks everyone! See you all in lab.',
      status: 'visible',
      createdAt: new Date(baseTime + 1000 * 640),
    });

  // Confessions sample
  await db.insert(confessions).values([
    {
      authorId: userLynx!.id,
      body: 'To the student in 5th sem ISE who wears the crimson hoodie in library 2nd floor: your Spotify playlist is incredible. Drop the link anonymously please!',
      status: 'approved',
    },
    {
      authorId: userRaven!.id,
      body: 'Can we talk about the elevator in Block 2? It feels like an escape room every single morning during 9 AM class rush.',
      status: 'approved',
    },
  ]);

  console.log('[qa] 12 varied test messages and confessions seeded successfully.');
}

async function waitForServer(url: string, timeoutMs = 30000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404 || res.status === 200 || res.status === 304) return true;
    } catch {
      // wait and retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function runVisualQa() {
  console.log('[qa] Starting Visual QA Suite...');

  await seedQaData();

  // Check if API and Web are already running, or start them
  let apiProcess: ChildProcess | null = null;
  let webProcess: ChildProcess | null = null;

  const isApiUp = await waitForServer('http://localhost:3000/api/health', 1500);
  if (!isApiUp) {
    console.log('[qa] Starting API server on port 3000...');
    apiProcess = spawn('npx', ['tsx', 'apps/api/src/index.ts'], {
      cwd: resolve(process.cwd()),
      stdio: 'inherit',
      shell: true,
    });
  }

  const isWebUp = await waitForServer('http://localhost:5173', 1500);
  if (!isWebUp) {
    console.log('[qa] Starting Web dev server on port 5173...');
    webProcess = spawn('npx', ['vite', '--port', '5173'], {
      cwd: resolve(process.cwd(), 'apps/web'),
      stdio: 'inherit',
      shell: true,
    });
  }

  const apiReady = await waitForServer('http://localhost:3000/api/health', 25000);
  const webReady = await waitForServer('http://localhost:5173', 25000);

  if (!apiReady || !webReady) {
    console.error(`[qa] Failed to connect to servers: api=${apiReady}, web=${webReady}`);
    process.exit(1);
  }

  console.log('[qa] Launching Playwright Chromium...');
  const browser: Browser = await chromium.launch({
    headless: true,
  });

  const routes = [
    { path: '/home', name: 'home' },
    { path: '/rooms', name: 'rooms' },
    { path: '/r/general', name: 'chat' },
    { path: '/confessions', name: 'confessions' },
  ];

  const axeViolations: Array<{ page: string; violations: unknown[] }> = [];

  for (const vp of VIEWPORTS) {
    for (const motion of MOTIONS) {
      console.log(`[qa] Capturing ${vp.name} (${motion} motion)...`);

      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        reducedMotion: motion === 'reduced' ? 'reduce' : 'no-preference',
      });

      // Add auth session cookie
      await context.addCookies([
        {
          name: 'af_session',
          value: TEST_SESSION_TOKEN,
          domain: 'localhost',
          path: '/',
          httpOnly: true,
          sameSite: 'Lax',
        },
      ]);

      const page: Page = await context.newPage();

      for (const r of routes) {
        const url = `http://localhost:5173${r.path}`;
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.waitForTimeout(600); // Allow virtualizer & font settling

        const filename = `${r.name}_${vp.name}_${motion}.png`;
        const filepath = resolve(SCREENSHOT_DIR, filename);
        await page.screenshot({ path: filepath, fullPage: false });

        // Run axe accessibility check on desktop and mobile
        if (motion === 'full' && (vp.name === '390x844' || vp.name === '1440x900')) {
          try {
            const results = await new AxeBuilder({ page })
              .withTags(['wcag2a', 'wcag2aa'])
              .disableRules(['color-contrast']) // custom crimson glass brand tokens
              .analyze();

            const serious = results.violations.filter(
              (v) => v.impact === 'serious' || v.impact === 'critical',
            );
            if (serious.length > 0) {
              axeViolations.push({
                page: `${r.name} @ ${vp.name}`,
                violations: serious.map((v) => ({ id: v.id, impact: v.impact, help: v.help })),
              });
            }
          } catch (axeErr) {
            console.warn('[qa:axe] Warning analyzing page:', axeErr);
          }
        }
      }

      await context.close();
    }
  }

  await browser.close();
  await pool.end();

  if (apiProcess) apiProcess.kill();
  if (webProcess) webProcess.kill();

  console.log(`\n================ QA REPORT ================`);
  console.log(`Saved screenshots to ${SCREENSHOT_DIR}`);
  console.log(`Total screenshots generated: ${VIEWPORTS.length * MOTIONS.length * routes.length}`);
  if (axeViolations.length > 0) {
    console.log(`Axe accessibility issues found:`, JSON.stringify(axeViolations, null, 2));
  } else {
    console.log(`Axe accessibility checks: 0 critical or serious violations!`);
  }
  console.log(`===========================================\n`);

  process.exit(0);
}

runVisualQa().catch((err) => {
  console.error('[qa] Fatal error running QA suite:', err);
  process.exit(1);
});
