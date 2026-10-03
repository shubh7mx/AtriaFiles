import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import {
  users,
  sessions,
  pairs,
  rooms,
  userStats,
} from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq, and } from 'drizzle-orm';

describe('Pair Up Architecture & Private DM Lifecycle', () => {
  const app = createApp();

  async function createPairTestUser(daysOld = 10, messageCount = 25, role: 'member' | 'mod' | 'admin' = 'member') {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const email = `pair-${randomSuffix}@atria.edu`;
    const createdAt = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    const [user] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(email),
        handle: `Pair_${randomSuffix}`,
        role,
        createdAt,
      })
      .returning();

    // Create userStats with sufficient messageCount
    await db.insert(userStats).values({
      userId: user!.id,
      messagesSent: messageCount,
    });

    const { rawToken, tokenHash } = generateSessionToken();
    await db.insert(sessions).values({
      userId: user!.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return { user: user!, cookie: `${SESSION_COOKIE_NAME}=${rawToken}` };
  }

  it('enforces 7-day account age and 20-message unlock rule before sending pair request', async () => {
    const youngUser = await createPairTestUser(2, 5); // 2 days old, 5 messages
    const target = await createPairTestUser(10, 30);

    const res = await app.request('/api/pairs/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: youngUser.cookie,
      },
      body: JSON.stringify({
        targetHandle: target.user.handle,
      }),
    });

    expect(res.status).toBe(403);
    const data = (await res.json()) as any;
    expect(data.error).toContain('unlocks in');
  });

  it('handles pair request -> accept lifecycle -> creates private 1-on-1 thread', async () => {
    const sender = await createPairTestUser(10, 30);
    const recipient = await createPairTestUser(10, 30);

    // 1. Sender sends pair request
    const reqRes = await app.request('/api/pairs/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sender.cookie,
      },
      body: JSON.stringify({
        targetHandle: recipient.user.handle,
      }),
    });

    expect(reqRes.status).toBe(201);
    const reqData = (await reqRes.json()) as any;
    const requestId = reqData.requestId;

    // 2. Recipient accepts request
    const acceptRes = await app.request(`/api/pairs/${requestId}/accept`, {
      method: 'POST',
      headers: { Cookie: recipient.cookie },
    });

    expect(acceptRes.status).toBe(200);
    const acceptData = (await acceptRes.json()) as any;
    expect(acceptData.threadId).toBeDefined();

    // 3. Verify active pair created
    const [userLow, userHigh] = sender.user.id < recipient.user.id ? [sender.user.id, recipient.user.id] : [recipient.user.id, sender.user.id];
    const [pair] = await db
      .select()
      .from(pairs)
      .where(and(eq(pairs.userLow, userLow), eq(pairs.userHigh, userHigh)));

    expect(pair).toBeDefined();
    expect(pair?.status).toBe('active');
  });

  it('auto-matches and pairs when both users send requests to each other', async () => {
    const userA = await createPairTestUser(10, 30);
    const userB = await createPairTestUser(10, 30);

    // User A requests User B
    await app.request('/api/pairs/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: userA.cookie,
      },
      body: JSON.stringify({
        targetHandle: userB.user.handle,
      }),
    });

    // User B requests User A -> triggers auto-match
    const resB = await app.request('/api/pairs/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: userB.cookie,
      },
      body: JSON.stringify({
        targetHandle: userA.user.handle,
      }),
    });

    expect(resB.status).toBe(200);
    const dataB = (await resB.json()) as any;
    expect(dataB.autoMatched).toBe(true);
    expect(dataB.threadId).toBeDefined();
  });

  it('unpairing marks thread read-only', async () => {
    const u1 = await createPairTestUser(10, 30);
    const u2 = await createPairTestUser(10, 30);

    // Auto-pair
    const [userLow, userHigh] = u1.user.id < u2.user.id ? [u1.user.id, u2.user.id] : [u2.user.id, u1.user.id];
    const [thread] = await db
      .insert(rooms)
      .values({
        slug: `dm_test_${Date.now()}`,
        name: 'Private Thread',
        type: 'dm',
        isLocked: false,
      })
      .returning();

    await db.insert(pairs).values({
      userLow,
      userHigh,
      threadId: thread!.id,
      status: 'active',
    });

    // Unpair
    const unpairRes = await app.request('/api/pairs/unpair', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: u1.cookie,
      },
      body: JSON.stringify({
        threadId: thread!.id,
      }),
    });

    expect(unpairRes.status).toBe(200);
    const [updatedRoom] = await db.select().from(rooms).where(eq(rooms.id, thread!.id));
    expect(updatedRoom?.isLocked).toBe(true);
  });

  it('allows sending introductory DM request with initial message and populates first message upon acceptance', async () => {
    const sender = await createPairTestUser(10, 30);
    const recipient = await createPairTestUser(10, 30);

    const introText = 'Hey! Saw your post in Collab, wanted to connect about the hackathon.';

    // 1. Send DM request with initialMessage
    const reqRes = await app.request('/api/pairs/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sender.cookie,
      },
      body: JSON.stringify({
        targetHandle: recipient.user.handle,
        initialMessage: introText,
      }),
    });

    expect(reqRes.status).toBe(201);
    const reqData = (await reqRes.json()) as any;
    const requestId = reqData.requestId;

    // 2. Recipient views incoming requests and sees the introductory message
    const incomingRes = await app.request('/api/pairs/incoming', {
      headers: { Cookie: recipient.cookie },
    });
    expect(incomingRes.status).toBe(200);
    const incomingData = (await incomingRes.json()) as any;
    const foundReq = incomingData.incoming.find((r: any) => r.id === requestId);
    expect(foundReq).toBeDefined();
    expect(foundReq.sourceMessageSnippet).toBe(introText);

    // 3. Recipient accepts request
    const acceptRes = await app.request(`/api/pairs/${requestId}/accept`, {
      method: 'POST',
      headers: { Cookie: recipient.cookie },
    });
    expect(acceptRes.status).toBe(200);
    const acceptData = (await acceptRes.json()) as any;

    // 4. Verify the thread contains the initial message
    const msgsRes = await app.request(`/api/rooms/${acceptData.threadId}/messages`, {
      headers: { Cookie: recipient.cookie },
    });
    expect(msgsRes.status).toBe(200);
    const msgsData = (await msgsRes.json()) as any;
    expect(msgsData.messages).toHaveLength(1);
    expect(msgsData.messages[0].body).toBe(introText);
  });
});
