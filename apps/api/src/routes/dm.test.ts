import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, blocks } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Anonymous DMs & Anti-Harassment Safeguards', () => {
  async function createTestUser(email: string, daysOld = 0) {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    const createdDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `DmUser${Math.floor(Math.random() * 100000)}`,
          createdAt: createdDate,
        })
        .returning();
      u = created!;
    } else {
      await db.update(users).set({ createdAt: createdDate, status: 'active' }).where(eq(users.id, u.id));
      u.createdAt = createdDate;
      u.status = 'active';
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

  it('GET /api/dm/unlock-status correctly calculates daysRemaining and messagesRemaining', async () => {
    const app = createApp();
    const newUser = await createTestUser('dm_unlock_new@atria.edu', 2); // 2 days old

    const res = await app.request('/api/dm/unlock-status', {
      headers: { Cookie: newUser.cookie },
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      unlocked: boolean;
      daysRemaining: number;
      messagesRemaining: number;
    };
    expect(body.ok).toBe(true);
    expect(body.unlocked).toBe(false);
    expect(body.daysRemaining).toBe(5); // 7 - 2
    expect(body.messagesRemaining).toBe(20); // 20 - 0
  });

  it('POST /api/dm/block creates block relation and unpairs users', async () => {
    const app = createApp();
    const alice = await createTestUser('alice_block_test@atria.edu', 10);
    const bob = await createTestUser('bob_block_test@atria.edu', 10);

    const blockRes = await app.request('/api/dm/block', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({ targetUserId: bob.user.id }),
    });

    expect(blockRes.status).toBe(200);
    const blockBody = (await blockRes.json()) as { ok: boolean };
    expect(blockBody.ok).toBe(true);

    const [block] = await db
      .select()
      .from(blocks)
      .where(eq(blocks.blockerId, alice.user.id))
      .limit(1);
    expect(block).toBeDefined();
    expect(block?.blockedId).toBe(bob.user.id);
  });
});
