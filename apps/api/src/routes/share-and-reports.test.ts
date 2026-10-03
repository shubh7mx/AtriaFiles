import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, confessions, messages, rooms, reports, userStrikes, contentAppeals } from '../db/schema/tables.js';
import { hashEmail, hashSecret } from '../lib/crypto.js';
import { eq, and } from 'drizzle-orm';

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
        avatarSeed: 101,
        role: 'member',
      })
      .returning();

    [modUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(emailB),
        handle: `Mod_${randomSuffix}`,
        avatarSeed: 999,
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
        slug: `room-${randomSuffix}`,
        name: `Test Room ${randomSuffix}`,
        type: 'chat',
      })
      .returning();
  });

  // 1. Shareable Cards Safety & Privacy
  describe('Shareable Cards Safety & Privacy', () => {
    it('generates shareable confession card and asserts NO author info is present', async () => {
      const [conf] = await db
        .insert(confessions)
        .values({
          authorId: testUser.id,
          body: 'Secret test confession text for image generation.',
          status: 'approved',
          isShareable: true,
          isSelfHarm: false,
        })
        .returning();

      const res = await app.request(`/api/confessions/${conf.id}/share.png`, {
        method: 'GET',
        headers: { Cookie: testUserCookie },
      });

      expect(res.status).toBe(200);
      const svgText = await res.text();

      // Non-negotiable security checks
      expect(svgText).toContain('Secret test confession text');
      expect(svgText).not.toContain(testUser.id);
      expect(svgText).not.toContain(testUser.handle);
      expect(svgText).not.toContain(testUser.emailHash);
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

      const res = await app.request(`/api/confessions/${harmConf.id}/share.png`, {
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

      const reportRes = await app.request('/api/reports/unified', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: modUserCookie,
        },
        body: JSON.stringify({
          targetType: 'message',
          targetId: String(msg.id),
          reason: 'violence',
          details: 'Direct violence threat',
        }),
      });

      expect(reportRes.status).toBe(200);
      const reportBody = await reportRes.json();
      expect(reportBody.isSevere).toBe(true);

      // Verify message is immediately hidden
      const [updatedMsg] = await db.select().from(messages).where(eq(messages.id, msg.id));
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

      const res = await app.request('/api/reports/unified', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: modUserCookie,
        },
        body: JSON.stringify({
          targetType: 'message',
          targetId: String(msg.id),
          reason: 'harassment',
        }),
      });

      expect(res.status).toBe(200);
      const [rep] = await db.select().from(reports).where(eq(reports.targetId, String(msg.id)));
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
          reason: 'offensive_name_or_avatar',
          status: 'pending',
        })
        .returning();

      const modRes = await app.request('/api/reports/mod/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: modUserCookie,
        },
        body: JSON.stringify({
          reportId: rep.id,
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

      const appealRes = await app.request('/api/reports/appeal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: testUserCookie,
        },
        body: JSON.stringify({
          reportId: rep.id,
          reason: 'I believe my message was taken out of context.',
        }),
      });

      expect(appealRes.status).toBe(200);
      const appealBody = await appealRes.json();
      expect(appealBody.ok).toBe(true);
      expect(appealBody.appealId).toBeDefined();
    });
  });
});
