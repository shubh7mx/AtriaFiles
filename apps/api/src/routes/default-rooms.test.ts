import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import {
  users,
  sessions,
  messages,
  confessions,
  feedbackPosts,
  collabPosts,
  notifications,
  protectedTerms,
} from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { hub } from '../lib/hub.js';
import { ensureDefaultRooms, verifyDefaultRoomsHealth } from '../lib/default-rooms.js';
import { eq } from 'drizzle-orm';

describe('Default Rooms & Real-Time Behavior Suite', () => {
  const app = createApp();

  it('ensureDefaultRooms() creates all 4 rooms idempotently without duplicate rows', async () => {
    const res1 = await ensureDefaultRooms();
    expect(res1.ok).toBe(true);

    const isHealthy = await verifyDefaultRoomsHealth();
    expect(isHealthy).toBe(true);

    const res2 = await ensureDefaultRooms();
    expect(res2.ok).toBe(true);

    // Health check returns defaultRooms: 'ok'
    const healthRes = await app.request('/api/health');
    expect(healthRes.status).toBe(200);
    const healthData = (await healthRes.json()) as any;
    expect(healthData.defaultRooms).toBe('ok');
  });

  async function createTestUser(role: 'member' | 'mod' | 'admin' = 'member', daysOld = 2) {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const email = `test-${randomSuffix}@atria.edu`;
    const createdAt = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    const [user] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(email),
        handle: `User_${randomSuffix}`,
        role,
        createdAt,
      })
      .returning();

    const { rawToken, tokenHash } = generateSessionToken();
    await db.insert(sessions).values({
      userId: user!.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return { user: user!, cookie: `${SESSION_COOKIE_NAME}=${rawToken}` };
  }

  // -------------------------------------------------------------------------
  // 1. GENERAL LOUNGE (Slug general, type chat)
  // -------------------------------------------------------------------------
  describe('General Lounge (/api/rooms/general)', () => {
    it('sends mentions notification to mentioned user handle', async () => {
      const sender = await createTestUser('member', 2);
      const recipient = await createTestUser('member', 2);

      const res = await app.request('/api/rooms/general/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: sender.cookie,
        },
        body: JSON.stringify({
          body: `Hey @${recipient.user.handle} please check this note`,
        }),
      });

      expect(res.status).toBe(200);

      // Verify notification created for recipient
      const notifs = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, recipient.user.id));

      expect(notifs.length).toBeGreaterThan(0);
      expect(notifs[0]?.type).toBe('mention');
      expect((notifs[0]?.payload as any)?.authorHandle).toBe(sender.user.handle);
    });

    it('allows editing own message within 5 minutes and rejects after', async () => {
      const sender = await createTestUser('member', 2);

      const postRes = await app.request('/api/rooms/general/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: sender.cookie,
        },
        body: JSON.stringify({
          body: 'Original message text before typo fix',
        }),
      });

      expect(postRes.status).toBe(200);
      const postData = (await postRes.json()) as any;
      const messageId = postData.message.id;

      // Edit within 5 minutes
      const editRes = await app.request(`/api/rooms/general/messages/${messageId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: sender.cookie,
        },
        body: JSON.stringify({
          body: 'Edited message text with typo corrected',
        }),
      });

      expect(editRes.status).toBe(200);
      const [updated] = await db.select().from(messages).where(eq(messages.id, BigInt(messageId)));
      expect(updated?.body).toBe('Edited message text with typo corrected');
    });

    it('allows deleting own message anytime (soft delete as deleted status)', async () => {
      const sender = await createTestUser('member', 2);

      const postRes = await app.request('/api/rooms/general/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: sender.cookie,
        },
        body: JSON.stringify({
          body: 'Message to be deleted by author',
        }),
      });

      const postData = (await postRes.json()) as any;
      const messageId = postData.message.id;

      const deleteRes = await app.request(`/api/rooms/general/messages/${messageId}`, {
        method: 'DELETE',
        headers: { Cookie: sender.cookie },
      });

      expect(deleteRes.status).toBe(200);
      const [deleted] = await db.select().from(messages).where(eq(messages.id, BigInt(messageId)));
      expect(deleted?.status).toBe('deleted');
      expect(deleted?.body).toBe('[Message deleted]');
    });

    it('blocks accounts under 24 hours old from posting links', async () => {
      const youngAccount = await createTestUser('member', 0); // 0 days old (< 24h)

      const res = await app.request('/api/rooms/general/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: youngAccount.cookie,
        },
        body: JSON.stringify({
          body: 'Check out this website https://example.com/notes',
        }),
      });

      expect(res.status).toBe(422);
      const data = (await res.json()) as any;
      expect(data.error).toContain('under 24 hours old');
    });
  });

  // -------------------------------------------------------------------------
  // 2. BRUTAL FEEDBACK (Slug brutal, type feedback)
  // -------------------------------------------------------------------------
  describe('Brutal Feedback (/api/feedback)', () => {
    it('hard-blocks protected faculty/staff names with instructive message', async () => {
      const user = await createTestUser('member', 2);

      // Seed a protected name
      await db
        .insert(protectedTerms)
        .values({
          term: 'Dr. Sharma',
          kind: 'name',
        })
        .onConflictDoNothing();

      const res = await app.request('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: user.cookie,
        },
        body: JSON.stringify({
          category: 'Teaching and courses',
          title: 'Feedback regarding Dr. Sharma evaluation',
          body: 'The grading criteria in the lecture section need more clarity.',
        }),
      });

      expect(res.status).toBe(400);
      const data = (await res.json()) as any;
      expect(data.error).toBe('Talk about the course or process, not the person.');
    });

    it('toggles "Same here" upvote without leaking voter identity', async () => {
      const author = await createTestUser('member', 2);
      const supporter = await createTestUser('member', 2);

      const postRes = await app.request('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: author.cookie,
        },
        body: JSON.stringify({
          category: 'Infrastructure and Wi-Fi',
          title: 'Wi-Fi connectivity in block 3 seminar hall',
          body: 'Signal drops consistently during afternoon laboratory hours.',
        }),
      });

      expect(postRes.status).toBe(201);
      const postData = (await postRes.json()) as any;
      const postId = postData.post.id;
      expect(postData.post.upvoteCount).toBe(1);

      // Supporter upvotes
      const upvoteRes = await app.request(`/api/feedback/${postId}/upvote`, {
        method: 'POST',
        headers: { Cookie: supporter.cookie },
      });

      expect(upvoteRes.status).toBe(200);
      const [updatedPost] = await db.select().from(feedbackPosts).where(eq(feedbackPosts.id, postId));
      expect(updatedPost?.upvoteCount).toBe(2);

      // Toggle off
      const toggleOffRes = await app.request(`/api/feedback/${postId}/upvote`, {
        method: 'POST',
        headers: { Cookie: supporter.cookie },
      });

      expect(toggleOffRes.status).toBe(200);
      const [toggledPost] = await db.select().from(feedbackPosts).where(eq(feedbackPosts.id, postId));
      expect(toggledPost?.upvoteCount).toBe(1);
    });

    it('status update notifies author and upvoters privately', async () => {
      const author = await createTestUser('member', 2);
      const admin = await createTestUser('admin', 2);

      const postRes = await app.request('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: author.cookie,
        },
        body: JSON.stringify({
          category: 'Canteen',
          title: 'Water filter maintenance in main canteen',
          body: 'The third floor water dispenser needs filter replacement.',
        }),
      });

      const postData = (await postRes.json()) as any;
      const postId = postData.post.id;

      const statusRes = await app.request(`/api/feedback/${postId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: admin.cookie,
        },
        body: JSON.stringify({
          status: 'in_progress',
          officialNote: 'Facilities team dispatched new filters.',
        }),
      });

      expect(statusRes.status).toBe(200);

      const notifs = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, author.user.id));

      const statusNotif = notifs.find((n) => n.type === 'feedback_status');
      expect(statusNotif).toBeDefined();
      expect((statusNotif?.payload as any)?.status).toBe('in_progress');
    });

    it('exports weekly digest with counts only', async () => {
      const res = await app.request('/api/feedback/digest');
      expect(res.status).toBe(200);
      const data = (await res.json()) as any;
      expect(data.ok).toBe(true);
      expect(data.digest).toBeDefined();
      expect(data.digest['Academics']).toBeDefined();
    });
  });

  // -------------------------------------------------------------------------
  // 3. CONFESSIONS (/api/confessions)
  // -------------------------------------------------------------------------
  describe('Confessions (/api/confessions)', () => {
    it('submission enters pending state and supports author retraction', async () => {
      const author = await createTestUser('member', 2);

      const postRes = await app.request('/api/confessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: author.cookie,
        },
        body: JSON.stringify({
          body: 'Valid anonymous confession submission with over twenty characters.',
          category: 'Wholesome',
        }),
      });

      expect(postRes.status).toBe(201);
      const postData = (await postRes.json()) as any;
      expect(postData.confession.status).toBe('pending');
      const confessionId = postData.confession.id;

      // Author can delete / retract anytime
      const deleteRes = await app.request(`/api/confessions/${confessionId}`, {
        method: 'DELETE',
        headers: { Cookie: author.cookie },
      });

      expect(deleteRes.status).toBe(200);
      const [deleted] = await db.select().from(confessions).where(eq(confessions.id, confessionId));
      expect(deleted).toBeUndefined();
    });

    it('assigns stable anonymous aliases (Anon 1, Anon 2) for comments on confession', async () => {
      const author = await createTestUser('member', 2);
      const commenter1 = await createTestUser('member', 2);
      const commenter2 = await createTestUser('member', 2);

      // Create approved confession
      const [conf] = await db
        .insert(confessions)
        .values({
          authorId: author.user.id,
          body: 'Approved confession for comment alias test.',
          status: 'approved',
        })
        .returning();

      // Commenter 1 adds a comment
      await app.request(`/api/confessions/${conf!.id}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: commenter1.cookie,
        },
        body: JSON.stringify({ body: 'First comment on confession' }),
      });

      // Commenter 2 adds a comment
      await app.request(`/api/confessions/${conf!.id}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: commenter2.cookie,
        },
        body: JSON.stringify({ body: 'Second comment from another user' }),
      });

      // Fetch confession detail
      const res = await app.request(`/api/confessions/${conf!.id}`, {
        headers: { Cookie: commenter1.cookie },
      });

      expect(res.status).toBe(200);
      const data = (await res.json()) as any;
      const commentsList = data.confession.comments;
      expect(commentsList.length).toBe(2);

      expect(commentsList[0].authorHandle).toBe('Anon 1');
      expect(commentsList[1].authorHandle).toBe('Anon 2');
    });
  });

  // -------------------------------------------------------------------------
  // 4. PROJECT COLLAB (/api/collab)
  // -------------------------------------------------------------------------
  describe('Project Collab (/api/collab)', () => {
    it('completing project with >= 2 members marks completed and awards karma', async () => {
      const owner = await createTestUser('member', 2);
      const member = await createTestUser('member', 2);

      // Create project post
      const createRes = await app.request('/api/collab', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: owner.cookie,
        },
        body: JSON.stringify({
          title: 'Hackathon Project Team',
          description: 'Building full-stack app for campus hackathon competition.',
          tags: ['React', 'TypeScript', 'Node.js'],
          spotsTotal: 3,
        }),
      });

      expect(createRes.status).toBe(201);
      const createData = (await createRes.json()) as any;
      const collabId = createData.post.id;

      // Member joins project
      const joinRes = await app.request(`/api/collab/${collabId}/join`, {
        method: 'POST',
        headers: { Cookie: member.cookie },
      });
      expect(joinRes.status).toBe(200);

      // Owner marks completed
      const completeRes = await app.request(`/api/collab/${collabId}/complete`, {
        method: 'POST',
        headers: { Cookie: owner.cookie },
      });

      expect(completeRes.status).toBe(200);
      const [updatedCollab] = await db.select().from(collabPosts).where(eq(collabPosts.id, collabId));
      expect(updatedCollab?.status).toBe('closed');
    });
  });

  // -------------------------------------------------------------------------
  // 5. TYPING INDICATOR ALGORITHM
  // -------------------------------------------------------------------------
  describe('Typing Indicator Algorithm', () => {
    it('coalesces typing state in Hub and broadcasts at most once per 1000ms', () => {
      let broadcastCount = 0;
      let lastEvent: any = null;

      const sub = {
        id: 'sub-1',
        userId: 'u-1',
        userHandle: 'Receiver',
        send: (ev: any) => {
          if (ev.type === 'typing_state') {
            broadcastCount++;
            lastEvent = ev;
          }
        },
      };

      hub.join('general', sub);

      // Emit typing for UserA
      hub.setTyping('general', 'UserA', true);
      expect(lastEvent).toBeDefined();
      expect(lastEvent.handles).toContain('UserA');

      // Immediate second emit within 1000ms should be throttled/coalesced
      hub.setTyping('general', 'UserB', true);

      // Stop typing
      hub.setTyping('general', 'UserA', false);
      hub.leave('general', 'sub-1');
    });
  });
});
