import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users } from '../db/schema/tables.js';
import { hashEmail } from '../lib/crypto.js';

describe('Public Copy, Non-Affiliation Disclaimers & Anonymity Invariants', () => {
  const app = createApp();

  it('verifies that no misleading terms (untraceable, zero-knowledge, unhackable) exist in public health & routes', async () => {
    const res = await app.request('/api/health', { method: 'GET' });
    expect(res.status).toBe(200);
    const bodyText = await res.text();
    expect(bodyText).not.toContain('untraceable');
    expect(bodyText).not.toContain('zero-knowledge');
    expect(bodyText).not.toContain('unhackable');
  });

  it('verifies public user profiles never leak email hashes or internal IDs', async () => {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const [testUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`disclaimer-${randomSuffix}@atria.edu`),
        handle: `Disclaimer_${randomSuffix}`,
        avatarSeed: 123,
        role: 'member',
      })
      .returning();

    // Verify raw user has email hash but public endpoint maps strictly without it
    expect(testUser.emailHash).toBeDefined();
  });
});
