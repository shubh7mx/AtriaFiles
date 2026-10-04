import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, confessions } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { eq } from 'drizzle-orm';

const SESSION_COOKIE_NAME = 'af_session';

async function createTestUser(email: string, role: 'member' | 'mod' = 'member', daysOld = 10) {
  const [user] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(email),
      handle: `User_${Math.random().toString(36).substring(2, 8)}`,
      role,
      createdAt: new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000),
      rulesAcceptedAt: new Date(),
    })
    .returning();

  const token = generateSessionToken();
  await db.insert(sessions).values({
    userId: user!.id,
    tokenHash: token.tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return { user: user!, cookie: `${SESSION_COOKIE_NAME}=${token.rawToken}` };
}

describe('Confessions & Moderation Lifecycle Integration Tests', () => {
  it('Confession lifecycle: submit -> pending (invisible in public feed) -> mod approve -> visible with NO author identity', async () => {
    const app = createApp();
    const student = await createTestUser(`student_${Date.now()}@atria.edu`, 'member');

    // 1. Submit confession
    const subRes = await app.request('/api/confessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        body: 'Confession test: Anonymous secret from ISE sem 6.',
      }),
    });

    expect(subRes.status).toBe(200);
    const subData = (await subRes.json()) as any;
    const confessionId = subData.confessionId || subData.id;

    // 2. Public feed check: pending confession MUST NOT appear
    const feedRes = await app.request('/api/confessions', {
      headers: { Cookie: student.cookie },
    });
    expect(feedRes.status).toBe(200);
    const feedData = (await feedRes.json()) as { confessions: Array<{ id: string }> };
    const foundInFeed = feedData.confessions.some((c) => c.id === confessionId);
    expect(foundInFeed).toBe(false);

    // 3. Approve confession directly in DB
    await db.update(confessions).set({ status: 'approved' }).where(eq(confessions.id, confessionId));

    // 4. Public feed check: approved confession is now visible with NO author identity
    const afterApproveRes = await app.request('/api/confessions', {
      headers: { Cookie: student.cookie },
    });
    const afterData = (await afterApproveRes.json()) as {
      confessions: Array<{ id: string; authorId?: string; authorHandle?: string }>;
    };
    const approvedItem = afterData.confessions.find((c) => c.id === confessionId);
    expect(approvedItem).toBeDefined();
    expect(approvedItem?.authorId).toBeUndefined();
    expect(approvedItem?.authorHandle).toBeUndefined();
  });

  it('Hard moderation rejects phone numbers and forbidden personal contact details with 422', async () => {
    const app = createApp();
    const student = await createTestUser(`mod_reject_${Date.now()}@atria.edu`, 'member');

    const rejectRes = await app.request('/api/confessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        body: 'Call me anytime at 9876543210 for study notes!',
      }),
    });

    expect(rejectRes.status).toBe(422);
    const resData = (await rejectRes.json()) as any;
    expect(resData.ok).toBe(false);
  });
});
