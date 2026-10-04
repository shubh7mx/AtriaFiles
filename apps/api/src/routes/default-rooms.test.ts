import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import {
  users,
  sessions,
  rooms,
} from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { ensureDefaultRooms } from '../lib/default-rooms.js';

const SESSION_COOKIE_NAME = 'af_session';

async function createTestUser(email: string, daysOld = 10) {
  const [user] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(email),
      handle: `User_${Math.random().toString(36).substring(2, 8)}`,
      role: 'member',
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

describe('Default Rooms Invariants & Core Workflows', () => {
  let app: any;

  beforeEach(async () => {
    app = createApp();
    await ensureDefaultRooms();
  });

  it('verifies default room structure exists in DB', async () => {
    const defaultSlugs = ['general', 'brutal', 'confessions', 'collab'];
    const dbRooms = await db.select().from(rooms);
    const existingSlugs = dbRooms.map((r) => r.slug);

    for (const slug of defaultSlugs) {
      expect(existingSlugs).toContain(slug);
    }
  });

  it('enforces link policy on general room', async () => {
    const youngUser = await createTestUser(`young_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@atria.edu`, 0);
    const res = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: youngUser.cookie,
      },
      body: JSON.stringify({
        body: 'Check out this website: https://example.com',
      }),
    });

    expect(res.status).toBe(422);
  });
});
