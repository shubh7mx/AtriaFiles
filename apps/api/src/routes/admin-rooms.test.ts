import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, rooms, roomRequests, messages } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { archiveInactiveRooms } from '../lib/room-archiver.js';
import { eq } from 'drizzle-orm';

describe('Admin Rooms, Student Room Requests & Archiver Lifecycle', () => {
  async function createTestUser(email: string, role: 'member' | 'mod' | 'admin' = 'member') {
    const emailHash = hashEmail(email);
    let [u] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);

    if (!u) {
      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `ReqUser${Math.floor(Math.random() * 100000)}`,
          avatarSeed: Math.floor(Math.random() * 10000),
          role,
        })
        .returning();
      u = created!;
    } else if (u.role !== role) {
      await db.update(users).set({ role }).where(eq(users.id, u.id));
      u.role = role;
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

  it('Complete Workflow: Member requests room -> Admin approves -> Room goes live with welcome message -> Inactive threshold archives it', async () => {
    const app = createApp();
    const student = await createTestUser('req_student@atria.edu', 'member');
    const admin = await createTestUser('req_admin@atria.edu', 'admin');

    // 1. Student submits room request
    const reqRes = await app.request('/api/room-requests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: student.cookie,
      },
      body: JSON.stringify({
        name: 'Quantum Computing Club',
        purpose: 'Discussion and paper reading group for quantum algorithms and Qiskit.',
        whyNeeded: 'No existing room covers quantum physics and quantum computing algorithms.',
      }),
    });

    expect(reqRes.status).toBe(201);
    const reqData = (await reqRes.json()) as { request: { id: string; status: string } };
    const requestId = reqData.request.id;
    expect(reqData.request.status).toBe('pending');

    // 2. Admin views pending room requests
    const listRes = await app.request('/api/admin/rooms/requests', {
      headers: { Cookie: admin.cookie },
    });
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { requests: Array<{ id: string }> };
    expect(listData.requests.some((r) => r.id === requestId)).toBe(true);

    // 3. Admin approves request
    const approveRes = await app.request(`/api/admin/rooms/requests/${requestId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: admin.cookie,
      },
      body: JSON.stringify({
        slug: 'quantum-computing',
        description: 'Approved student channel for quantum computing algorithms.',
        pinnedWelcomeMessage: 'Welcome to #quantum-computing! Pinning Qiskit quickstart links.',
      }),
    });

    expect(approveRes.status).toBe(200);
    const approveData = (await approveRes.json()) as { room: { id: string; slug: string } };
    const roomSlug = approveData.room.slug;
    expect(roomSlug).toBe('quantum-computing');

    // 4. Verify room exists and contains pinned welcome message
    const [createdRoom] = await db.select().from(rooms).where(eq(rooms.slug, roomSlug));
    expect(createdRoom).toBeDefined();
    expect(createdRoom?.isArchived).toBe(false);

    const roomMsgs = await db.select().from(messages).where(eq(messages.roomId, createdRoom!.id));
    expect(roomMsgs.length).toBeGreaterThanOrEqual(1);
    expect(roomMsgs[0]?.body).toContain('Welcome to #quantum-computing');

    // 5. Inactive Room Archiver Test (with configurable threshold = 0 days to simulate inactivity)
    // First, set message creation date to 40 days ago
    const fortyDaysAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    await db.update(messages).set({ createdAt: fortyDaysAgo }).where(eq(messages.roomId, createdRoom!.id));
    await db.update(rooms).set({ createdAt: fortyDaysAgo }).where(eq(rooms.id, createdRoom!.id));

    const archiveResult = await archiveInactiveRooms(30, admin.user.id);
    expect(archiveResult.archivedCount).toBeGreaterThanOrEqual(1);
    expect(archiveResult.roomSlugs).toContain(roomSlug);

    // Verify room is now archived
    const [archivedRoom] = await db.select().from(rooms).where(eq(rooms.slug, roomSlug));
    expect(archivedRoom?.isArchived).toBe(true);

    // 6. Admin restores the archived room
    const restoreRes = await app.request(`/api/admin/rooms/${createdRoom!.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: admin.cookie,
      },
      body: JSON.stringify({
        isArchived: false,
      }),
    });
    expect(restoreRes.status).toBe(200);

    const [unarchivedRoom] = await db.select().from(rooms).where(eq(rooms.slug, roomSlug));
    expect(unarchivedRoom?.isArchived).toBe(false);

    // Cleanup
    await db.delete(rooms).where(eq(rooms.id, createdRoom!.id));
    await db.delete(roomRequests).where(eq(roomRequests.id, requestId));
  });
});
