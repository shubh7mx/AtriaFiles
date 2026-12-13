/**
 * README screenshot generator.
 *
 * Seeds a small, realistic demo dataset into the local database, boots the API +
 * web dev servers when they are not already running, then captures curated
 * viewport screenshots into docs/screenshots/ for the repository README.
 *
 * Usage: npm run readme:shots
 */
import { chromium, type Browser, type Page } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { eq } from 'drizzle-orm';

import { pool, db } from '../apps/api/src/db/connection.js';
import {
  users,
  sessions,
  rooms,
  messages,
  reactions,
  confessions,
  collabPosts,
  userStats,
  userActivityDays,
  karmaEvents,
} from '../apps/api/src/db/schema/tables.js';
import { hashSecret, hashEmail } from '../apps/api/src/lib/crypto.js';
import { resetDatabase } from '../apps/api/src/db/reset.js';

const OUT_DIR = resolve(process.cwd(), 'docs/screenshots');
const SESSION_TOKEN = 'readme-shots-session-token-atria';
const WEB = 'http://localhost:5173';

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

let apiProcess: ChildProcess | null = null;
let webProcess: ChildProcess | null = null;

function dayKey(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function waitForServer(url: string, timeoutMs = 25000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 304) return true;
    } catch {
      /* server not up yet */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function seedDemoData() {
  console.log('[readme] Resetting database and seeding demo content...');
  await resetDatabase({ closePool: false });

  const mkUser = async (handle: string, email: string, role = 'member') => {
    const [u] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(email),
        handle,
        avatarSeed: Math.floor(Math.random() * 100000),
        role: role as 'member' | 'admin' | 'mod',
        isDemo: false,
      })
      .returning();
    return u!;
  };

  const me = await mkUser('NeonFalcon88', 'me@atria.edu');
  const heron = await mkUser('CleverHeron29', 'heron@atria.edu');
  const lynx = await mkUser('LunarLynx14', 'lynx@atria.edu');
  const raven = await mkUser('AmberRaven63', 'raven@atria.edu');

  await db.insert(sessions).values({
    userId: me.id,
    tokenHash: hashSecret(SESSION_TOKEN),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
  });

  // ---------------------------------------------------------------- chat feed
  const [general] = await db.select().from(rooms).where(eq(rooms.slug, 'general')).limit(1);
  if (!general) throw new Error('general room missing after reset');

  const t0 = Date.now() - 1000 * 60 * 40;
  const at = (mins: number) => new Date(t0 + mins * 60_000);

  await db.insert(messages).values([
    {
      roomId: general.id,
      authorId: heron.id,
      body: 'Good morning! Library is open until 10 PM all week for internals prep.',
      status: 'visible',
      createdAt: at(0),
    },
    {
      roomId: general.id,
      authorId: heron.id,
      body: 'Module 4 OS notes are up on the department drive.',
      status: 'visible',
      createdAt: at(1),
    },
    {
      roomId: general.id,
      authorId: lynx.id,
      body: 'Did anyone check the line at the main gate food truck today?',
      status: 'visible',
      createdAt: at(3),
    },
  ]);

  const [m4] = await db
    .insert(messages)
    .values({
      roomId: general.id,
      authorId: raven.id,
      body: 'Yeah the momos were sold out in literally 15 minutes 😭',
      status: 'visible',
      createdAt: at(5),
    })
    .returning();

  await db.insert(reactions).values([
    { targetType: 'message', targetId: String(m4!.id), userId: lynx.id, emoji: 'fire' },
    { targetType: 'message', targetId: String(m4!.id), userId: me.id, emoji: 'laugh' },
  ]);

  const [m5] = await db
    .insert(messages)
    .values({
      roomId: general.id,
      authorId: me.id,
      body: 'I got the last plate right before 10:30!',
      status: 'visible',
      createdAt: at(7),
    })
    .returning();

  await db.insert(messages).values([
    {
      roomId: general.id,
      authorId: me.id,
      body: 'Heading to lab 3 now if anyone wants to study OS together.',
      status: 'visible',
      createdAt: at(8),
    },
  ]);

  const [m7] = await db
    .insert(messages)
    .values({
      roomId: general.id,
      authorId: lynx.id,
      body: 'Save me a seat near the power outlet!',
      replyToId: m5!.id,
      status: 'visible',
      createdAt: at(10),
    })
    .returning();

  await db.insert(messages).values([
    {
      roomId: general.id,
      authorId: me.id,
      body: 'Done — table 4 on the right side.',
      replyToId: m7!.id,
      status: 'visible',
      createdAt: at(11),
    },
    {
      roomId: general.id,
      authorId: heron.id,
      body: 'Anyone have past year papers for Computer Networks?',
      status: 'visible',
      createdAt: at(14),
    },
    {
      roomId: general.id,
      authorId: raven.id,
      body: 'Uploaded 2021–2024 to the shared folder just now.',
      status: 'visible',
      createdAt: at(16),
    },
  ]);

  // -------------------------------------------------------------- confessions
  await db.insert(confessions).values([
    {
      authorId: heron.id,
      category: 'Wholesome',
      body: 'Whoever was playing the acoustic guitar near the quad during lunch, you made my entire day. Please play again tomorrow during exams!',
      status: 'approved',
      score: 214,
      upvoteCount: 218,
      downvoteCount: 4,
      commentCount: 32,
      reactionCount: 96,
    },
    {
      authorId: lynx.id,
      category: 'Crush',
      targetName: 'Aarav',
      targetBranch: 'CSE',
      targetSection: 'A',
      body: 'To the guy in the blue hoodie who returns my pen every single lab without being asked — I notice you. Every time.',
      status: 'approved',
      score: 189,
      upvoteCount: 191,
      downvoteCount: 2,
      commentCount: 41,
      reactionCount: 74,
    },
    {
      authorId: raven.id,
      category: 'Vent',
      body: 'Third semester broke me and I still showed up to every 8 AM class. If nobody has told you today: you are doing better than you think.',
      status: 'approved',
      score: 156,
      upvoteCount: 158,
      downvoteCount: 2,
      commentCount: 27,
      reactionCount: 61,
    },
    {
      authorId: heron.id,
      category: 'Funny',
      body: 'The lift in Block B has been "under maintenance" since my first year. I am now in my third year. I have accepted it as a permanent roommate.',
      status: 'approved',
      score: 132,
      upvoteCount: 134,
      downvoteCount: 2,
      commentCount: 18,
      reactionCount: 44,
    },
    {
      authorId: lynx.id,
      category: 'Wholesome',
      body: 'Shoutout to the canteen aunty who quietly gives me extra rice because she knows I skip breakfast. You are the real MVP of this campus.',
      status: 'approved',
      score: 97,
      upvoteCount: 99,
      downvoteCount: 2,
      commentCount: 12,
      reactionCount: 38,
    },
  ]);

  // ------------------------------------------------------------- collab posts
  await db.insert(collabPosts).values([
    {
      authorId: me.id,
      title: 'Building a campus lost-and-found app',
      description:
        'Looking for one backend dev and one designer to ship a lost-and-found tracker before the fest. React + Postgres, we already have the schema.',
      category: 'Side project',
      tags: ['React', 'PostgreSQL', 'Design'],
      spotsTotal: 3,
      spotsTaken: 1,
      semester: 5,
      branch: 'Computer Science',
      meetingMode: 'Online',
    },
    {
      authorId: heron.id,
      title: 'Hackathon squad for Smart India Hackathon',
      description:
        'Need a Flutter dev and a presenter. Problem statement is campus mobility — we have two weeks and a working prototype direction.',
      category: 'Hackathon',
      tags: ['Flutter', 'Pitching'],
      spotsTotal: 4,
      spotsTaken: 2,
      semester: 4,
      branch: 'Information Science',
      meetingMode: 'Hybrid',
    },
    {
      authorId: raven.id,
      title: 'Open-source contribution study group',
      description:
        'Weekend group working through first PRs in real repos. Beginners welcome — we pair on issues and review each other.',
      category: 'Study group',
      tags: ['Open Source', 'Git'],
      spotsTotal: 6,
      spotsTaken: 3,
      semester: 3,
      branch: 'Computer Science',
      meetingMode: 'Online',
    },
  ]);

  // ------------------------------------------------------------ stats + chart
  await db.insert(userStats).values({
    userId: me.id,
    karma: 486,
    messagesSent: 1284,
    commentsSent: 213,
    reactionsReceived: 392,
    reactionsGiven: 157,
    projectsStarted: 3,
    projectsJoined: 6,
    daysActive: 96,
    currentStreak: 11,
    longestStreak: 24,
  });

  // 84 days of plausible activity for the 12-week heatmap
  const activeDays: { userId: string; day: string }[] = [];
  for (let i = 0; i < 84; i++) {
    const offset = i - 83;
    const weekday = new Date(Date.now() + offset * 86_400_000).getDay();
    const skip = weekday === 0 ? 0.7 : 0.28;
    if (Math.random() > skip) activeDays.push({ userId: me.id, day: dayKey(offset) });
  }
  if (activeDays.length > 0) {
    await db.insert(userActivityDays).values(activeDays).onConflictDoNothing();
  }

  // 30 days of karma deltas for the sparkline
  const events: {
    userId: string;
    sourceType: string;
    sourceId: string;
    delta: number;
    reason: string;
    createdAt: Date;
  }[] = [];
  for (let i = 29; i >= 0; i--) {
    const delta = Math.round(Math.sin(i / 3) * 6 + Math.random() * 9 + 2);
    events.push({
      userId: me.id,
      sourceType: 'reaction',
      sourceId: `seed-${i}`,
      delta,
      reason: 'Helpful contribution',
      createdAt: new Date(Date.now() - i * 86_400_000),
    });
  }
  await db.insert(karmaEvents).values(events);

  console.log('[readme] Demo data seeded.');
}

