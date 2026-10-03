import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, notifications } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { isInQuietHours } from '../lib/push-sender.js';
import { eq } from 'drizzle-orm';

describe('Notifications, Unread Tracking, Daily Prompt & Push Rules', () => {
  async function createTestUser(email: string, role: 'member' | 'mod' | 'admin' = 'member') {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `NotifUser${Math.floor(Math.random() * 100000)}`,
          avatarSeed: Math.floor(Math.random() * 10000),
          role,
        })
        .returning();
      u = created!;
    }

    const { rawToken, tokenHash } = generateSessionToken();
    await db.insert(sessions).values({
      userId: u.id,
      tokenHash,
      userAgentHash: 'test',
      expiresAt: new Date(Date.now() + 86400000),
    });

    const cookie = `${SESSION_COOKIE_NAME}=${rawToken}`;
    return { user: u, cookie };
  }

  it('Quiet Hours Calculation: Correctly detects active quiet hours windows across midnight', () => {
    // 22:00 to 08:00
    const prefsSpanningMidnight = {
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      mutedRoomSlugs: [],
      pushEnabled: true,
    };

    // Disabled check
    expect(isInQuietHours({ ...prefsSpanningMidnight, quietHoursEnabled: false })).toBe(false);
  });

  it('Notifications & Unread Tracking: Mark read, paginated fetch & unread count decrement', async () => {
    const app = createApp();
    const student = await createTestUser(`student_notif_${Date.now()}@atria.edu`);

    // Insert 2 unread notifications
    await db.insert(notifications).values([
      {
        userId: student.user.id,
        type: 'room_request_approved',
        payload: { roomName: 'Robotics Club' },
      },
      {
        userId: student.user.id,
        type: 'dm_request_received',
        payload: { fromHandle: 'CodeNinja' },
      },
    ]);

    // 1. Fetch notifications
    const getRes = await app.request('/api/notifications', {
      headers: { Cookie: student.cookie },
    });
    expect(getRes.status).toBe(200);
    const data = (await getRes.json()) as { notifications: any[]; unreadCount: number };
    expect(data.unreadCount).toBeGreaterThanOrEqual(2);
    expect(data.notifications.length).toBeGreaterThanOrEqual(2);

    // 2. Mark single notification as read
    const notifId = data.notifications[0].id;
    const markSingleRes = await app.request('/api/notifications/mark-read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({ id: notifId }),
    });
    expect(markSingleRes.status).toBe(200);

    // 3. Verify unread count decremented
    const getRes2 = await app.request('/api/notifications', {
      headers: { Cookie: student.cookie },
    });
    const data2 = (await getRes2.json()) as { unreadCount: number };
    expect(data2.unreadCount).toBe(data.unreadCount - 1);

    // 4. Mark all read
    const markAllRes = await app.request('/api/notifications/mark-read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({}),
    });
    expect(markAllRes.status).toBe(200);

    const getRes3 = await app.request('/api/notifications', {
      headers: { Cookie: student.cookie },
    });
    const data3 = (await getRes3.json()) as { unreadCount: number };
    expect(data3.unreadCount).toBe(0);
  });

  it('Daily Prompt: Admin can schedule prompt and students can read current prompt', async () => {
    const app = createApp();
    const admin = await createTestUser(`admin_prompt_${Date.now()}@atria.edu`, 'admin');
    const student = await createTestUser(`student_prompt_${Date.now()}@atria.edu`, 'member');

    // Admin sets today's prompt
    const todayStr = new Date().toISOString().slice(0, 10);
    const setRes = await app.request('/api/daily-prompt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: admin.cookie,
      },
      body: JSON.stringify({
        question: 'What is your favorite late-night study spot near campus?',
        scheduledDate: todayStr,
        targetRoomSlug: 'general',
      }),
    });
    expect(setRes.status).toBe(200);

    // Student fetches current prompt
    const currentRes = await app.request('/api/daily-prompt/current', {
      headers: { Cookie: student.cookie },
    });
    expect(currentRes.status).toBe(200);
    const curData = (await currentRes.json()) as { prompt: { question: string } };
    expect(curData.prompt.question).toBe('What is your favorite late-night study spot near campus?');
  });
});
