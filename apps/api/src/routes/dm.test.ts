import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, messages, rooms } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Anonymous DMs & Anti-Harassment Safeguards', () => {
  async function createTestUser(email: string, daysOld = 0, messageCount = 0) {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    const createdDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `DmUser${Math.floor(Math.random() * 100000)}`,
          avatarSeed: Math.floor(Math.random() * 10000),
          createdAt: createdDate,
        })
        .returning();
      u = created!;
    } else {
      await db.update(users).set({ createdAt: createdDate, status: 'active' }).where(eq(users.id, u.id));
      u.createdAt = createdDate;
      u.status = 'active';
    }

    // Seed dummy messages if messageCount > 0
    if (messageCount > 0) {
      const [genRoom] = await db.select().from(rooms).where(eq(rooms.slug, 'general')).limit(1);
      if (genRoom) {
        for (let i = 0; i < messageCount; i++) {
          await db.insert(messages).values({
            roomId: genRoom.id,
            authorId: u.id,
            body: `Seeded public message ${i + 1}`,
          });
        }
      }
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

  it('Unlock criteria: Blocked for young accounts or accounts with <20 messages', async () => {
    const app = createApp();
    const newUser = await createTestUser('dm_young@atria.edu', 1, 5); // 1 day old, 5 messages

    const reqRes = await app.request('/api/dm/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: newUser.cookie,
      },
      body: JSON.stringify({
        targetHandle: 'Anyone',
      }),
    });

    expect(reqRes.status).toBe(403);
    const data = (await reqRes.json()) as { error: string };
    expect(data.error).toContain('DMs unlock in');
  });

  it('Full DM Flow: Qualified user requests -> Recipient accepts -> Private room created & works -> Mutual blocking removes room', async () => {
    const app = createApp();
    const alice = await createTestUser(`alice_dm_${Date.now()}@atria.edu`, 10, 25); // 10 days old, 25 messages (UNLOCKED)
    const bob = await createTestUser(`bob_dm_${Date.now()}@atria.edu`, 10, 25);     // 10 days old, 25 messages (UNLOCKED)

    // 1. Alice sends DM request to Bob
    const sendReqRes = await app.request('/api/dm/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({
        targetHandle: bob.user.handle,
        contextSnippet: 'Loved your project pitch!',
      }),
    });

    const reqData = (await sendReqRes.json()) as any;
    if (sendReqRes.status !== 201) {
      console.log('SEND REQ ERROR:', reqData);
    }
    expect(sendReqRes.status).toBe(201);
    const dmRequestId = reqData.request.id;
    expect(reqData.request.status).toBe('pending');

    // 2. Bob checks incoming requests
    const bobInboxRes = await app.request('/api/dm/requests', {
      headers: { Cookie: bob.cookie },
    });
    expect(bobInboxRes.status).toBe(200);
    const bobInbox = (await bobInboxRes.json()) as { incoming: Array<{ id: string; fromUserHandle: string }> };
    expect(bobInbox.incoming.some((r) => r.id === dmRequestId)).toBe(true);

    // 3. Bob accepts request -> creates private DM room
    const acceptRes = await app.request(`/api/dm/requests/${dmRequestId}/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: bob.cookie,
      },
    });

    expect(acceptRes.status).toBe(200);
    const acceptData = (await acceptRes.json()) as { roomSlug: string };
    const dmRoomSlug = acceptData.roomSlug;
    expect(dmRoomSlug).toContain('dm-');

    // 4. Alice and Bob can chat in the private DM room
    const postRes = await app.request(`/api/rooms/${dmRoomSlug}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({
        body: 'Hello Bob! Thanks for accepting my DM request.',
      }),
    });
    expect(postRes.status).toBe(200);

    const bobReadRes = await app.request(`/api/rooms/${dmRoomSlug}/messages`, {
      headers: { Cookie: bob.cookie },
    });
    expect(bobReadRes.status).toBe(200);
    const readData = (await bobReadRes.json()) as { messages: Array<{ body: string }> };
    expect(readData.messages[0]?.body).toContain('Hello Bob');

    // 5. Outsider CANNOT read the private DM
    const charlie = await createTestUser('charlie_dm_outsider@atria.edu', 10, 25);
    const outsiderRead = await app.request(`/api/rooms/${dmRoomSlug}/messages`, {
      headers: { Cookie: charlie.cookie },
    });
    expect(outsiderRead.status).toBe(403);

    // 6. Bob blocks Alice -> Destroys DM room and blocks future requests
    const blockRes = await app.request('/api/dm/block', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: bob.cookie,
      },
      body: JSON.stringify({
        targetHandle: alice.user.handle,
      }),
    });
    expect(blockRes.status).toBe(200);

    // Verify room is deleted
    const [deletedRoom] = await db.select().from(rooms).where(eq(rooms.slug, dmRoomSlug));
    expect(deletedRoom).toBeUndefined();

    // Alice attempts to re-request Bob -> MUST BE BLOCKED
    const retryReq = await app.request('/api/dm/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({
        targetHandle: bob.user.handle,
      }),
    });
    expect(retryReq.status).toBe(403);
  });
});
