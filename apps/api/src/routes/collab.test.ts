import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import {
  users,
  sessions,
  collabPosts,
} from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { eq } from 'drizzle-orm';

const SESSION_COOKIE_NAME = 'af_session';

async function createTestUser(email: string, daysOld = 10) {
  const [user] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(email),
      handle: `Test_${Math.random().toString(36).substring(2, 8)}`,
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

describe('Project Collab Suite', () => {
  it('handles separate collab profile, post creation, request to join, and host accept flow', async () => {
    const app = createApp();
    const leader = await createTestUser(`leader_${Date.now()}@atria.edu`);
    const member1 = await createTestUser(`member1_${Date.now()}@atria.edu`);

    // 1. Leader sets up separate Collab Profile
    await app.request('/api/collab/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: leader.cookie },
      body: JSON.stringify({ displayName: 'LeaderAlex', semester: 5, branch: 'CSE', skills: ['React'] }),
    });

    // 2. Member sets up separate Collab Profile
    await app.request('/api/collab/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: member1.cookie },
      body: JSON.stringify({ displayName: 'DevRahul', semester: 3, branch: 'ISE', skills: ['Python'] }),
    });

    // 3. Leader creates a collab post with spotsTotal = 2
    const createRes = await app.request('/api/collab/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: leader.cookie },
      body: JSON.stringify({
        title: 'EV Smart Battery Telemetry System',
        description: 'Building an IoT CAN bus logger for the formula student vehicle.',
        category: 'Side project',
        meetingMode: 'Online',
        semester: 5,
        branch: 'CSE',
        tags: ['iot', 'embedded'],
        spotsTotal: 2,
      }),
    });

    expect(createRes.status).toBe(200);
    const createData = (await createRes.json()) as any;
    expect(createData.ok).toBe(true);
    const postId = createData.postId;

    // 4. Member requests to join
    const reqRes = await app.request(`/api/collab/posts/${postId}/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: member1.cookie },
      body: JSON.stringify({ note: 'I have experience with CAN bus.' }),
    });

    expect(reqRes.status).toBe(200);

    // 5. Leader checks incoming requests
    const listReqsRes = await app.request(`/api/collab/posts/${postId}/requests`, {
      headers: { Cookie: leader.cookie },
    });

    expect(listReqsRes.status).toBe(200);
    const reqsData = (await listReqsRes.json()) as any;
    expect(reqsData.requests.length).toBe(1);
    expect(reqsData.requests[0].requesterProfile.displayName).toBe('DevRahul');
    const requestId = reqsData.requests[0].id;

    // 6. Leader accepts request
    const acceptRes = await app.request(`/api/collab/requests/${requestId}/accept`, {
      method: 'POST',
      headers: { Cookie: leader.cookie },
    });

    expect(acceptRes.status).toBe(200);

    // 7. Verify post is now full (spotsTaken = 2 / 2)
    const [updatedPost] = await db.select().from(collabPosts).where(eq(collabPosts.id, postId)).limit(1);
    expect(updatedPost?.spotsTaken).toBe(2);
    expect(updatedPost?.status).toBe('full');
  });
});
