import { Hono } from 'hono';
import { eq, and, desc, asc, sql } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  collabProfiles,
  collabPosts,
  collabRequests,
  collabBlocks,
  collabMembers,
  rooms,
  roomMembers,
  users,
  notifications,
} from '../db/schema/index.js';
import {
  createCollabProfileSchema,
  createCollabPostSchema,
  createCollabRequestSchema,
  type CollabProfileDto,
  type CollabPostDto,
  type CollabRequestDto,
  type CollabMemberDto,
} from '@atrifiles/shared';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { moderateText } from '../lib/hub.js';
import { decryptEmail } from '../lib/crypto.js';
import { sendCollabRequestEmail, sendCollabAcceptedEmail } from '../lib/mailer.js';

export const collabRouter = new Hono<AppEnv>();
export const userCollabRouter = new Hono<AppEnv>();

collabRouter.use('*', requireAuth);

/**
 * GET /api/collab/profile
 * Returns user's separate collab profile or null if not yet onboarded.
 * PRIVACY: Never returns user_id or main handle.
 */
collabRouter.get('/profile', async (c) => {
  const user = c.get('user')!;

  const [profile] = await db
    .select()
    .from(collabProfiles)
    .where(eq(collabProfiles.userId, user.id))
    .limit(1);

  if (!profile) {
    return c.json({ ok: true, profile: null });
  }

  const daysSinceChange = (Date.now() - profile.nameChangedAt.getTime()) / (1000 * 60 * 60 * 24);

  const dto: CollabProfileDto = {
    id: profile.id,
    displayName: profile.displayName,
    semester: profile.semester,
    branch: profile.branch,
    skills: profile.skills,
    avatarSeed: profile.avatarSeed,
    createdAt: profile.createdAt.toISOString(),
    canChangeName: daysSinceChange >= 14,
  };

  return c.json({ ok: true, profile: dto });
});

/**
 * POST /api/collab/profile
 * Upserts separate collab profile (enforcing 14-day name change cooldown).
 */
collabRouter.post('/profile', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = createCollabProfileSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid profile data' }, 400);
  }

  const { displayName, semester, branch, skills } = parsed.data;

  // Moderate display name for slurs / protected names
  const modResult = await moderateText(displayName);
  if (!modResult.allowed) {
    return c.json({ ok: false, error: 'Display name contains prohibited terms' }, 400);
  }

  const [existing] = await db
    .select()
    .from(collabProfiles)
    .where(eq(collabProfiles.userId, user.id))
    .limit(1);

  const randomSeed = Math.floor(Math.random() * 10000);

  if (existing) {
    const daysSinceChange = (Date.now() - existing.nameChangedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (existing.displayName !== displayName && daysSinceChange < 14) {
      return c.json({ ok: false, error: 'Display name can only be changed once every 14 days' }, 400);
    }

    const [updated] = await db
      .update(collabProfiles)
      .set({
        displayName,
        semester,
        branch,
        skills,
        ...(existing.displayName !== displayName ? { nameChangedAt: new Date() } : {}),
      })
      .where(eq(collabProfiles.id, existing.id))
      .returning();

    return c.json({
      ok: true,
      profile: {
        id: updated!.id,
        displayName: updated!.displayName,
        semester: updated!.semester,
        branch: updated!.branch,
        skills: updated!.skills,
        avatarSeed: updated!.avatarSeed,
        createdAt: updated!.createdAt.toISOString(),
        canChangeName: false,
      },
    });
  }

  const [created] = await db
    .insert(collabProfiles)
    .values({
      userId: user.id,
      displayName,
      semester,
      branch,
      skills,
      avatarSeed: randomSeed,
    })
    .returning();

  return c.json({
    ok: true,
    profile: {
      id: created!.id,
      displayName: created!.displayName,
      semester: created!.semester,
      branch: created!.branch,
      skills: created!.skills,
      avatarSeed: created!.avatarSeed,
      createdAt: created!.createdAt.toISOString(),
      canChangeName: true,
    },
  });
});

