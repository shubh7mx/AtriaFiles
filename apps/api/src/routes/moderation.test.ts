import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, messages, rooms } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Moderation, Reports, and Auto-Hide Integration Tests', () => {
  async function createTestUser(email: string, role: 'member' | 'mod' | 'admin' = 'member') {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `ModTestUser${Math.floor(Math.random() * 100000)}`,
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

  it('Auto-Hide Rule: 3 distinct reports auto-hide message; mod can restore it; audit log records action', async () => {
    const app = createApp();
    const poster = await createTestUser('reported_author@atria.edu', 'member');
    const reporter1 = await createTestUser('reporter1@atria.edu', 'member');
    const reporter2 = await createTestUser('reporter2@atria.edu', 'member');
    const reporter3 = await createTestUser('reporter3@atria.edu', 'member');
    const mod = await createTestUser('campus_mod@atria.edu', 'mod');

    // 1. Poster creates a chat message in general room
    const [genRoom] = await db.select().from(rooms).where(eq(rooms.slug, 'general')).limit(1);
    expect(genRoom).toBeDefined();

    const postMsgRes = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: poster.cookie,
      },
      body: JSON.stringify({
        body: 'Questionable comment that will receive community flags.',
      }),
    });
    expect(postMsgRes.status).toBe(200);
    const msgData = (await postMsgRes.json()) as { message: { id: string } };
    const messageId = msgData.message.id;

    // 2. Reporter 1 reports message
    const rep1 = await app.request('/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: reporter1.cookie,
      },
      body: JSON.stringify({
        targetType: 'message',
        targetId: messageId,
        reason: 'harassment',
        note: 'Not appropriate',
      }),
    });
    expect(rep1.status).toBe(201);

    // Verify message still visible (only 1 report)
    let [msg] = await db.select().from(messages).where(eq(messages.id, BigInt(messageId)));
    expect(msg?.status).toBe('visible');

    // 3. Reporter 2 reports message
    const rep2 = await app.request('/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: reporter2.cookie,
      },
      body: JSON.stringify({
        targetType: 'message',
        targetId: messageId,
        reason: 'harassment',
      }),
    });
    expect(rep2.status).toBe(201);

    // 4. Reporter 3 reports message -> HITS 3 REPORTS -> MUST AUTO-HIDE
    const rep3 = await app.request('/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: reporter3.cookie,
      },
      body: JSON.stringify({
        targetType: 'message',
        targetId: messageId,
        reason: 'harassment',
      }),
    });
    expect(rep3.status).toBe(201);

    // Verify message is now status = 'hidden'
    [msg] = await db.select().from(messages).where(eq(messages.id, BigInt(messageId)));
    expect(msg?.status).toBe('hidden');

    // 5. Moderator views review queue
    const queueRes = await app.request('/api/mod/review-queue', {
      headers: { Cookie: mod.cookie },
    });
    expect(queueRes.status).toBe(200);
    const queueData = (await queueRes.json()) as { reports: Array<{ targetId: string }> };
    expect(queueData.reports.some((r) => r.targetId === messageId)).toBe(true);

    // 6. Moderator restores the message
    const restoreRes = await app.request('/api/mod/action/target', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: mod.cookie,
      },
      body: JSON.stringify({
        targetType: 'message',
        targetId: messageId,
        action: 'restore',
        note: 'False alarm, message adheres to guidelines.',
      }),
    });
    expect(restoreRes.status).toBe(200);

    // Verify restored
    [msg] = await db.select().from(messages).where(eq(messages.id, BigInt(messageId)));
    expect(msg?.status).toBe('visible');

    // 7. Verify Audit Log
    const auditRes = await app.request('/api/mod/audit-log', {
      headers: { Cookie: mod.cookie },
    });
    expect(auditRes.status).toBe(200);
    const auditData = (await auditRes.json()) as { logs: Array<{ targetId: string; action: string }> };
    expect(auditData.logs.some((l) => l.targetId === messageId && l.action === 'target_restore')).toBe(true);
  });

  it('Banning a user persists across re-auth / session checks', async () => {
    const app = createApp();
    const spammer = await createTestUser('spammer_bot@atria.edu', 'member');
    const admin = await createTestUser('admin_super@atria.edu', 'admin');

    // 1. Admin bans spammer
    const banRes = await app.request('/api/mod/action/user', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: admin.cookie,
      },
      body: JSON.stringify({
        userId: spammer.user.id,
        action: 'ban',
        note: 'Persistent spam',
      }),
    });
    expect(banRes.status).toBe(200);

    // 2. Spammer attempts to query /api/me with their old session -> should fail authentication
    const meRes = await app.request('/api/me', {
      headers: { Cookie: spammer.cookie },
    });
    const meData = (await meRes.json()) as { authenticated: boolean };
    expect(meData.authenticated).toBe(false);

    // 3. Spammer status in DB is banned
    const [bannedU] = await db.select().from(users).where(eq(users.id, spammer.user.id));
    expect(bannedU?.status).toBe('banned');
  });

  it('Self-harm reports trigger high priority flag and return safety resources', async () => {
    const app = createApp();
    const student = await createTestUser('concerned_student@atria.edu', 'member');

    const reportRes = await app.request('/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        targetType: 'confession',
        targetId: '00000000-0000-0000-0000-000000000001',
        reason: 'self-harm',
        note: 'Student expressed feelings of distress',
      }),
    });

    expect(reportRes.status).toBe(201);
    const data = (await reportRes.json()) as {
      isSelfHarm: boolean;
      safetyResources: { nationalHelplineNumber: string };
    };
    expect(data.isSelfHarm).toBe(true);
    expect(data.safetyResources).toBeDefined();
    expect(data.safetyResources.nationalHelplineNumber).toContain('1800-599-0019');
  });
});
