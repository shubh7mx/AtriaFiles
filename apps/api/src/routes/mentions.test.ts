import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import {
  users,
  sessions,
  notifications,
  blocks,
  privacySettings,
} from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('@Mentions & In-App Notifications Suite', () => {
  const app = createApp();

  async function createTestUser(role: 'member' | 'mod' | 'admin' = 'member', daysOld = 2) {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const email = `mention-${randomSuffix}@atria.edu`;
    const createdAt = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    const [user] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(email),
        handle: `User_${randomSuffix}`,
        role,
        createdAt,
      })
      .returning();

    const { rawToken, tokenHash } = generateSessionToken();
    await db.insert(sessions).values({
      userId: user!.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return { user: user!, cookie: `${SESSION_COOKIE_NAME}=${rawToken}` };
  }

  it('enforces maximum 3 mentions per message', async () => {
    const sender = await createTestUser();
    const u1 = await createTestUser();
    const u2 = await createTestUser();
    const u3 = await createTestUser();
    const u4 = await createTestUser();

    const res = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sender.cookie,
      },
      body: JSON.stringify({
        body: `Calling @${u1.user.handle} @${u2.user.handle} @${u3.user.handle} @${u4.user.handle}`,
      }),
    });

    expect(res.status).toBe(200);

    // Verify at most 3 users got notified for this specific message
    const [u1Notif] = await db.select().from(notifications).where(eq(notifications.userId, u1.user.id));
    const [u2Notif] = await db.select().from(notifications).where(eq(notifications.userId, u2.user.id));
    const [u3Notif] = await db.select().from(notifications).where(eq(notifications.userId, u3.user.id));
    const [u4Notif] = await db.select().from(notifications).where(eq(notifications.userId, u4.user.id));

    const totalNotified = [u1Notif, u2Notif, u3Notif, u4Notif].filter(Boolean).length;
    expect(totalNotified).toBeLessThanOrEqual(3);
  });

  it('respects whoCanMentionMe: nobody privacy setting', async () => {
    const sender = await createTestUser();
    const privateUser = await createTestUser();

    // Set privacy to nobody
    await db.insert(privacySettings).values({
      userId: privateUser.user.id,
      whoCanMentionMe: 'nobody',
    });

    const res = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sender.cookie,
      },
      body: JSON.stringify({
        body: `Ping @${privateUser.user.handle}`,
      }),
    });

    expect(res.status).toBe(200);

    const notifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, privateUser.user.id));

    expect(notifs.length).toBe(0);
  });

  it('suppresses mentions if target has blocked author', async () => {
    const sender = await createTestUser();
    const blocker = await createTestUser();

    // Blocker blocks sender
    await db.insert(blocks).values({
      blockerId: blocker.user.id,
      blockedId: sender.user.id,
    });

    const res = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sender.cookie,
      },
      body: JSON.stringify({
        body: `Hello @${blocker.user.handle}`,
      }),
    });

    expect(res.status).toBe(200);

    const notifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, blocker.user.id));

    expect(notifs.length).toBe(0);
  });
});
