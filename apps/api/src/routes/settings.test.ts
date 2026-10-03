import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, privacySettings, userStats } from '../db/schema/tables.js';
import { hashEmail, hashSecret } from '../lib/crypto.js';
import { awardKarmaEvent, reverseKarmaEvent, calculateTier } from '../lib/karma-engine.js';
import { eq } from 'drizzle-orm';

describe('Settings, Privacy, Handle Cooldown & Karma System Test Suite', () => {
  const app = createApp();

  let testUser: any;
  let testSessionToken: string;
  let testUserCookie: string;

  let otherUser: any;
  let otherSessionToken: string;
  let otherUserCookie: string;

  beforeEach(async () => {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const emailA = `tester-${randomSuffix}@atria.edu`;
    const emailB = `target-${randomSuffix}@atria.edu`;

    [testUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(emailA),
        handle: `Tester_${randomSuffix}`,
        role: 'member',
      })
      .returning();

    [otherUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(emailB),
        handle: `Target_${randomSuffix}`,
        role: 'member',
      })
      .returning();

    testSessionToken = `token-tester-${randomSuffix}`;
    await db.insert(sessions).values({
      userId: testUser.id,
      tokenHash: hashSecret(testSessionToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    testUserCookie = `af_session=${testSessionToken}`;

    otherSessionToken = `token-target-${randomSuffix}`;
    await db.insert(sessions).values({
      userId: otherUser.id,
      tokenHash: hashSecret(otherSessionToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    otherUserCookie = `af_session=${otherSessionToken}`;
  });

  // 1. Handle Reroll & 7-day cooldown tests
  describe('Handle Reroll & Cooldown', () => {
    it('allows initial handle change (free reroll) and locks for 7 days', async () => {
      const targetHandle = `NewHandle_${Math.random().toString(36).substring(2, 6)}`;

      const res1 = await app.request('/api/settings/handle/change', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: testUserCookie,
        },
        body: JSON.stringify({ newHandle: targetHandle }),
      });

      expect(res1.status).toBe(200);
      const body1 = (await res1.json()) as any;
      expect(body1.ok).toBe(true);
      expect(body1.handle).toBe(targetHandle);

      // Verify immediate second attempt is rejected by 7-day cooldown (HTTP 429)
      const res2 = await app.request('/api/settings/handle/change', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: testUserCookie,
        },
        body: JSON.stringify({ newHandle: `ShouldFail_${Math.random().toString(36).substring(2, 6)}` }),
      });

      expect(res2.status).toBe(429);
      const body2 = (await res2.json()) as any;
      expect(body2.ok).toBe(false);
      expect(body2.error).toContain('locked');
    });

    it('rejects concurrent simultaneous handle changes gracefully', async () => {
      const h1 = `Concurrent1_${Math.random().toString(36).substring(2, 6)}`;
      const h2 = `Concurrent2_${Math.random().toString(36).substring(2, 6)}`;

      const [p1, p2] = await Promise.all([
        app.request('/api/settings/handle/change', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: testUserCookie },
          body: JSON.stringify({ newHandle: h1 }),
        }),
        app.request('/api/settings/handle/change', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: testUserCookie },
          body: JSON.stringify({ newHandle: h2 }),
        }),
      ]);

      const statuses = [p1.status, p2.status];
      expect(statuses).toContain(200);
      expect(statuses.includes(429) || statuses.includes(409)).toBe(true);
    });
  });

  // 2. Karma System, Ledger, Caps, and Confession Exclusion
  describe('Karma Engine & Anti-Abuse Rules', () => {
    it('awards karma for standard events and floors at zero on penalties', async () => {
      // Award +10 for collab completion
      const awardRes = await awardKarmaEvent({
        userId: testUser.id,
        sourceType: 'collab_complete',
        sourceId: 'proj-123',
        delta: 10,
        reason: 'Project completed',
      });
      expect(awardRes.ok).toBe(true);

      const [stats] = await db.select().from(userStats).where(eq(userStats.userId, testUser.id));
      expect(stats?.karma).toBe(10);

      // Penalty of -20 floors karma at 0
      await awardKarmaEvent({
        userId: testUser.id,
        sourceType: 'harassment_penalty',
        sourceId: 'penalty-1',
        delta: -20,
        reason: 'Harassment action',
      });

      const [statsAfter] = await db.select().from(userStats).where(eq(userStats.userId, testUser.id));
      expect(statsAfter?.karma).toBe(0);
    });

    it('STRICT PRIVACY: Confession reactions NEVER affect public karma or public profile', async () => {
      // Attempt to award karma for confession
      const confessionKarma = await awardKarmaEvent({
        userId: testUser.id,
        sourceType: 'reaction',
        sourceId: 'confession-999',
        delta: 1,
        reason: 'Confession heart reaction',
        isConfession: true,
      });

      expect(confessionKarma.ok).toBe(false);
      expect(confessionKarma.awardedDelta).toBe(0);

      const [stats] = await db.select().from(userStats).where(eq(userStats.userId, testUser.id));
      expect(stats?.karma || 0).toBe(0);

      // Verify public profile endpoint shows 0 / null karma, no confession data
      const res = await app.request(`/api/users/${testUser.handle}`, {
        method: 'GET',
        headers: { Cookie: otherUserCookie },
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.profile.karma).toBe(0);
      expect(body.profile).not.toHaveProperty('confessions');
      expect(body.profile).not.toHaveProperty('confessionReactionsReceived');
    });

    it('reverses karma ledger entries accurately', async () => {
      const uniqueSourceId = `collab-test-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      await awardKarmaEvent({
        userId: testUser.id,
        sourceType: 'collab_join',
        sourceId: uniqueSourceId,
        delta: 2,
        reason: 'Joined collab',
      });

      const reversed = await reverseKarmaEvent('collab_join', uniqueSourceId, 'Left collab');
      expect(reversed).toBe(true);

      const [stats] = await db.select().from(userStats).where(eq(userStats.userId, testUser.id));
      expect(stats?.karma).toBe(0);
    });

    it('calculates tier thresholds and progress accurately', () => {
      expect(calculateTier(0).tierName).toBe('Unlisted');
      expect(calculateTier(50).tierName).toBe('Cleared');
      expect(calculateTier(250).tierName).toBe('Insider');
      expect(calculateTier(1000).tierName).toBe('Keeper');
      expect(calculateTier(5000).tierName).toBe('Archivist');
    });
  });

  // 3. Privacy Visibility Matrix Tests
  describe('Privacy Matrix & DTO Security', () => {
    it('applies hidden profile visibility strictly when viewed by others', async () => {
      // Set target user privacy to hidden
      await db.insert(privacySettings).values({
        userId: testUser.id,
        profileVisibility: 'hidden',
        showKarma: false,
        showStats: false,
        showBadges: false,
        showActiveRooms: false,
      });

      const res = await app.request(`/api/users/${testUser.handle}`, {
        method: 'GET',
        headers: { Cookie: otherUserCookie },
      });

      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.profile.karma).toBeNull();
      expect(body.profile.stats).toBeNull();
      expect(body.profile.activeRooms).toEqual([]);
      expect(body.profile.badges).toEqual([]);
      // Ensure zero internal data leak
      expect(body.profile).not.toHaveProperty('id');
      expect(body.profile).not.toHaveProperty('emailHash');
    });

    it('allows self to see full profile details regardless of privacy toggles', async () => {
      await db.insert(privacySettings).values({
        userId: testUser.id,
        profileVisibility: 'hidden',
        showKarma: false,
      });

      const res = await app.request(`/api/users/${testUser.handle}`, {
        method: 'GET',
        headers: { Cookie: testUserCookie },
      });

      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.profile.messageStatus).toBe('self');
      expect(body.profile.karma).toBeDefined();
    });
  });

  // 4. Data Export and Account Deletion
  describe('Data Export & Account Deletion', () => {
    it('exports user personal data archive', async () => {
      const res = await app.request('/api/settings/data-export', {
        method: 'POST',
        headers: { Cookie: testUserCookie },
      });

      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.ok).toBe(true);
      expect(body.data).toHaveProperty('user');
      expect(body.data).toHaveProperty('karmaLedger');
    });

    it('anonymizes account when deleted with keepAnonymized flag', async () => {
      const res = await app.request('/api/settings/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: testUserCookie,
        },
        body: JSON.stringify({ code: '123456', keepAnonymized: true }),
      });

      expect(res.status).toBe(200);
      const [u] = await db.select().from(users).where(eq(users.id, testUser.id));
      expect(u?.handle).toContain('DeletedUser_');
      expect(u?.status).toBe('banned');
    });
  });
});
