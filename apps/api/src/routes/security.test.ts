import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, rooms, roomMembers, confessions } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Security Audit & Penetration Tests', () => {
  async function createTestUser(email: string, role: 'member' | 'mod' | 'admin' = 'member', status: 'active' | 'banned' = 'active') {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `SecUser${Math.floor(Math.random() * 100000)}`,
          avatarSeed: Math.floor(Math.random() * 10000),
          role,
          status,
        })
        .returning();
      u = created!;
    } else {
      await db.update(users).set({ role, status }).where(eq(users.id, u.id));
      u.role = role;
      u.status = status;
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

  // -------------------------------------------------------------------------
  // 1. Zero Anonymity Leaks Test
  // -------------------------------------------------------------------------
  it('Anonymity Guard: Ensures NO endpoint ever exposes author_id, email, email_hash, ip, or tokenHash', async () => {
    const app = createApp();
    const alice = await createTestUser(`sec_alice_${Date.now()}@atria.edu`);

    // Test Room Messages
    const roomRes = await app.request('/api/rooms/general/messages', {
      headers: { Cookie: alice.cookie },
    });
    const roomJson = await roomRes.text();

    expect(roomJson).not.toContain('email_hash');
    expect(roomJson).not.toContain('author_id');
    expect(roomJson).not.toContain('token_hash');
    expect(roomJson).not.toContain('user_agent_hash');
    expect(roomJson).not.toContain('@atria.edu');

    // Test Confessions Feed
    const confRes = await app.request('/api/confessions?sort=hot', {
      headers: { Cookie: alice.cookie },
    });
    const confJson = await confRes.text();

    expect(confJson).not.toContain('email_hash');
    expect(confJson).not.toContain('author_id');
    expect(confJson).not.toContain('@atria.edu');
  });

  // -------------------------------------------------------------------------
  // 2. Authorization & IDOR Tests
  // -------------------------------------------------------------------------
  it('Authorization: Non-member CANNOT read or post in private DM/Collab rooms (IDOR defense)', async () => {
    const app = createApp();
    const alice = await createTestUser(`sec_alice2_${Date.now()}@atria.edu`);
    const intruder = await createTestUser(`sec_intruder_${Date.now()}@atria.edu`);

    // Create private room with only Alice as member
    const [privateRoom] = await db
      .insert(rooms)
      .values({
        slug: `priv-test-${Date.now()}`,
        name: 'Private Project',
        description: 'Private team room',
        type: 'collab_thread',
        isLocked: false,
        isArchived: false,
        createdBy: alice.user.id,
      })
      .returning();

    await db.insert(roomMembers).values({
      roomId: privateRoom!.id,
      userId: alice.user.id,
      role: 'member',
    });

    // Intruder attempts to fetch private messages
    const intruderGet = await app.request(`/api/rooms/${privateRoom!.slug}/messages`, {
      headers: { Cookie: intruder.cookie },
    });
    expect(intruderGet.status).toBe(403);

    // Intruder attempts to post in private room
    const intruderPost = await app.request(`/api/rooms/${privateRoom!.slug}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: intruder.cookie,
      },
      body: JSON.stringify({ body: 'Hacked message' }),
    });
    expect(intruderPost.status).toBe(403);
  });

  it('Role-Based Guard: Regular member CANNOT approve confessions or access mod panel', async () => {
    const app = createApp();
    const regularMember = await createTestUser(`sec_member_${Date.now()}@atria.edu`, 'member');

    // Create a pending confession
    const [conf] = await db
      .insert(confessions)
      .values({
        authorId: regularMember.user.id,
        body: 'Pending confession to approve',
        status: 'pending',
      })
      .returning();

    // Regular member attempts to approve
    const approveRes = await app.request(`/api/mod/confessions/${conf!.id}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: regularMember.cookie,
      },
    });
    expect(approveRes.status).toBe(403);

    // Regular member attempts to view mod queue
    const queueRes = await app.request('/api/mod/review-queue', {
      headers: { Cookie: regularMember.cookie },
    });
    expect(queueRes.status).toBe(403);
  });

  it('Banned Account Guard: Banned user is rejected on authenticated routes', async () => {
    const app = createApp();
    const bannedUser = await createTestUser(`sec_banned_${Date.now()}@atria.edu`, 'member', 'banned');

    const meRes = await app.request('/api/me', {
      headers: { Cookie: bannedUser.cookie },
    });
    expect(meRes.status).toBe(403);
  });

  // -------------------------------------------------------------------------
  // 3. Security Headers Test
  // -------------------------------------------------------------------------
  it('Security Headers: Verifies CSP, nosniff, DENY frame options, and Permissions-Policy', async () => {
    const app = createApp();
    const res = await app.request('/api/health');

    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Permissions-Policy')).toContain('camera=()');
  });

  // -------------------------------------------------------------------------
  // 4. Request Size Limit Test
  // -------------------------------------------------------------------------
  it('Abuse Defense: Rejects payloads exceeding maximum request size (>100KB)', async () => {
    const app = createApp();
    const alice = await createTestUser(`sec_size_${Date.now()}@atria.edu`);

    const oversizedBody = 'A'.repeat(150 * 1024); // 150KB

    const res = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: alice.cookie,
        'Content-Length': String(oversizedBody.length),
      },
      body: JSON.stringify({ body: oversizedBody }),
    });

    expect(res.status).toBe(413);
  });
});
