import { Hono } from 'hono';
import {
  createConfessionSchema,
  createCommentSchema,
  toggleTargetReactionSchema,
  modRejectSchema,
  type AllowedEmoji,
  type ConfessionDto,
  type ConfessionDetailDto,
  type CommentDto,
  type ReactionSummary,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  confessions,
  comments,
  reactions,
  users,
  modActions,
  notifications,
} from '../db/schema/index.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';
import { rateLimiter } from '../lib/rate-limiter.js';
import { hub, moderateText } from '../lib/hub.js';
import { createEmptyReactions } from './rooms.js';
import { eq, and, desc, inArray, sql } from 'drizzle-orm';

export const confessionsRouter = new Hono<AppEnv>();

/**
 * Helper to enrich confessions with reaction summaries.
 * PRIVACY RULE: Never expose authorId or author_id in any response.
 */
async function enrichConfessions(
  rawConfessions: Array<typeof confessions.$inferSelect>,
  currentUserId?: string,
): Promise<ConfessionDto[]> {
  if (rawConfessions.length === 0) return [];

  const confessionIds = rawConfessions.map((c) => c.id);

  // Fetch all reactions for these confessions
  const allReactions = await db
    .select({
      targetId: reactions.targetId,
      emoji: reactions.emoji,
      userId: reactions.userId,
    })
    .from(reactions)
    .where(
      and(
        eq(reactions.targetType, 'confession'),
        inArray(reactions.targetId, confessionIds),
      ),
    );

  const reactionMap = new Map<string, ReactionSummary>();
  for (const cid of confessionIds) {
    reactionMap.set(cid, createEmptyReactions());
  }

  for (const r of allReactions) {
    const cid = r.targetId;
    const emoji = r.emoji as AllowedEmoji;
    const map = reactionMap.get(cid);
    if (map && map[emoji]) {
      map[emoji].count += 1;
      if (currentUserId && r.userId === currentUserId) {
        map[emoji].reacted = true;
      }
    }
  }

  return rawConfessions.map((c) => ({
    id: c.id,
    body: c.body,
    status: c.status,
    score: c.score,
    commentCount: c.commentCount,
    reactionCount: c.reactionCount,
    reactions: reactionMap.get(c.id) || createEmptyReactions(),
    isMine: Boolean(currentUserId && c.authorId === currentUserId),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }));
}

/**
 * POST /api/confessions
 * Submits a new confession into "pending" status.
 * Rate limit: 3 per hour per user.
 */
confessionsRouter.post('/', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  // Rate limiting: 3 per hour
  const limitCheck = await rateLimiter.check(`confession_rate:${user.id}`, 3, 3600);
  if (!limitCheck.allowed) {
    return c.json(
      {
        ok: false,
        error: `Submission limit reached (3 per hour). Try again in ${limitCheck.retryAfterSeconds} seconds.`,
        retryAfter: limitCheck.retryAfterSeconds,
      },
      429,
    );
  }

  const parsed = createConfessionSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' }, 400);
  }

  // Content moderation pre-check
  const modResult = await moderateText(parsed.data.body);
  if (!modResult.allowed) {
    return c.json(
      {
        ok: false,
        error: modResult.reason || 'Confession violates campus guidelines.',
      },
      400,
    );
  }

  const [created] = await db
    .insert(confessions)
    .values({
      authorId: user.id,
      body: parsed.data.body,
      status: 'pending',
      score: 0,
      commentCount: 0,
      reactionCount: 0,
    })
    .returning();

  return c.json(
    {
      ok: true,
      message: 'Confession submitted! It will appear on campus once quickly reviewed by moderators.',
      confession: {
        id: created!.id,
        status: created!.status,
        createdAt: created!.createdAt.toISOString(),
      },
    },
    201,
  );
});

/**
 * GET /api/confessions?sort=new|hot&cursor=&limit=20
 * Returns approved confessions only.
 * Hot score computed via Hacker News style gravity formula:
 * (reaction_count + 2*comment_count) / ((EXTRACT(EPOCH FROM (NOW() - created_at)) / 3600) + 2)^1.5
 */
