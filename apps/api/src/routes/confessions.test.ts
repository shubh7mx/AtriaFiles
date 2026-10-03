import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { confessions, users, sessions } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Confessions & Moderation Lifecycle Integration Tests', () => {
  async function createTestUser(email: string, role: 'member' | 'mod' | 'admin' = 'member') {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `Test${role === 'mod' ? 'Mod' : 'User'}${Math.floor(Math.random() * 1000)}`,
          avatarSeed: Math.floor(Math.random() * 10000),
          role,
        })
        .returning();
      u = created!;
    } else if (u.role !== role) {
      await db.update(users).set({ role }).where(eq(users.id, u.id));
      u.role = role;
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

  it('Confession lifecycle: submit -> pending (invisible in public feed) -> mod approve -> visible with NO author identity', async () => {
    const student = await createTestUser('confess_student@atria.edu', 'member');
    const mod = await createTestUser('confess_mod@atria.edu', 'mod');
    const app = createApp();

    // 1. Submit confession
    const subRes = await app.request('/api/confessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        body: 'Confession test: Anonymous secret from ISE sem 6.',
      }),
    });

    expect(subRes.status).toBe(201);
    const subData = (await subRes.json()) as { confession: { id: string; status: string } };
    const confessionId = subData.confession.id;
    expect(subData.confession.status).toBe('pending');

    // 2. Public feed check: pending confession MUST NOT appear
    const feedRes = await app.request('/api/confessions?sort=new');
    expect(feedRes.status).toBe(200);
    const feedData = (await feedRes.json()) as { confessions: Array<{ id: string }> };
    const foundInFeed = feedData.confessions.some((c) => c.id === confessionId);
    expect(foundInFeed).toBe(false);

    // 3. Moderator checks queue
    const modQueueRes = await app.request('/api/mod/confessions/pending', {
      headers: { Cookie: mod.cookie },
    });
    expect(modQueueRes.status).toBe(200);
    const queueData = (await modQueueRes.json()) as { confessions: Array<{ id: string }> };
    const inQueue = queueData.confessions.some((c) => c.id === confessionId);
    expect(inQueue).toBe(true);

    // 4. Non-mod cannot access mod queue
    const forbiddenRes = await app.request('/api/mod/confessions/pending', {
      headers: { Cookie: student.cookie },
    });
    expect(forbiddenRes.status).toBe(403);

    // 5. Moderator approves confession
    const approveRes = await app.request(`/api/mod/confessions/${confessionId}/approve`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        Cookie: mod.cookie,
      },
    });
    expect(approveRes.status).toBe(200);

    // 6. Public feed check: now visible to everyone WITHOUT author_id
    const feedAfterRes = await app.request('/api/confessions?sort=new');
    const feedAfterData = (await feedAfterRes.json()) as {
      confessions: Array<{ id: string; body: string; isMine?: boolean }>;
    };
    const approvedItem = feedAfterData.confessions.find((c) => c.id === confessionId);

    expect(approvedItem).toBeDefined();
    expect(approvedItem?.body).toContain('Anonymous secret from ISE');

    // STRICT PRIVACY VERIFICATION
    expect('authorId' in (approvedItem || {})).toBe(false);
    expect('author_id' in (approvedItem || {})).toBe(false);
    expect('email' in (approvedItem || {})).toBe(false);
    expect('emailHash' in (approvedItem || {})).toBe(false);

    // 7. Test reaction toggling
    const reactRes = await app.request('/api/reactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        targetType: 'confession',
        targetId: confessionId,
        emoji: 'heart',
      }),
    });
    expect(reactRes.status).toBe(200);
    const reactData = (await reactRes.json()) as { reactions: { heart: { count: number; reacted: boolean } } };
    expect(reactData.reactions.heart.count).toBe(1);
    expect(reactData.reactions.heart.reacted).toBe(true);

    // 8. Test comments
    const commentRes = await app.request(`/api/confessions/${confessionId}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        body: 'Relatable! Same thing happened to me.',
      }),
    });
    expect(commentRes.status).toBe(201);

    // Cleanup
    await db.delete(confessions).where(eq(confessions.id, confessionId));
  });

  it('Hard moderation rejects phone numbers and forbidden personal contact details', async () => {
    const student = await createTestUser('confess_rules@atria.edu', 'member');
    const app = createApp();

    const rejectRes = await app.request('/api/confessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        body: 'Call me on 9876543210 for exam notes.',
      }),
    });

    expect(rejectRes.status).toBe(400);
    const resData = (await rejectRes.json()) as { ok: boolean; error: string };
    expect(resData.ok).toBe(false);
    expect(resData.error).toContain('No phone numbers');
  });
});