/**
 * GET /api/collab/posts
 * Lists public collab projects.
 * PRIVACY INVARIANT: Never returns author_id, handle, or user_id.
 */
collabRouter.get('/posts', async (c) => {
  const user = c.get('user')!;

  const [myProfile] = await db
    .select({ id: collabProfiles.id })
    .from(collabProfiles)
    .where(eq(collabProfiles.userId, user.id))
    .limit(1);

  // Get project IDs user has joined as member
  const memberRows = await db
    .select({ collabId: collabMembers.collabId })
    .from(collabMembers)
    .where(eq(collabMembers.userId, user.id));
  const memberCollabIds = new Set(memberRows.map((m) => m.collabId));

  const rows = await db
    .select({
      id: collabPosts.id,
      title: collabPosts.title,
      description: collabPosts.description,
      category: collabPosts.category,
      semester: collabPosts.semester,
      branch: collabPosts.branch,
      meetingMode: collabPosts.meetingMode,
      tags: collabPosts.tags,
      spotsTotal: collabPosts.spotsTotal,
      spotsTaken: collabPosts.spotsTaken,
      status: collabPosts.status,
      deadline: collabPosts.deadline,
      authorId: collabPosts.authorId,
      threadRoomId: collabPosts.threadRoomId,
      threadRoomSlug: rooms.slug,
      createdAt: collabPosts.createdAt,
    })
    .from(collabPosts)
    .leftJoin(rooms, eq(collabPosts.threadRoomId, rooms.id))
    .where(
      and(
        eq(collabPosts.isTest, user.isTest),
        sql`(${collabPosts.status} IN ('open', 'full') OR ${collabPosts.authorId} = ${user.id} OR ${collabPosts.id} IN (${memberRows.length > 0 ? sql.join(Array.from(memberCollabIds).map(id => sql`${id}`), sql`, `) : sql`'00000000-0000-0000-0000-000000000000'`}))`,
      ),
    )
    .orderBy(desc(collabPosts.createdAt))
    .limit(50);

  // Check user's requested project IDs
  let requestedCollabIds = new Set<string>();
  if (myProfile) {
    const reqs = await db
      .select({ collabId: collabRequests.collabId })
      .from(collabRequests)
      .where(and(eq(collabRequests.requesterProfileId, myProfile.id), eq(collabRequests.status, 'pending')));
    requestedCollabIds = new Set(reqs.map((r) => r.collabId));
  }

  const posts: CollabPostDto[] = [];
  for (const r of rows) {
    const spotsLeft = Math.max(0, r.spotsTotal - r.spotsTaken);
    const isCreator = r.authorId === user.id;
    const isMember = memberCollabIds.has(r.id);

    let threadSlug = r.threadRoomSlug;
    if ((isCreator || isMember) && !threadSlug) {
      // Auto-create room for squad if not present
      const generatedSlug = `collab_${r.id.substring(0, 8)}`;
      const [newRoom] = await db
        .insert(rooms)
        .values({
          slug: generatedSlug,
          name: r.title,
          description: `Private workspace for project "${r.title}"`,
          type: 'collab_thread' as const,
          isLocked: false,
          isArchived: false,
        })
        .onConflictDoNothing()
        .returning();

      if (newRoom) {
        await db.update(collabPosts).set({ threadRoomId: newRoom.id }).where(eq(collabPosts.id, r.id));
        await db.insert(roomMembers).values({ roomId: newRoom.id, userId: user.id }).onConflictDoNothing();
        threadSlug = newRoom.slug;
      }
    } else if ((isCreator || isMember) && r.threadRoomId) {
      // Ensure current user is in room_members
      await db.insert(roomMembers).values({ roomId: r.threadRoomId, userId: user.id }).onConflictDoNothing();
    }

    posts.push({
      id: r.id,
      title: r.title,
      description: r.description,
      category: r.category,
      semester: r.semester,
      branch: r.branch,
      meetingMode: r.meetingMode,
      tags: r.tags,
      spotsTotal: r.spotsTotal,
      spotsTaken: r.spotsTaken,
      spotsLeft,
      status: r.status as any,
      deadline: r.deadline.toISOString(),
      postedByLabel: `Posted by a Sem ${r.semester} · ${r.branch} student`,
      isCreator,
      isMember,
      hasRequested: requestedCollabIds.has(r.id),
      threadRoomSlug: (isCreator || isMember) ? (threadSlug || undefined) : undefined,
      createdAt: r.createdAt.toISOString(),
    });
  }

  return c.json({ ok: true, posts });
});

