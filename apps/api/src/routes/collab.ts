import { Hono } from 'hono';
import {
  createCollabPostSchema,
  type CollabPostDto,
  type CollabMemberDto,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  collabPosts,
  collabMembers,
  rooms,
  roomMembers,
  users,
} from '../db/schema/index.js';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { moderateText } from '../lib/hub.js';
import { awardKarmaEvent } from '../lib/karma-engine.js';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import crypto from 'crypto';

export const collabRouter = new Hono<AppEnv>();

/**
 * Helper to enrich raw collab posts with owner info, room slug, member lists, and user membership status.
 * PRIVACY RULE: Never expose authorId, email, or email_hash. Only public handle and avatarSeed.
 */
async function enrichCollabPosts(
  rawPosts: Array<typeof collabPosts.$inferSelect>,
  currentUserId?: string,
): Promise<CollabPostDto[]> {
  if (rawPosts.length === 0) return [];

  const postIds = rawPosts.map((p) => p.id);
  const authorIds = Array.from(new Set(rawPosts.map((p) => p.authorId)));
  const roomIds = rawPosts.map((p) => p.threadRoomId).filter(Boolean) as string[];

  // 1. Fetch Authors
  const authors = await db
    .select({
      id: users.id,
      handle: users.handle,
      avatarConfig: users.avatarConfig,
    })
    .from(users)
    .where(inArray(users.id, authorIds));

  const authorMap = new Map(authors.map((a) => [a.id, a]));

  // 2. Fetch Thread Rooms to get room slugs
  const threadRooms = roomIds.length > 0
    ? await db
        .select({
          id: rooms.id,
          slug: rooms.slug,
        })
        .from(rooms)
        .where(inArray(rooms.id, roomIds))
    : [];

  const roomSlugMap = new Map(threadRooms.map((r) => [r.id, r.slug]));

  // 3. Fetch Collab Members with User handles
  const members = await db
    .select({
      collabId: collabMembers.collabId,
      userId: collabMembers.userId,
      handle: users.handle,
      avatarConfig: users.avatarConfig,
      joinedAt: collabMembers.joinedAt,
    })
    .from(collabMembers)
    .innerJoin(users, eq(collabMembers.userId, users.id))
    .where(inArray(collabMembers.collabId, postIds));

  const membersMap = new Map<string, CollabMemberDto[]>();
  const userMembershipSet = new Set<string>(); // "collabId:userId"

  for (const m of members) {
    if (!membersMap.has(m.collabId)) {
      membersMap.set(m.collabId, []);
    }
    membersMap.get(m.collabId)!.push({
      handle: m.handle,
      avatarSeed: 0,
      joinedAt: m.joinedAt.toISOString(),
    });

    if (currentUserId && m.userId === currentUserId) {
      userMembershipSet.add(`${m.collabId}:${currentUserId}`);
    }
  }

  return rawPosts.map((p) => {
    const author = authorMap.get(p.authorId) || { handle: 'AnonymousStudent', avatarConfig: null };
    const slug = p.threadRoomId ? roomSlugMap.get(p.threadRoomId) || null : null;
    const isOwner = Boolean(currentUserId && p.authorId === currentUserId);
    const isMember = Boolean(currentUserId && (isOwner || userMembershipSet.has(`${p.id}:${currentUserId}`)));

    return {
      id: p.id,
      title: p.title,
      description: p.description,
      tags: p.tags,
      spotsTotal: p.spotsTotal,
      spotsTaken: p.spotsTaken,
      status: p.status,
      threadRoomId: p.threadRoomId,
      threadRoomSlug: slug,
      isOwner,
      isMember,
      ownerHandle: author.handle,
      ownerAvatarSeed: 0,
      members: membersMap.get(p.id) || [],
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  });
}

/**
 * POST /api/collab
 * Creates a project collaboration post and auto-creates a private collab_thread room.
 * Rate limit: Maximum 2 open posts per user.
 */
collabRouter.post('/', requireAuth, async (c) => {
  const user = c.get('user')!;

  // Account age >= 24h check
  const accountAgeHours = (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60);
  if (accountAgeHours < 24) {
    return c.json({ ok: false, error: 'Accounts must be at least 24 hours old to create collaboration projects' }, 403);
  }

  const body = await c.req.json().catch(() => ({}));

  const parsed = createCollabPostSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' }, 400);
  }

  const { title, description, tags, spotsTotal } = parsed.data;

  // Rate limit: Count existing 'open' posts authored by this user
  const [openCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(collabPosts)
    .where(and(eq(collabPosts.authorId, user.id), eq(collabPosts.status, 'open')));

  if (openCount && openCount.count >= 2) {
    return c.json(
      {
        ok: false,
        error: 'You already have 2 active open project posts. Please close an existing one before creating a new one.',
      },
      429,
    );
  }

  // Moderate content
  const modTitle = await moderateText(title);
  if (!modTitle.allowed) {
    return c.json({ ok: false, error: modTitle.reason || 'Title violates guidelines' }, 400);
  }

  const modDesc = await moderateText(description);
  if (!modDesc.allowed) {
    return c.json({ ok: false, error: modDesc.reason || 'Description violates guidelines' }, 400);
  }

  // Create Collab Post & Private Thread Room in a Database Transaction
  const createdPost = await db.transaction(async (tx) => {
    // 1. Create unique private thread room
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 30);
    const roomSlug = `collab-${baseSlug || 'project'}-${randomSuffix}`;

    const [room] = await tx
      .insert(rooms)
      .values({
        slug: roomSlug,
        name: `Collab: ${title.slice(0, 40)}`,
        description: `Private discussion channel for "${title}"`,
        type: 'collab_thread',
        isLocked: false,
        isArchived: false,
        createdBy: user.id,
      })
      .returning();

    // 2. Add creator to room_members
    await tx.insert(roomMembers).values({
      roomId: room!.id,
      userId: user.id,
    });

    // 3. Create collab post
    const [post] = await tx
      .insert(collabPosts)
      .values({
        authorId: user.id,
        title,
        description,
        tags,
        spotsTotal,
        spotsTaken: 1, // Author is the first member
        status: spotsTotal <= 1 ? 'full' : 'open',
        threadRoomId: room!.id,
      })
      .returning();

    // 4. Add creator to collab_members
    await tx.insert(collabMembers).values({
      collabId: post!.id,
      userId: user.id,
    });

    return post!;
  });

  const [dto] = await enrichCollabPosts([createdPost], user.id);

  return c.json(
    {
      ok: true,
      message: 'Collab post created successfully with private workspace.',
      post: dto,
    },
    201,
  );
});