confessionsRouter.get('/', async (c) => {
  const currentUser = c.get('user');
  const sort = c.req.query('sort') === 'hot' ? 'hot' : 'new';
  const limit = Math.min(Math.max(1, Number(c.req.query('limit')) || 20), 50);

  const hotFormula = sql<number>`
    ((${confessions.reactionCount} + 2 * ${confessions.commentCount}) /
    POWER((EXTRACT(EPOCH FROM (NOW() - ${confessions.createdAt})) / 3600.0 + 2.0), 1.5))
  `;

  let query = db
    .select({
      id: confessions.id,
      authorId: confessions.authorId,
      body: confessions.body,
      status: confessions.status,
      score: confessions.score,
      commentCount: confessions.commentCount,
      reactionCount: confessions.reactionCount,
      createdAt: confessions.createdAt,
      updatedAt: confessions.updatedAt,
      hotScore: hotFormula,
    })
    .from(confessions)
    .where(eq(confessions.status, 'approved'));

  if (sort === 'hot') {
    query = query.orderBy(desc(hotFormula), desc(confessions.createdAt)) as any;
  } else {
    query = query.orderBy(desc(confessions.createdAt)) as any;
  }

  const rawList = await query.limit(limit + 1);

  const hasMore = rawList.length > limit;
  const items = hasMore ? rawList.slice(0, limit) : rawList;

  const dtos = await enrichConfessions(items as any, currentUser?.id);
  const nextCursor = hasMore && items.length > 0 ? items[items.length - 1]?.id : null;

  return c.json(
    {
      ok: true,
      confessions: dtos,
      nextCursor,
      hasMore,
    },
    200,
  );
});

/**
 * GET /api/confessions/hot-single
 * Single top hot confession for Home page hero card.
 */
confessionsRouter.get('/hot-single', async (c) => {
  const currentUser = c.get('user');

  const hotFormula = sql<number>`
    ((${confessions.reactionCount} + 2 * ${confessions.commentCount}) /
    POWER((EXTRACT(EPOCH FROM (NOW() - ${confessions.createdAt})) / 3600.0 + 2.0), 1.5))
  `;

  const [topHot] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.status, 'approved'))
    .orderBy(desc(hotFormula), desc(confessions.createdAt))
    .limit(1);

  if (!topHot) {
    return c.json({ ok: true, confession: null });
  }

  const [dto] = await enrichConfessions([topHot], currentUser?.id);
  return c.json({ ok: true, confession: dto });
});

/**
 * GET /api/confessions/:id
 * Detail view with threaded comments (1-level reply nesting).
 */
confessionsRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const currentUser = c.get('user');

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, id))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  // Non-approved confessions only visible to author or mod/admin
  if (confession.status !== 'approved') {
    const isAuthor = currentUser && currentUser.id === confession.authorId;
    const isMod = currentUser && ['mod', 'admin'].includes(currentUser.role);
    if (!isAuthor && !isMod) {
      return c.json({ ok: false, error: 'Confession not found or pending review' }, 404);
    }
  }

  const [confessionDto] = await enrichConfessions([confession], currentUser?.id);

  // Fetch comments
  const rawComments = await db
    .select({
      id: comments.id,
      confessionId: comments.confessionId,
      parentId: comments.parentId,
      authorId: comments.authorId,
      body: comments.body,
      status: comments.status,
      createdAt: comments.createdAt,
      authorHandle: users.handle,
      authorAvatarConfig: users.avatarConfig,
    })
    .from(comments)
    .innerJoin(users, eq(comments.authorId, users.id))
    .where(and(eq(comments.confessionId, id), eq(comments.status, 'visible')))
    .orderBy(comments.createdAt);

  const commentIds = rawComments.map((c) => c.id);

  // Fetch reactions on comments
  const commentReactions = commentIds.length > 0
    ? await db
        .select({
          targetId: reactions.targetId,
          emoji: reactions.emoji,
          userId: reactions.userId,
        })
        .from(reactions)
        .where(
          and(
            eq(reactions.targetType, 'comment'),
            inArray(reactions.targetId, commentIds),
          ),
        )
    : [];

  const commentReactionMap = new Map<string, ReactionSummary>();
  for (const cid of commentIds) {
    commentReactionMap.set(cid, createEmptyReactions());
  }

  for (const r of commentReactions) {
    const cid = r.targetId;
    const emoji = r.emoji as AllowedEmoji;
    const map = commentReactionMap.get(cid);
    if (map && map[emoji]) {
      map[emoji].count += 1;
      if (currentUser && r.userId === currentUser.id) {
        map[emoji].reacted = true;
      }
    }
  }

  // Build stable per-post anonymous alias map
  const isMod = Boolean(currentUser && ['mod', 'admin'].includes(currentUser.role));
  const aliasMap = new Map<string, string>(); // userId -> "Anon 1"
  let anonCounter = 1;

  for (const cm of rawComments) {
    if (!aliasMap.has(cm.authorId)) {
      if (cm.authorId === confession.authorId) {
        aliasMap.set(cm.authorId, 'Author');
      } else {
        aliasMap.set(cm.authorId, `Anon ${anonCounter++}`);
      }
    }
  }

  // Build tree: top-level comments and 1-level nested replies
  const topLevel: CommentDto[] = [];
  const replyMap = new Map<string, CommentDto[]>();

  for (const cm of rawComments) {
    const isAuthorSelf = Boolean(currentUser && cm.authorId === currentUser.id && cm.authorId === confession.authorId);
    const displayedHandle = isMod
      ? `${aliasMap.get(cm.authorId)} (@${cm.authorHandle})`
      : isAuthorSelf
      ? 'Author'
      : aliasMap.get(cm.authorId) || 'Anonymous';

    const dto: CommentDto = {
      id: cm.id,
      confessionId: cm.confessionId,
      parentId: cm.parentId,
      authorHandle: displayedHandle,
      authorAvatarSeed: 0,
      body: cm.body,
      status: cm.status,
      reactions: commentReactionMap.get(cm.id) || createEmptyReactions(),
      mine: Boolean(currentUser && cm.authorId === currentUser.id),
      createdAt: cm.createdAt.toISOString(),
      replies: [],
    };

    if (!cm.parentId) {
      topLevel.push(dto);
    } else {
      if (!replyMap.has(cm.parentId)) {
        replyMap.set(cm.parentId, []);
      }
      replyMap.get(cm.parentId)!.push(dto);
    }
  }

  for (const tl of topLevel) {
    tl.replies = replyMap.get(tl.id) || [];
  }

  const detail: ConfessionDetailDto = {
    ...confessionDto!,
    comments: topLevel,
  };

  return c.json({ ok: true, confession: detail });
});