async function ensureServers() {
  const apiUp = await waitForServer('http://localhost:3000/api/health', 1500);
  if (!apiUp) {
    console.log('[readme] Starting API server...');
    apiProcess = spawn('npx', ['tsx', 'apps/api/src/index.ts'], {
      cwd: process.cwd(),
      stdio: 'inherit',
      shell: true,
    });
  }

  const webUp = await waitForServer(WEB, 1500);
  if (!webUp) {
    console.log('[readme] Starting web dev server...');
    webProcess = spawn('npx', ['vite', '--port', '5173'], {
      cwd: resolve(process.cwd(), 'apps/web'),
      stdio: 'inherit',
      shell: true,
    });
  }

  const apiReady = await waitForServer('http://localhost:3000/api/health', 30000);
  const webReady = await waitForServer(WEB, 30000);
  if (!apiReady || !webReady) {
    throw new Error(`Servers failed to start (api=${apiReady}, web=${webReady})`);
  }
}

interface Shot {
  path: string;
  name: string;
  waitMs?: number;
}

const DESKTOP_SHOTS: Shot[] = [
  { path: '/', name: 'landing', waitMs: 1200 },
  { path: '/home', name: 'home' },
  { path: '/rooms', name: 'rooms' },
  { path: '/rooms/general', name: 'chat' },
  { path: '/confessions', name: 'confessions' },
  { path: '/collab', name: 'collab' },
  { path: '/me', name: 'me', waitMs: 900 },
  { path: '/settings', name: 'settings' },
  { path: '/privacy-center', name: 'privacy-center' },
];