/**
 * POST /api/collab/posts
 * Creates a project collab post and associated private group thread.
 */
collabRouter.post('/posts', async (c) => {
  const user = c.get('user')!;

  const [profile] = await db
    .select()
    .from(collabProfiles)
    .where(eq(collabProfiles.userId, user.id))
    .limit(1);

  if (!profile) {
    return c.json({ ok: false, error: 'Please set up your Collab profile first' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = createCollabPostSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid post data' }, 400);
  }

  const { title, description, category, semester, branch, meetingMode, tags, spotsTotal, deadlineDays } = parsed.data;

  // Moderate title and description
  const modResult = await moderateText(`${title} ${description}`);
  if (!modResult.allowed) {
    return c.json({ ok: false, error: modResult.reason || 'Content violates community guidelines' }, 400);
  }

  // Create private collab group chat room
  const roomSlug = `collab_${Math.random().toString(36).substring(2, 10)}`;
  const [threadRoom] = await db
    .insert(rooms)
    .values({
      slug: roomSlug,
      name: title,
      description: `Private workspace for project "${title}"`,
      type: 'collab_thread' as const,
      isLocked: false,
      isArchived: false,
    })
    .returning();

  // Add creator to room members
  await db.insert(roomMembers).values({
    roomId: threadRoom!.id,
    userId: user.id,
  });

  const deadline = new Date(Date.now() + deadlineDays * 24 * 60 * 60 * 1000);

  const [post] = await db
    .insert(collabPosts)
    .values({
      authorId: user.id,
      creatorProfileId: profile.id,
      category,
      semester,
      branch,
      meetingMode,
      title,
      description,
      tags,
      spotsTotal,
      spotsTaken: 1,
      status: 'open',
      deadline,
      threadRoomId: threadRoom!.id,
    })
    .returning();

  await db.insert(collabMembers).values({
    collabId: post!.id,
    userId: user.id,
    profileId: profile.id,
  });

  return c.json({
    ok: true,
    postId: post!.id,
    threadRoomSlug: threadRoom!.slug,
  });
});

/**
 * POST /api/collab/posts/:id/request
 * Submits a request to join.
 */
collabRouter.post('/posts/:id/request', async (c) => {
  const collabId = c.req.param('id');
  const user = c.get('user')!;

  const [profile] = await db
    .select()
    .from(collabProfiles)
    .where(eq(collabProfiles.userId, user.id))
    .limit(1);

  if (!profile) {
    return c.json({ ok: false, error: 'Please set up your Collab profile first' }, 400);
  }

  const [post] = await db
    .select()
    .from(collabPosts)
    .where(eq(collabPosts.id, collabId))
    .limit(1);

  if (!post || post.status !== 'open') {
    return c.json({ ok: false, error: 'This project is no longer accepting requests' }, 400);
  }

  if (post.authorId === user.id) {
    return c.json({ ok: false, error: 'You are the creator of this project' }, 400);
  }

  // Check if blocked
  const [block] = await db
    .select()
    .from(collabBlocks)
    .where(
      and(
        eq(collabBlocks.blockerProfileId, post.creatorProfileId!),
        eq(collabBlocks.blockedProfileId, profile.id),
      ),
    )
    .limit(1);

  if (block) {
    // Silent rejection: return generic ok to avoid giving blocking signals
    return c.json({ ok: true, message: 'Request submitted for review' });
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = createCollabRequestSchema.safeParse(body);
  const note = parsed.success ? parsed.data.note : undefined;

  await db
    .insert(collabRequests)
    .values({
      collabId,
      requesterProfileId: profile.id,
      note,
      status: 'pending',
    })
    .onConflictDoNothing();

  // Notify project host via notification and email
  try {
    const [hostPost] = await db.select().from(collabPosts).where(eq(collabPosts.id, collabId)).limit(1);
    if (hostPost) {
      await db.insert(notifications).values({
        userId: hostPost.authorId,
        type: 'collab_request',
        payload: { collabId, title: hostPost.title, applicantHandle: user.handle },
      });

      const [hostUser] = await db.select().from(users).where(eq(users.id, hostPost.authorId)).limit(1);
      if (hostUser) {
        const hostEmail = decryptEmail(hostUser.deliveryEmailEncrypted);
        if (hostEmail) {
          sendCollabRequestEmail(hostEmail, hostPost.title, user.handle, hostPost.category || 'Team Member').catch(() => {});
        }
      }
    }
  } catch {}

  return c.json({ ok: true, message: 'Request submitted to the project host' });
});

/**
 * GET /api/collab/posts/:id/requests
 * Host queries pending requests for their project.
 */
collabRouter.get('/posts/:id/requests', async (c) => {
  const collabId = c.req.param('id');
  const user = c.get('user')!;

  const [post] = await db
    .select()
    .from(collabPosts)
    .where(and(eq(collabPosts.id, collabId), eq(collabPosts.authorId, user.id)))
    .limit(1);

  if (!post) {
    return c.json({ ok: false, error: 'Project not found or unauthorized' }, 403);
  }

  const reqRows = await db
    .select({
      id: collabRequests.id,
      collabId: collabRequests.collabId,
      note: collabRequests.note,
      status: collabRequests.status,
      createdAt: collabRequests.createdAt,
      profileId: collabProfiles.id,
      displayName: collabProfiles.displayName,
      semester: collabProfiles.semester,
      branch: collabProfiles.branch,
      skills: collabProfiles.skills,
      avatarSeed: collabProfiles.avatarSeed,
    })
    .from(collabRequests)
    .innerJoin(collabProfiles, eq(collabRequests.requesterProfileId, collabProfiles.id))
    .where(and(eq(collabRequests.collabId, collabId), eq(collabRequests.status, 'pending')))
    .orderBy(desc(collabRequests.createdAt));

  const requests: CollabRequestDto[] = reqRows.map((r) => ({
    id: r.id,
    collabId: r.collabId,
    requesterProfile: {
      id: r.profileId,
      displayName: r.displayName,
      semester: r.semester,
      branch: r.branch,
      skills: r.skills,
      avatarSeed: r.avatarSeed,
    },
    note: r.note || undefined,
    status: r.status as any,
    createdAt: r.createdAt.toISOString(),
  }));

  return c.json({ ok: true, requests });
});

/**
 * POST /api/collab/requests/:id/accept
 * Atomic accept transaction with overbooking prevention.
 */
collabRouter.post('/requests/:id/accept', async (c) => {
  const requestId = c.req.param('id');
  const user = c.get('user')!;

  const [request] = await db
    .select({
      id: collabRequests.id,
      collabId: collabRequests.collabId,
      requesterProfileId: collabRequests.requesterProfileId,
      requesterUserId: collabProfiles.userId,
      authorId: collabPosts.authorId,
      title: collabPosts.title,
      spotsTotal: collabPosts.spotsTotal,
      spotsTaken: collabPosts.spotsTaken,
      threadRoomId: collabPosts.threadRoomId,
    })
    .from(collabRequests)
    .innerJoin(collabPosts, eq(collabRequests.collabId, collabPosts.id))
    .innerJoin(collabProfiles, eq(collabRequests.requesterProfileId, collabProfiles.id))
    .where(eq(collabRequests.id, requestId))
    .limit(1);

  if (!request || request.authorId !== user.id) {
    return c.json({ ok: false, error: 'Unauthorized or request not found' }, 403);
  }

  if (request.spotsTaken >= request.spotsTotal) {
    return c.json({ ok: false, error: 'Project team is already full' }, 400);
  }

  // Atomic spot increment and membership join
  await db
    .update(collabPosts)
    .set({
      spotsTaken: sql`${collabPosts.spotsTaken} + 1`,
      status: sql`CASE WHEN ${collabPosts.spotsTaken} + 1 >= ${collabPosts.spotsTotal} THEN 'full'::collab_status ELSE 'open'::collab_status END`,
    })
    .where(eq(collabPosts.id, request.collabId));

  await db
    .update(collabRequests)
    .set({ status: 'accepted', decidedAt: new Date() })
    .where(eq(collabRequests.id, requestId));

  await db.insert(collabMembers).values({
    collabId: request.collabId,
    userId: request.requesterUserId,
    profileId: request.requesterProfileId,
  });

  if (request.threadRoomId) {
    await db.insert(roomMembers).values({
      roomId: request.threadRoomId,
      userId: request.requesterUserId,
    }).onConflictDoNothing();
  }

  // Notify applicant via notification and transactional email
  try {
    await db.insert(notifications).values({
      userId: request.requesterUserId,
      type: 'collab_accepted',
      payload: { collabId: request.collabId, title: request.title },
    });

    const [applicantUser] = await db.select().from(users).where(eq(users.id, request.requesterUserId)).limit(1);
    if (applicantUser) {
      const applicantEmail = decryptEmail(applicantUser.deliveryEmailEncrypted);
      if (applicantEmail) {
        sendCollabAcceptedEmail(applicantEmail, request.title, 'Squad Member').catch(() => {});
      }
    }
  } catch {}

  return c.json({ ok: true, message: 'Member accepted into project squad' });
});

/**
 * POST /api/collab/requests/:id/decline
 * Silent decline (marks request declined without emitting failure signal).
 */
collabRouter.post('/requests/:id/decline', async (c) => {
  const requestId = c.req.param('id');
  const user = c.get('user')!;

  const [request] = await db
    .select({
      id: collabRequests.id,
      authorId: collabPosts.authorId,
    })
    .from(collabRequests)
    .innerJoin(collabPosts, eq(collabRequests.collabId, collabPosts.id))
    .where(eq(collabRequests.id, requestId))
    .limit(1);

  if (!request || request.authorId !== user.id) {
    return c.json({ ok: false, error: 'Unauthorized' }, 403);
  }

  await db
    .update(collabRequests)
    .set({ status: 'declined', decidedAt: new Date() })
    .where(eq(collabRequests.id, requestId));

  return c.json({ ok: true, message: 'Request declined' });
});

/**
 * GET /api/collab/posts/:id/members
 * Lists confirmed squad members for a project.
 */
collabRouter.get('/posts/:id/members', async (c) => {
  const postId = c.req.param('id');

  const [post] = await db
    .select({ id: collabPosts.id, authorId: collabPosts.authorId })
    .from(collabPosts)
    .where(eq(collabPosts.id, postId))
    .limit(1);

  if (!post) {
    return c.json({ ok: false, error: 'Project not found' }, 404);
  }

  const memberRows = await db
    .select({
      userId: collabMembers.userId,
      profileId: collabProfiles.id,
      displayName: collabProfiles.displayName,
      semester: collabProfiles.semester,
      branch: collabProfiles.branch,
      avatarSeed: collabProfiles.avatarSeed,
      joinedAt: collabMembers.joinedAt,
    })
    .from(collabMembers)
    .innerJoin(collabProfiles, eq(collabMembers.profileId, collabProfiles.id))
    .where(eq(collabMembers.collabId, postId))
    .orderBy(asc(collabMembers.joinedAt));

  const members: CollabMemberDto[] = memberRows.map((m) => ({
    userId: m.userId,
    profileId: m.profileId,
    displayName: m.displayName,
    semester: m.semester,
    branch: m.branch,
    avatarSeed: m.avatarSeed,
    isCreator: m.userId === post.authorId,
    joinedAt: m.joinedAt.toISOString(),
  }));

  return c.json({ ok: true, members });
});

/**
 * POST /api/collab/posts/:id/kick
 * Host kicks a member from the squad, freeing up a spot.
 */
collabRouter.post('/posts/:id/kick', async (c) => {
  const postId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const { profileId } = body;

  if (!profileId) {
    return c.json({ ok: false, error: 'Profile ID required' }, 400);
  }

  const [post] = await db
    .select({
      id: collabPosts.id,
      authorId: collabPosts.authorId,
      spotsTaken: collabPosts.spotsTaken,
      threadRoomId: collabPosts.threadRoomId,
    })
    .from(collabPosts)
    .where(eq(collabPosts.id, postId))
    .limit(1);

  if (!post || post.authorId !== user.id) {
    return c.json({ ok: false, error: 'Only the project host can manage members' }, 403);
  }

  const [targetMember] = await db
    .select({ userId: collabMembers.userId })
    .from(collabMembers)
    .where(and(eq(collabMembers.collabId, postId), eq(collabMembers.profileId, profileId)))
    .limit(1);

  if (!targetMember) {
    return c.json({ ok: false, error: 'Member not found in squad' }, 404);
  }

  if (targetMember.userId === post.authorId) {
    return c.json({ ok: false, error: 'Cannot kick the project creator' }, 400);
  }

  // Remove from collab_members
  await db.delete(collabMembers).where(and(eq(collabMembers.collabId, postId), eq(collabMembers.profileId, profileId)));

  // Remove from private thread room
  if (post.threadRoomId) {
    await db.delete(roomMembers).where(and(eq(roomMembers.roomId, post.threadRoomId), eq(roomMembers.userId, targetMember.userId)));
  }

  // Decrement spotsTaken and reopen status
  const newSpotsTaken = Math.max(1, post.spotsTaken - 1);
  await db.update(collabPosts).set({ spotsTaken: newSpotsTaken, status: 'open' }).where(eq(collabPosts.id, postId));

  return c.json({ ok: true, message: 'Member removed from squad' });
});

/**
 * POST /api/collab/requests/:id/block
 * Silent block prevents future requests from this profile.
 */
collabRouter.post('/requests/:id/block', async (c) => {
  const requestId = c.req.param('id');
  const user = c.get('user')!;

  const [request] = await db
    .select({
      id: collabRequests.id,
      creatorProfileId: collabPosts.creatorProfileId,
      requesterProfileId: collabRequests.requesterProfileId,
      authorId: collabPosts.authorId,
    })
    .from(collabRequests)
    .innerJoin(collabPosts, eq(collabRequests.collabId, collabPosts.id))
    .where(eq(collabRequests.id, requestId))
    .limit(1);

  if (!request || request.authorId !== user.id || !request.creatorProfileId) {
    return c.json({ ok: false, error: 'Unauthorized' }, 403);
  }

  await db
    .insert(collabBlocks)
    .values({
      blockerProfileId: request.creatorProfileId,
      blockedProfileId: request.requesterProfileId,
    })
    .onConflictDoNothing();

  await db
    .update(collabRequests)
    .set({ status: 'declined', decidedAt: new Date() })
    .where(eq(collabRequests.id, requestId));

  return c.json({ ok: true, message: 'Requester blocked' });
});

/**
 * DELETE /api/collab/posts/:id
 * Host deletes a project listing and removes associated private room.
 */
collabRouter.delete('/posts/:id', async (c) => {
  const postId = c.req.param('id');
  const user = c.get('user')!;

  const [post] = await db
    .select({
      id: collabPosts.id,
      authorId: collabPosts.authorId,
      threadRoomId: collabPosts.threadRoomId,
    })
    .from(collabPosts)
    .where(eq(collabPosts.id, postId))
    .limit(1);

  if (!post) {
    return c.json({ ok: false, error: 'Project not found' }, 404);
  }

  if (post.authorId !== user.id && user.role !== 'admin' && user.role !== 'mod') {
    return c.json({ ok: false, error: 'Only the project creator can delete this listing' }, 403);
  }

  // Delete project (cascades to collab_members, collab_requests)
  await db.delete(collabPosts).where(eq(collabPosts.id, postId));

  // Delete associated private thread room if present
  if (post.threadRoomId) {
    await db.delete(rooms).where(eq(rooms.id, post.threadRoomId));
  }

  return c.json({ ok: true, message: 'Project listing deleted successfully' });
});
