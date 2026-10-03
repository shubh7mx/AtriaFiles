import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, blocks } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';

describe('User Profiles & Privacy API (/api/users/:handle)', () => {
  const app = createApp();

  async function createTestUser(emailPrefix: string, role: 'member' | 'mod' | 'admin' = 'member') {
    const randomSuffix = `${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
    const email = `${emailPrefix}_${randomSuffix}@atria.edu`;
    const emailHash = hashEmail(email);
    const handle = `Op_${randomSuffix.slice(0, 15)}`;

    const [created] = await db
      .insert(users)
      .values({
        emailHash,
        handle,
        avatarSeed: Math.floor(Math.random() * 10000),
        role,
      })
      .returning();

    const { rawToken, tokenHash } = generateSessionToken();
    await db.insert(sessions).values({
      userId: created!.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    });

    return { user: created!, token: rawToken };
  }

  it('GET /api/users/:handle returns PublicProfileDTO and NEVER leaks internal id, emailHash, or confessions', async () => {
    const alice = await createTestUser('alice_profile', 'member');
    const bob = await createTestUser('bob_profile', 'mod');

    const res = await app.request(`/api/users/${bob.user.handle}`, {
      headers: {
        Cookie: `${SESSION_COOKIE_NAME}=${alice.token}`,
      },
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; profile?: Record<string, unknown> };
    expect(body.ok).toBe(true);
    expect(body.profile).toBeDefined();

    // Verify public properties exist
    expect(body.profile.handle).toBe(bob.user.handle);
    expect(body.profile.role).toBe('mod');
    expect(body.profile.tierTitle).toBe('Moderator');
    expect(typeof body.profile.joinedMonthYear).toBe('string');
    expect(body.profile.joinedMonthYear).not.toMatch(/^\d{4}-\d{2}-\d{2}/);

    // STRICT SECURITY ASSERTIONS: Never reveal sensitive fields
    const rawString = JSON.stringify(body);
    expect(rawString).not.toContain(bob.user.id);
    expect(rawString).not.toContain(bob.user.emailHash);
    expect(body.profile.id).toBeUndefined();
    expect(body.profile.emailHash).toBeUndefined();
    expect(body.profile.confessions).toBeUndefined();
  });

  it('Blocked profiles return 404 with generic message', async () => {
    const alice = await createTestUser('alice_block');
    const bob = await createTestUser('bob_block');

    // Bob blocks Alice
    await db.insert(blocks).values({
      blockerId: bob.user.id,
      blockedId: alice.user.id,
    });

    // Alice requests Bob's profile
    const res = await app.request(`/api/users/${bob.user.handle}`, {
      headers: {
        Cookie: `${SESSION_COOKIE_NAME}=${alice.token}`,
      },
    });

    expect(res.status).toBe(404);
    const body = (await res.json()) as { ok: boolean; error?: string };
    expect(body.ok).toBe(false);
    expect(body.error).toBe("This profile isn't available.");
  });

  it('Updating avatar persists valid Boring Avatar configuration', async () => {
    const alice = await createTestUser('alice_avatar');

    const res = await app.request('/api/users/me/avatar', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `${SESSION_COOKIE_NAME}=${alice.token}`,
      },
      body: JSON.stringify({
        avatarConfig: {
          v: 1,
          variant: 'pixel',
          paletteIndex: 2,
          seed: 'alice-custom-seed',
        },
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; avatarConfig: { variant: string; paletteIndex: number } };
    expect(body.ok).toBe(true);
    expect(body.avatarConfig.variant).toBe('pixel');
    expect(body.avatarConfig.paletteIndex).toBe(2);
  });
});