/**
 * DELETE /api/confessions/:id
 * Author retraction / deletion anytime.
 */
confessionsRouter.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const currentUser = c.get('user')!;

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, id))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  const isAuthor = currentUser.id === confession.authorId;
  const isMod = ['mod', 'admin'].includes(currentUser.role);
  if (!isAuthor && !isMod) {
    return c.json({ ok: false, error: 'Forbidden: You can only retract your own confession' }, 403);
  }

  await db.delete(confessions).where(eq(confessions.id, id));
  return c.json({ ok: true, message: 'Confession retracted successfully' });
});

/**
 * POST /api/confessions/:id/comments
 * Adds a comment (or 1-level reply) to an approved confession.
 */
confessionsRouter.post('/:id/comments', requireAuth, async (c) => {
  const confessionId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid comment' }, 400);
  }

  const [confession] = await db
    .select()
    .from(confessions)
    .where(and(eq(confessions.id, confessionId), eq(confessions.status, 'approved')))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found or not approved' }, 404);
  }

  const modCheck = await moderateText(parsed.data.body);
  if (!modCheck.allowed) {
    return c.json({ ok: false, error: modCheck.reason || 'Comment violates guidelines' }, 400);
  }

  const [created] = await db
    .insert(comments)
    .values({
      confessionId,
      authorId: user.id,
      parentId: parsed.data.parentId || null,
      body: parsed.data.body,
      status: 'visible',
    })
    .returning();

  // Increment confession comment count
  await db
    .update(confessions)
    .set({
      commentCount: sql`${confessions.commentCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(confessions.id, confessionId));

  const commentDto: CommentDto = {
    id: created!.id,
    confessionId: created!.confessionId,
    parentId: created!.parentId,
    authorHandle: user.handle,
    authorAvatarSeed: 0,
    body: created!.body,
    status: created!.status,
    reactions: createEmptyReactions(),
    mine: true,
    createdAt: created!.createdAt.toISOString(),
    replies: [],
  };

  return c.json({ ok: true, comment: commentDto }, 201);
});

// ---------------------------------------------------------------------------
// Unified Reactions Endpoint
// POST /api/reactions
// ---------------------------------------------------------------------------
export const reactionsRouter = new Hono<AppEnv>();

reactionsRouter.post('/', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = toggleTargetReactionSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid reaction payload' }, 400);
  }

  const { targetType, targetId, emoji } = parsed.data;

  // Check if existing reaction
  const existing = await db
    .select()
    .from(reactions)
    .where(
      and(
        eq(reactions.userId, user.id),
        eq(reactions.targetType, targetType),
        eq(reactions.targetId, targetId),
        eq(reactions.emoji, emoji),
      ),
    )
    .limit(1);

  let delta = 1;
  if (existing.length > 0 && existing[0]) {
    await db.delete(reactions).where(eq(reactions.id, existing[0].id));
    delta = -1;
  } else {
    await db.insert(reactions).values({
      userId: user.id,
      targetType,
      targetId,
      emoji,
    });
  }

  // If confession, update reaction_count and score column
  if (targetType === 'confession') {
    await db
      .update(confessions)
      .set({
        reactionCount: sql`GREATEST(0, ${confessions.reactionCount} + ${delta})`,
        score: sql`GREATEST(0, ${confessions.score} + ${delta})`,
        updatedAt: new Date(),
      })
      .where(eq(confessions.id, targetId));
  }

  // Build updated reaction summary for target
  const allTargetReactions = await db
    .select({
      emoji: reactions.emoji,
      userId: reactions.userId,
    })
    .from(reactions)
    .where(
      and(
        eq(reactions.targetType, targetType),
        eq(reactions.targetId, targetId),
      ),
    );

  const summary = createEmptyReactions();
  for (const r of allTargetReactions) {
    const e = r.emoji as AllowedEmoji;
    if (summary[e]) {
      summary[e].count += 1;
      if (r.userId === user.id) {
        summary[e].reacted = true;
      }
    }
  }

  return c.json({
    ok: true,
    targetType,
    targetId,
    reactions: summary,
  });
});

// ---------------------------------------------------------------------------
// Moderator Endpoints
// /api/mod/confessions
// ---------------------------------------------------------------------------
export const modRouter = new Hono<AppEnv>();

modRouter.use('*', requireAuth);
modRouter.use('*', requireRole(['mod', 'admin']));

/**
 * GET /api/mod/confessions/pending
 * Lists pending confessions for moderation review.
 */
modRouter.get('/confessions/pending', async (c) => {
  const pending = await db
    .select({
      id: confessions.id,
      body: confessions.body,
      status: confessions.status,
      createdAt: confessions.createdAt,
    })
    .from(confessions)
    .where(eq(confessions.status, 'pending'))
    .orderBy(confessions.createdAt);

  return c.json({
    ok: true,
    confessions: pending.map((p) => ({
      id: p.id,
      body: p.body,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
    })),
  });
});

/**
 * POST /api/mod/confessions/:id/approve
 * Approves a pending confession, writes mod action audit, creates author notification, and broadcasts.
 */
modRouter.post('/confessions/:id/approve', async (c) => {
  const modUser = c.get('user')!;
  const id = c.req.param('id');

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, id))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  const [updated] = await db
    .update(confessions)
    .set({
      status: 'approved',
      updatedAt: new Date(),
    })
    .where(eq(confessions.id, id))
    .returning();

  // 1. Audit log
  await db.insert(modActions).values({
    actorId: modUser.id,
    action: 'approve_confession',
    targetType: 'confession',
    targetId: id,
    note: 'Approved by moderator queue',
  });

  // 2. Create notification for the author without revealing identity to others
  await db.insert(notifications).values({
    userId: confession.authorId,
    type: 'confession_approved',
    payload: {
      confessionId: id,
      preview: confession.body.slice(0, 80),
      message: 'Your confession was approved and is now live on campus.',
    },
  });

  // 3. Broadcast to global stream
  const [enriched] = await enrichConfessions([updated!]);
  if (enriched) {
    hub.broadcastGlobal({
      type: 'message',
      message: {
        id: enriched.id,
        roomId: '00000000-0000-0000-0000-000000000000',
        roomSlug: 'confessions',
        authorHandle: 'Anonymous Student',
        authorAvatarSeed: 999,
        body: enriched.body,
        reactions: enriched.reactions,
        status: 'visible',
        mine: false,
        createdAt: enriched.createdAt,
      },
    });
  }

  return c.json({
    ok: true,
    message: 'Confession approved.',
    confession: enriched,
  });
});

/**
 * POST /api/mod/confessions/:id/reject
 * Rejects a confession with reason, audits action, and creates notification.
 */
modRouter.post('/confessions/:id/reject', async (c) => {
  const modUser = c.get('user')!;
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const parsed = modRejectSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Rejection reason is required' }, 400);
  }

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, id))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  await db
    .update(confessions)
    .set({
      status: 'rejected',
      updatedAt: new Date(),
    })
    .where(eq(confessions.id, id));

  // Audit log
  await db.insert(modActions).values({
    actorId: modUser.id,
    action: 'reject_confession',
    targetType: 'confession',
    targetId: id,
    note: parsed.data.reason,
  });

  // Author notification
  await db.insert(notifications).values({
    userId: confession.authorId,
    type: 'confession_rejected',
    payload: {
      confessionId: id,
      reason: parsed.data.reason,
      message: `Your confession could not be approved: ${parsed.data.reason}`,
    },
  });

  return c.json({ ok: true, message: 'Confession rejected.' });
});

/**
 * GET /api/me/confessions
 * Returns author's own submitted confessions (including pending/rejected for status transparency).
 */
export const userConfessionsRouter = new Hono<AppEnv>();

userConfessionsRouter.get('/my-confessions', requireAuth, async (c) => {
  const user = c.get('user')!;

  const mySubmissions = await db
    .select()
    .from(confessions)
    .where(eq(confessions.authorId, user.id))
    .orderBy(desc(confessions.createdAt));

  const dtos = await enrichConfessions(mySubmissions, user.id);

  return c.json({
    ok: true,
    confessions: dtos,
  });
});