const MOBILE_SHOTS: Shot[] = [
  { path: '/home', name: 'home' },
  { path: '/rooms/general', name: 'chat' },
  { path: '/confessions', name: 'confessions' },
];

async function capture(browser: Browser) {
  const shoot = async (
    viewport: { width: number; height: number },
    shots: Shot[],
    suffix: string,
    authenticated: boolean,
  ) => {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });

    if (authenticated) {
      await context.addCookies([
        {
          name: 'af_session',
          value: SESSION_TOKEN,
          domain: 'localhost',
          path: '/',
          httpOnly: true,
          sameSite: 'Lax',
        },
      ]);
    }

    const page: Page = await context.newPage();

    for (const shot of shots) {
      await page.goto(`${WEB}${shot.path}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(shot.waitMs ?? 700);

      // Dismiss any transient overlay so it never lands in a README image.
      await page.keyboard.press('Escape').catch(() => {});

      const file = resolve(OUT_DIR, `${shot.name}${suffix}.png`);
      await page.screenshot({ path: file, fullPage: false });
      console.log(`[readme] captured ${shot.name}${suffix}.png`);
    }

    await context.close();
  };

  await shoot(DESKTOP, DESKTOP_SHOTS, '', true);
  await shoot(MOBILE, MOBILE_SHOTS, '-mobile', true);
}

async function main() {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

  await seedDemoData();
  await ensureServers();

  console.log('[readme] Launching Chromium...');
  const browser = await chromium.launch({ headless: true });

  try {
    await capture(browser);
  } finally {
    await browser.close();
    await pool.end();
    if (apiProcess) apiProcess.kill();
    if (webProcess) webProcess.kill();
  }

  console.log(`\n[readme] Screenshots written to ${OUT_DIR}\n`);
  process.exit(0);
}

main().catch((err) => {
  console.error('[readme] Fatal:', err);
  process.exit(1);
});