/**
 * GET /api/collab?tag=&status=open&cursor=
 * Lists collab posts filtered by tag or status.
 */
collabRouter.get('/', async (c) => {
  const currentUser = c.get('user');
  const tag = c.req.query('tag');
  const statusParam = c.req.query('status') || 'open';
  const limit = Math.min(Math.max(1, Number(c.req.query('limit')) || 30), 50);

  let query = db.select().from(collabPosts);

  const conditions = [];

  if (statusParam && ['open', 'full', 'closed'].includes(statusParam)) {
    conditions.push(eq(collabPosts.status, statusParam as 'open' | 'full' | 'closed'));
  }

  if (tag) {
    conditions.push(sql`${tag} = ANY(${collabPosts.tags})`);
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as any;
  }

  query = query.orderBy(desc(collabPosts.createdAt)).limit(limit + 1) as any;

  const rawPosts = await query;
  const hasMore = rawPosts.length > limit;
  const items = hasMore ? rawPosts.slice(0, limit) : rawPosts;

  const dtos = await enrichCollabPosts(items, currentUser?.id);
  const nextCursor = hasMore && items.length > 0 ? items[items.length - 1]?.id : null;

  return c.json(
    {
      ok: true,
      posts: dtos,
      nextCursor,
      hasMore,
    },
    200,
  );
});

/**
 * GET /api/collab/:id
 * Detail view of a single collab post.
 */
collabRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const currentUser = c.get('user');

  const [post] = await db
    .select()
    .from(collabPosts)
    .where(eq(collabPosts.id, id))
    .limit(1);

  if (!post) {
    return c.json({ ok: false, error: 'Collab post not found' }, 404);
  }

  const [dto] = await enrichCollabPosts([post], currentUser?.id);
  return c.json({ ok: true, post: dto });
});

