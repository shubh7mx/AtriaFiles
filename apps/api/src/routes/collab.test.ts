import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { collabPosts, users, sessions, rooms } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Collab Board & Private Thread Lifecycle Integration Tests', () => {
  async function createTestUser(email: string, role: 'member' | 'mod' | 'admin' = 'member') {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `CollabUser${Math.floor(Math.random() * 10000)}`,
          role,
          createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
        })
        .returning();
      u = created!;
    } else {
      const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
      await db.update(users).set({ createdAt: twoDaysAgo }).where(eq(users.id, u.id));
      u.createdAt = twoDaysAgo;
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

  it('Collab Lifecycle: Create project -> Spots update -> Full post prevents overbooking -> Private thread hidden from non-members', async () => {
    const app = createApp();
    const leader = await createTestUser('collab_lead@atria.edu');
    const member1 = await createTestUser('collab_dev1@atria.edu');
    const member2 = await createTestUser('collab_dev2@atria.edu');
    const outsider = await createTestUser('collab_outsider@atria.edu');

    // 1. Leader creates a collab post with spotsTotal = 2 (spotsTaken will be 1 initially)
    const createRes = await app.request('/api/collab', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: leader.cookie,
      },
      body: JSON.stringify({
        title: 'EV Smart Battery Telemetry System',
        description: 'Building an IoT CAN bus logger for the formula student vehicle.',
        tags: ['iot', 'embedded', 'react'],
        spotsTotal: 2,
      }),
    });

    expect(createRes.status).toBe(201);
    const createData = (await createRes.json()) as {
      post: {
        id: string;
        spotsTaken: number;
        spotsTotal: number;
        status: string;
        threadRoomSlug: string;
        isOwner: boolean;
        isMember: boolean;
      };
    };

    const postId = createData.post.id;
    const roomSlug = createData.post.threadRoomSlug;

    expect(createData.post.spotsTaken).toBe(1);
    expect(createData.post.spotsTotal).toBe(2);
    expect(createData.post.status).toBe('open');
    expect(createData.post.isOwner).toBe(true);
    expect(createData.post.isMember).toBe(true);
    expect(roomSlug).toBeDefined();

    // 2. PRIVACY CHECK: Check public feed does NOT leak authorId or email
    const feedRes = await app.request('/api/collab?status=open');
    expect(feedRes.status).toBe(200);
    const feedData = (await feedRes.json()) as { posts: Array<Record<string, unknown>> };
    const listedPost = feedData.posts.find((p) => p.id === postId);

    expect(listedPost).toBeDefined();
    expect('authorId' in (listedPost || {})).toBe(false);
    expect('author_id' in (listedPost || {})).toBe(false);
    expect('email' in (listedPost || {})).toBe(false);
    expect(listedPost?.ownerHandle).toBe(leader.user.handle);

    // 3. Outsider attempts to read private collab thread messages -> MUST BE 403 Forbidden
    const outsiderReadRes = await app.request(`/api/rooms/${roomSlug}/messages`, {
      headers: { Cookie: outsider.cookie },
    });
    expect(outsiderReadRes.status).toBe(403);
    const outsiderReadData = (await outsiderReadRes.json()) as { ok: boolean; error: string };
    expect(outsiderReadData.ok).toBe(false);
    expect(outsiderReadData.error).toContain('Access denied');

    // 4. Member 1 joins the project
    const joinRes1 = await app.request(`/api/collab/${postId}/join`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        Cookie: member1.cookie,
      },
    });
    expect(joinRes1.status).toBe(200);
    const joinData1 = (await joinRes1.json()) as {
      post: { spotsTaken: number; spotsTotal: number; status: string; isMember: boolean };
    };

    expect(joinData1.post.spotsTaken).toBe(2);
    expect(joinData1.post.status).toBe('full'); // Auto-closed because spotsTotal = 2
    expect(joinData1.post.isMember).toBe(true);

    // 5. Member 2 tries to join full project -> MUST BE REJECTED (no overbooking)
    const joinRes2 = await app.request(`/api/collab/${postId}/join`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        Cookie: member2.cookie,
      },
    });
    expect(joinRes2.status).toBe(400);

    // 6. Member 1 can now read and post messages in the private thread
    const memberPostMsgRes = await app.request(`/api/rooms/${roomSlug}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: member1.cookie,
      },
      body: JSON.stringify({
        body: 'Hey team! Ready to start working on the CAN bus parser.',
      }),
    });
    expect(memberPostMsgRes.status).toBe(200);

    const memberReadRes = await app.request(`/api/rooms/${roomSlug}/messages`, {
      headers: { Cookie: member1.cookie },
    });
    expect(memberReadRes.status).toBe(200);
    const memberReadData = (await memberReadRes.json()) as { messages: Array<{ body: string }> };
    expect(memberReadData.messages.some((m) => m.body.includes('CAN bus parser'))).toBe(true);

    // 7. Member 1 leaves the project -> spots decremented & reopened to 'open'
    const leaveRes = await app.request(`/api/collab/${postId}/leave`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        Cookie: member1.cookie,
      },
    });
    expect(leaveRes.status).toBe(200);
    const leaveData = (await leaveRes.json()) as {
      post: { spotsTaken: number; status: string };
    };
    expect(leaveData.post.spotsTaken).toBe(1);
    expect(leaveData.post.status).toBe('open');

    // 8. Outsider still cannot read thread
    const outsiderReadAgain = await app.request(`/api/rooms/${roomSlug}/messages`, {
      headers: { Cookie: outsider.cookie },
    });
    expect(outsiderReadAgain.status).toBe(403);

    // Cleanup
    await db.delete(collabPosts).where(eq(collabPosts.id, postId));
    const [delRoom] = await db.select().from(rooms).where(eq(rooms.slug, roomSlug));
    if (delRoom) {
      await db.delete(rooms).where(eq(rooms.id, delRoom.id));
    }
  });

  it('Rate limits open projects to max 2 per user', async () => {
    const app = createApp();
    const student = await createTestUser('collab_rate@atria.edu');

    // Post 1
    const p1 = await app.request('/api/collab', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        title: 'Project Alpha One',
        description: 'First project for robotics simulation and path planning.',
        spotsTotal: 4,
      }),
    });
    expect(p1.status).toBe(201);
    const p1Data = (await p1.json()) as { post: { id: string } };

    // Post 2
    const p2 = await app.request('/api/collab', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        title: 'Project Beta Two',
        description: 'Second project for campus food delivery rover.',
        spotsTotal: 4,
      }),
    });
    expect(p2.status).toBe(201);
    const p2Data = (await p2.json()) as { post: { id: string } };

    // Post 3 -> MUST BE REJECTED 429
    const p3 = await app.request('/api/collab', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        title: 'Project Gamma Three',
        description: 'Third project attempt should be blocked by rate limit.',
        spotsTotal: 4,
      }),
    });
    expect(p3.status).toBe(429);

    // Cleanup
    await db.delete(collabPosts).where(eq(collabPosts.id, p1Data.post.id));
    await db.delete(collabPosts).where(eq(collabPosts.id, p2Data.post.id));
  });
});
