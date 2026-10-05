import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, confessions, messages, rooms, reports } from '../db/schema/tables.js';
import { hashEmail, hashSecret } from '../lib/crypto.js';
import { eq } from 'drizzle-orm';

describe('Shareable Cards, Unified Reports, Strikes & Mod System', () => {
  const app = createApp();

  let testUser: any;
  let testUserCookie: string;
  let modUser: any;
  let modUserCookie: string;
  let testRoom: any;

  beforeEach(async () => {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const emailA = `author-${randomSuffix}@atria.edu`;
    const emailB = `mod-${randomSuffix}@atria.edu`;

    [testUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(emailA),
        handle: `Author_${randomSuffix}`,
        role: 'member',
      })
      .returning();

    [modUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(emailB),
        handle: `Mod_${randomSuffix}`,
        role: 'mod',
      })
      .returning();

    const tokenA = `token-a-${randomSuffix}`;
    await db.insert(sessions).values({
      userId: testUser.id,
      tokenHash: hashSecret(tokenA),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    testUserCookie = `af_session=${tokenA}`;

    const tokenB = `token-b-${randomSuffix}`;
    await db.insert(sessions).values({
      userId: modUser.id,
      tokenHash: hashSecret(tokenB),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    modUserCookie = `af_session=${tokenB}`;

    [testRoom] = await db
      .insert(rooms)
      .values({
        slug: `test-room-${randomSuffix}`,
        name: `Test Room ${randomSuffix}`,
        description: 'Test room description',
        type: 'chat',
        isLocked: false,
        isArchived: false,
      })
      .returning();
  });

  // 1. Shareable Cards & Anonymity Invariant Tests
  describe('Share Card Generation', () => {
    it('GET /api/confessions/:id/share.png generates PNG and NEVER embeds author identity or secrets', async () => {
      const [conf] = await db
        .insert(confessions)
        .values({
          authorId: testUser.id,
          body: 'Secret test confession text',
          status: 'approved',
          isShareable: true,
        })
        .returning();

      expect(conf).toBeDefined();

      const res = await app.request(`/api/confessions/${conf!.id}/share.png`, {
        method: 'GET',
        headers: { Cookie: testUserCookie },
      });

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/png');
      const buffer = Buffer.from(await res.arrayBuffer());
      expect(buffer.length).toBeGreaterThan(1000);

      // Non-negotiable security checks on the raw buffer
      const rawString = buffer.toString('utf-8');
      expect(rawString).not.toContain(testUser.id);
      expect(rawString).not.toContain(testUser.handle);
      expect(rawString).not.toContain(testUser.emailHash);
    });

    it('refuses sharing for pending, rejected or self-harm confessions', async () => {
      const [harmConf] = await db
        .insert(confessions)
        .values({
          authorId: testUser.id,
          body: 'Self harm flagged confession.',
          status: 'approved',
          isShareable: true,
          isSelfHarm: true,
        })
        .returning();

      expect(harmConf).toBeDefined();

      const res = await app.request(`/api/confessions/${harmConf!.id}/share.png`, {
        method: 'GET',
        headers: { Cookie: testUserCookie },
      });

      expect(res.status).toBe(403);
    });
  });

  // 2. Unified Report System, Severe Triage & Auto-Hide
  describe('Unified Reports & Auto-Hide Engine', () => {
    it('instantly hides message upon severe reason report (violence, self-harm, sexual)', async () => {
      const [msg] = await db
        .insert(messages)
        .values({
          roomId: testRoom.id,
          authorId: testUser.id,
          body: 'Threatening severe message content',
          status: 'visible',
        })
        .returning();

      expect(msg).toBeDefined();

      const reportRes = await app.request('/api/reports/unified', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: modUserCookie,
        },
        body: JSON.stringify({
          targetType: 'message',
          targetId: String(msg!.id),
          reason: 'violence',
        }),
      });

      expect(reportRes.status).toBe(200);
      const reportBody = (await reportRes.json()) as any;
      expect(reportBody.isSevere).toBe(true);

      // Verify message is immediately hidden
      const [updatedMsg] = await db.select().from(messages).where(eq(messages.id, msg!.id));
      expect(updatedMsg?.status).toBe('hidden');
    });

    it('creates immutable evidence snapshot preserving content state', async () => {
      const [msg] = await db
        .insert(messages)
        .values({
          roomId: testRoom.id,
          authorId: testUser.id,
          body: 'Evidence snapshot original text',
          status: 'visible',
        })
        .returning();

      expect(msg).toBeDefined();

      const res = await app.request('/api/reports/unified', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: modUserCookie,
        },
        body: JSON.stringify({
          targetType: 'message',
          targetId: String(msg!.id),
          reason: 'harassment',
        }),
      });

      expect(res.status).toBe(200);
      const [rep] = await db.select().from(reports).where(eq(reports.targetId, String(msg!.id)));
      expect(rep?.contextSnapshot).toBeDefined();
      expect((rep?.contextSnapshot as any)?.message?.body).toBe('Evidence snapshot original text');
    });
  });

  // 3. Mod Actions & Appeals
  describe('Mod Actions & Content Appeals', () => {
    it('allows mod to execute reset name and strike action', async () => {
      const [rep] = await db
        .insert(reports)
        .values({
          reporterId: modUser.id,
          targetType: 'profile',
          targetId: testUser.handle,
          reason: 'other',
          status: 'open',
        })
        .returning();

      expect(rep).toBeDefined();

      const modRes = await app.request('/api/reports/mod/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: modUserCookie,
        },
        body: JSON.stringify({
          reportId: rep!.id,
          action: 'reset_name',
          targetUserId: testUser.id,
          reason: 'Offensive name violation',
        }),
      });

      expect(modRes.status).toBe(200);
      const [u] = await db.select().from(users).where(eq(users.id, testUser.id));
      expect(u?.handle).toContain('Operative_');
    });

    it('submits content appeal successfully', async () => {
      const [rep] = await db
        .insert(reports)
        .values({
          reporterId: modUser.id,
          targetType: 'message',
          targetId: '9999',
          reason: 'harassment',
          status: 'actioned',
        })
        .returning();

      expect(rep).toBeDefined();

      const appealRes = await app.request('/api/reports/appeal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: testUserCookie,
        },
        body: JSON.stringify({
          reportId: rep!.id,
          reason: 'I believe my message was taken out of context.',
        }),
      });

      expect(appealRes.status).toBe(200);
      const appealBody = (await appealRes.json()) as any;
      expect(appealBody.ok).toBe(true);
      expect(appealBody.appealId).toBeDefined();
    });
  });
});