/**
 * POST /api/collab/:id/join
 * Joins an open collab post:
 * - Atomic transaction with row locking (`FOR UPDATE`) to prevent race conditions and overbooking.
 * - Increments spotsTaken, adds user to collab_members & room_members.
 * - If spotsTaken reaches spotsTotal, updates status to 'full'.
 */
collabRouter.post('/:id/join', requireAuth, async (c) => {
  const collabId = c.req.param('id');
  const user = c.get('user')!;

  const result = await db.transaction(async (tx) => {
    // 1. Lock collab post row FOR UPDATE
    const [post] = await tx
      .select()
      .from(collabPosts)
      .where(eq(collabPosts.id, collabId))
      .for('update')
      .limit(1);

    if (!post) {
      return { ok: false, status: 404, error: 'Collab post not found' };
    }

    if (post.status !== 'open') {
      return { ok: false, status: 400, error: 'This project is no longer accepting new members.' };
    }

    // Check if already a member
    const [existingMember] = await tx
      .select()
      .from(collabMembers)
      .where(and(eq(collabMembers.collabId, collabId), eq(collabMembers.userId, user.id)))
      .limit(1);

    if (existingMember) {
      return { ok: false, status: 400, error: 'You are already a member of this team.' };
    }

    if (post.spotsTaken >= post.spotsTotal) {
      // Auto-reconcile status if needed
      await tx
        .update(collabPosts)
        .set({ status: 'full', updatedAt: new Date() })
        .where(eq(collabPosts.id, collabId));

      return { ok: false, status: 400, error: 'All spots for this project have been filled.' };
    }

    const newSpotsTaken = post.spotsTaken + 1;
    const newStatus = newSpotsTaken >= post.spotsTotal ? 'full' : 'open';

    // 2. Insert into collab_members
    await tx.insert(collabMembers).values({
      collabId,
      userId: user.id,
    });

    // 3. Insert into room_members if threadRoomId exists
    if (post.threadRoomId) {
      await tx
        .insert(roomMembers)
        .values({
          roomId: post.threadRoomId,
          userId: user.id,
        })
        .onConflictDoNothing();
    }

    // 4. Update collab post spots & status
    const [updated] = await tx
      .update(collabPosts)
      .set({
        spotsTaken: newSpotsTaken,
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(collabPosts.id, collabId))
      .returning();

    return { ok: true, post: updated! };
  });

  if (!result.ok) {
    return c.json({ ok: false, error: result.error }, result.status as any);
  }

  const [dto] = await enrichCollabPosts([result.post!], user.id);

  return c.json({
    ok: true,
    message: 'Successfully joined project! Private workspace is now unlocked.',
    post: dto,
  });
});

/**
 * POST /api/collab/:id/leave
 * Leaves a collab team (cannot be the author/owner).
 */
collabRouter.post('/:id/leave', requireAuth, async (c) => {
  const collabId = c.req.param('id');
  const user = c.get('user')!;

  const result = await db.transaction(async (tx) => {
    const [post] = await tx
      .select()
      .from(collabPosts)
      .where(eq(collabPosts.id, collabId))
      .for('update')
      .limit(1);

    if (!post) {
      return { ok: false, status: 404, error: 'Collab post not found' };
    }

    if (post.authorId === user.id) {
      return {
        ok: false,
        status: 400,
        error: 'Project owners cannot leave. You can close or archive the project instead.',
      };
    }

    const [member] = await tx
      .select()
      .from(collabMembers)
      .where(and(eq(collabMembers.collabId, collabId), eq(collabMembers.userId, user.id)))
      .limit(1);

    if (!member) {
      return { ok: false, status: 400, error: 'You are not a member of this project.' };
    }

    // 1. Remove from collab_members
    await tx
      .delete(collabMembers)
      .where(and(eq(collabMembers.collabId, collabId), eq(collabMembers.userId, user.id)));

    // 2. Remove from room_members
    if (post.threadRoomId) {
      await tx
        .delete(roomMembers)
        .where(and(eq(roomMembers.roomId, post.threadRoomId), eq(roomMembers.userId, user.id)));
    }

    // 3. Decrement spots taken and reopen if previously full
    const newSpotsTaken = Math.max(1, post.spotsTaken - 1);
    const newStatus = post.status === 'closed' ? 'closed' : 'open';

    const [updated] = await tx
      .update(collabPosts)
      .set({
        spotsTaken: newSpotsTaken,
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(collabPosts.id, collabId))
      .returning();

    return { ok: true, post: updated! };
  });

  if (!result.ok) {
    return c.json({ ok: false, error: result.error }, result.status as any);
  }

  const [dto] = await enrichCollabPosts([result.post!], user.id);

  return c.json({
    ok: true,
    message: 'Left project team.',
    post: dto,
  });
});

/**
 * POST /api/collab/:id/close
 * Closes project (Owner or Moderator/Admin only).
 */
collabRouter.post('/:id/close', requireAuth, async (c) => {
  const collabId = c.req.param('id');
  const user = c.get('user')!;

  const [post] = await db
    .select()
    .from(collabPosts)
    .where(eq(collabPosts.id, collabId))
    .limit(1);

  if (!post) {
    return c.json({ ok: false, error: 'Collab post not found' }, 404);
  }

  const isOwner = post.authorId === user.id;
  const isMod = ['mod', 'admin'].includes(user.role);

  if (!isOwner && !isMod) {
    return c.json({ ok: false, error: 'Only the project owner or moderators can close this post.' }, 403);
  }

  const [updated] = await db
    .update(collabPosts)
    .set({
      status: 'closed',
      updatedAt: new Date(),
    })
    .where(eq(collabPosts.id, collabId))
    .returning();

  const [dto] = await enrichCollabPosts([updated!], user.id);

  return c.json({
    ok: true,
    message: 'Project is now closed.',
    post: dto,
  });
});

/**
 * POST /api/collab/:id/complete
 * Marks project completed and awards karma if >= 2 members.
 */
collabRouter.post('/:id/complete', requireAuth, async (c) => {
  const collabId = c.req.param('id');
  const user = c.get('user')!;

  const [post] = await db
    .select()
    .from(collabPosts)
    .where(eq(collabPosts.id, collabId))
    .limit(1);

  if (!post) {
    return c.json({ ok: false, error: 'Collab post not found' }, 404);
  }

  const isOwner = post.authorId === user.id;
  const isMod = ['mod', 'admin'].includes(user.role);
  if (!isOwner && !isMod) {
    return c.json({ ok: false, error: 'Only the project owner or moderators can mark this project completed.' }, 403);
  }

  const members = await db
    .select({ userId: collabMembers.userId })
    .from(collabMembers)
    .where(eq(collabMembers.collabId, collabId));

  const [updated] = await db
    .update(collabPosts)
    .set({
      status: 'closed',
      updatedAt: new Date(),
    })
    .where(eq(collabPosts.id, collabId))
    .returning();

  // Award completion karma to members if project had at least 2 members
  if (members.length >= 2) {
    for (const m of members) {
      await awardKarmaEvent({
        userId: m.userId,
        sourceType: 'collab_complete',
        sourceId: `collab_complete_${collabId}`,
        delta: 10,
        reason: `Completed collaboration project: ${post.title.slice(0, 30)}`,
      });
    }
  }

  const [dto] = await enrichCollabPosts([updated!], user.id);

  return c.json({
    ok: true,
    message: 'Project marked as completed.',
    post: dto,
  });
});

/**
 * GET /api/me/my-collabs
 * Returns user's created and joined collab projects.
 */
export const userCollabRouter = new Hono<AppEnv>();

userCollabRouter.get('/my-collabs', requireAuth, async (c) => {
  const user = c.get('user')!;

  const joinedCollabRows = await db
    .select({ collabId: collabMembers.collabId })
    .from(collabMembers)
    .where(eq(collabMembers.userId, user.id));

  const collabIds = joinedCollabRows.map((r) => r.collabId);

  if (collabIds.length === 0) {
    return c.json({ ok: true, posts: [] });
  }

  const posts = await db
    .select()
    .from(collabPosts)
    .where(inArray(collabPosts.id, collabIds))
    .orderBy(desc(collabPosts.updatedAt));

  const dtos = await enrichCollabPosts(posts, user.id);

  return c.json({ ok: true, posts: dtos });
});
