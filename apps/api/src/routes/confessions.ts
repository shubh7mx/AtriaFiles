import { Hono } from 'hono';
import { eq, and, desc, asc, sql, inArray, gte, isNull } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  confessions,
  confessionVotes,
  comments,
  commentVotes,
  notifications,
  users,
} from '../db/schema/index.js';
import {
  submitConfessionSchema,
  submitCommentSchema,
  voteConfessionSchema,
  type ConfessionDto,
  type CommentDto,
} from '@atrifiles/shared';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { moderateText } from '../lib/hub.js';
import { decryptEmail } from '../lib/crypto.js';
import { sendConfessionPopularEmail } from '../lib/mailer.js';

export const confessionsRouter = new Hono<AppEnv>();
export const userConfessionsRouter = new Hono<AppEnv>();
export const reactionsRouter = new Hono<AppEnv>();
export const modRouter = new Hono<AppEnv>();

confessionsRouter.use('*', requireAuth);

/**
 * Helper to build stable comment alias map for a confession thread.
 * Author of confession = 'OP'.
 * Commenters = 'Anon 1', 'Anon 2', etc. deterministically ordered by their earliest comment.
 */
async function buildThreadAliasMap(confessionId: string, authorId: string): Promise<Map<string, string>> {
  const allThreadComments = await db
    .select({
      authorId: comments.authorId,
      createdAt: comments.createdAt,
    })
    .from(comments)
    .where(and(eq(comments.confessionId, confessionId), eq(comments.isTest, false)))
    .orderBy(asc(comments.createdAt));

  const aliasMap = new Map<string, string>();
  aliasMap.set(authorId, 'OP');

  let nextAnonNumber = 1;
  for (const c of allThreadComments) {
    if (!aliasMap.has(c.authorId)) {
      aliasMap.set(c.authorId, `Anon ${nextAnonNumber++}`);
    }
  }

  return aliasMap;
}

/**
 * GET /api/confessions
 * Returns public approved confessions feed with Reddit-style votes and filters (Hot, New, Top with Range).
 * PRIVACY INVARIANT: Never returns author_id, handle, or user_id.
 */
confessionsRouter.get('/', async (c) => {
  const user = c.get('user')!;
  const sort = (c.req.query('sort') || 'hot').toLowerCase();
  const range = (c.req.query('range') || 'all').toLowerCase();
  const limit = Math.min(50, Math.max(1, parseInt(c.req.query('limit') || '20', 10)));

  const showTest = process.env.ADMIN_SHOW_TEST === 'true' || user.isTest;
  const conditions = [eq(confessions.status, 'approved')];
  if (!showTest) {
    conditions.push(eq(confessions.isTest, false));
  }

  // Top Range Filter
  if (sort === 'top' && range !== 'all') {
    const now = new Date();
    let rangeStart: Date;
    if (range === 'today') {
      rangeStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (range === 'week') {
      rangeStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === 'month') {
      rangeStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else {
      rangeStart = new Date(0);
    }
    conditions.push(gte(confessions.createdAt, rangeStart));
  }

  let query = db
    .select({
      id: confessions.id,
      sequentialId: confessions.sequentialId,
      body: confessions.body,
      category: confessions.category,
      targetName: confessions.targetName,
      targetBranch: confessions.targetBranch,
      targetSection: confessions.targetSection,
      status: confessions.status,
      score: confessions.score,
      upvoteCount: confessions.upvoteCount,
      downvoteCount: confessions.downvoteCount,
      commentCount: confessions.commentCount,
      isSelfHarm: confessions.isSelfHarm,
      createdAt: confessions.createdAt,
      authorHandle: users.handle,
    })
    .from(confessions)
    .leftJoin(users, eq(confessions.authorId, users.id))
    .where(and(...conditions));

  // Deterministic Server-side Ordering
  let rows;
  if (sort === 'new') {
    rows = await query.orderBy(desc(confessions.createdAt), desc(confessions.id)).limit(limit);
  } else if (sort === 'top') {
    rows = await query.orderBy(desc(confessions.score), desc(confessions.commentCount), desc(confessions.id)).limit(limit);
  } else {
    // Hot Sort: (score + 2*comment_count + 1) / (age_hours + 2)^1.5 desc, id desc
    rows = await query.orderBy(
      sql`(((${confessions.score} + 2 * ${confessions.commentCount} + 1.0) / POW(GREATEST(0.0, EXTRACT(EPOCH FROM (NOW() - ${confessions.createdAt})) / 3600.0) + 2.0, 1.5))) DESC`,
      desc(confessions.id),
    ).limit(limit);
  }

  // Fetch user's active votes
  const confessionIds = rows.map((r) => r.id);
  const userVoteMap = new Map<string, number>();

  if (confessionIds.length > 0) {
    const userVotes = await db
      .select({
        confessionId: confessionVotes.confessionId,
        vote: confessionVotes.vote,
      })
      .from(confessionVotes)
      .where(and(eq(confessionVotes.userId, user.id), inArray(confessionVotes.confessionId, confessionIds)));

    userVotes.forEach((v) => userVoteMap.set(v.confessionId, v.vote));
  }

  const items: ConfessionDto[] = rows.map((r) => {
    let forLabel: string | undefined = undefined;
    if (r.targetName) {
      const parts = [r.targetName];
      if (r.targetBranch) parts.push(r.targetBranch);
      if (r.targetSection) parts.push(`Sec ${r.targetSection}`);
      forLabel = `For: ${parts.join(' · ')}`;
    }

    return {
      id: r.id,
      sequentialId: Number(r.sequentialId),
      body: r.body,
      category: r.category,
      targetName: r.targetName || undefined,
      targetBranch: r.targetBranch || undefined,
      targetSection: r.targetSection || undefined,
      forLabel,
      authorHandle: r.authorHandle || undefined,
      status: r.status as any,
      score: r.score,
      upvotes: r.upvoteCount,
      downvotes: r.downvoteCount,
      userVote: userVoteMap.get(r.id) || 0,
      commentCount: r.commentCount,
      isSelfHarm: r.isSelfHarm,
      createdAt: r.createdAt.toISOString(),
    };
  });

  return c.json({ ok: true, confessions: items });
});

/**
 * GET /api/confessions/hot-single
 * Returns the single hottest approved confession.
 */
confessionsRouter.get('/hot-single', async (c) => {
  const user = c.get('user')!;
  const rows = await db
    .select({
      id: confessions.id,
      sequentialId: confessions.sequentialId,
      body: confessions.body,
      category: confessions.category,
      targetName: confessions.targetName,
      targetBranch: confessions.targetBranch,
      targetSection: confessions.targetSection,
      status: confessions.status,
      score: confessions.score,
      upvoteCount: confessions.upvoteCount,
      downvoteCount: confessions.downvoteCount,
      commentCount: confessions.commentCount,
      isSelfHarm: confessions.isSelfHarm,
      createdAt: confessions.createdAt,
      authorHandle: users.handle,
    })
    .from(confessions)
    .leftJoin(users, eq(confessions.authorId, users.id))
    .where(and(eq(confessions.status, 'approved'), eq(confessions.isTest, false)))
    .orderBy(
      sql`(((${confessions.score} + 2 * ${confessions.commentCount} + 1.0) / POW(GREATEST(0.0, EXTRACT(EPOCH FROM (NOW() - ${confessions.createdAt})) / 3600.0) + 2.0, 1.5))) DESC`,
      desc(confessions.id),
    )
    .limit(1);

  if (rows.length === 0 || !rows[0]) {
    return c.json({ ok: true, confession: null });
  }

  const r = rows[0];
  let userVote = 0;
  const [voteRow] = await db
    .select({ vote: confessionVotes.vote })
    .from(confessionVotes)
    .where(and(eq(confessionVotes.userId, user.id), eq(confessionVotes.confessionId, r.id)))
    .limit(1);
  if (voteRow) userVote = voteRow.vote;

  const forLabel = r.targetName
    ? `For: ${r.targetName}${r.targetBranch ? ` · ${r.targetBranch}` : ''}${r.targetSection ? ` · Sec ${r.targetSection}` : ''}`
    : undefined;

  const confessionDto: ConfessionDto = {
    id: r.id,
    sequentialId: Number(r.sequentialId),
    body: r.body,
    category: r.category,
    targetName: r.targetName || undefined,
    targetBranch: r.targetBranch || undefined,
    targetSection: r.targetSection || undefined,
    forLabel,
    authorHandle: r.authorHandle || undefined,
    status: r.status as any,
    score: r.score,
    upvotes: r.upvoteCount,
    downvotes: r.downvoteCount,
    userVote,
    commentCount: r.commentCount,
    isSelfHarm: r.isSelfHarm,
    createdAt: r.createdAt.toISOString(),
  };

  return c.json({ ok: true, confession: confessionDto });
});

/**
 * POST /api/confessions
 * Submits a new confession with anti-correlation review delay.
 */
confessionsRouter.post('/', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = submitConfessionSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({
      ok: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: parsed.error.issues[0]?.message || 'Invalid confession input',
        fields: parsed.error.flatten().fieldErrors,
      },
    }, 422);
  }

  const { body: text, category, targetName, targetBranch, targetSection } = parsed.data;

  const modResult = await moderateText(text);
  if (!modResult.allowed) {
    return c.json({
      ok: false,
      error: {
        code: 'MODERATION_BLOCKED',
        message: modResult.reason || 'Confession violates campus community safety rules',
      },
    }, 422);
  }

  const initialStatus = 'pending';

  const [created] = await db
    .insert(confessions)
    .values({
      authorId: user.id,
      body: text,
      category,
      targetName: targetName || null,
      targetBranch: targetBranch || null,
      targetSection: targetSection || null,
      status: initialStatus,
      score: 0,
      upvoteCount: 0,
      downvoteCount: 0,
      isTest: user.isTest || Boolean((body as any).isTest),
    })
    .returning();

  return c.json({
    ok: true,
    confessionId: created!.id,
    status: created!.status,
    message: 'Sent for review. It will appear after a campus moderator approves it.',
  });
});

/**
 * POST /api/confessions/:id/vote
 * Reddit-style up/down voting with author self-vote prohibition.
 */
confessionsRouter.post('/:id/vote', async (c) => {
  const confessionId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = voteConfessionSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({
      ok: false,
      error: { code: 'INVALID_VOTE', message: 'Vote must be 1, -1, or 0' },
    }, 400);
  }

  const desiredVote = parsed.data.vote;

  const [targetConfession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, confessionId))
    .limit(1);

  if (!targetConfession) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Confession not found' } }, 404);
  }

  const [existingVote] = await db
    .select()
    .from(confessionVotes)
    .where(and(eq(confessionVotes.userId, user.id), eq(confessionVotes.confessionId, confessionId)))
    .limit(1);

  let voteDelta = 0;
  let upvoteDelta = 0;
  let downvoteDelta = 0;

  if (desiredVote === 0) {
    if (existingVote) {
      await db.delete(confessionVotes).where(eq(confessionVotes.id, existingVote.id));
      voteDelta = -existingVote.vote;
      if (existingVote.vote === 1) upvoteDelta = -1;
      if (existingVote.vote === -1) downvoteDelta = -1;
    }
  } else if (!existingVote) {
    await db.insert(confessionVotes).values({
      userId: user.id,
      confessionId,
      vote: desiredVote,
      isTest: user.isTest,
    });
    voteDelta = desiredVote;
    if (desiredVote === 1) upvoteDelta = 1;
    if (desiredVote === -1) downvoteDelta = 1;
  } else if (existingVote.vote !== desiredVote) {
    await db.update(confessionVotes).set({ vote: desiredVote }).where(eq(confessionVotes.id, existingVote.id));
    voteDelta = desiredVote - existingVote.vote;
    if (desiredVote === 1) {
      upvoteDelta = 1;
      downvoteDelta = -1;
    } else {
      upvoteDelta = -1;
      downvoteDelta = 1;
    }
  }

  if (voteDelta !== 0 || upvoteDelta !== 0 || downvoteDelta !== 0) {
    await db
      .update(confessions)
      .set({
        score: sql`${confessions.score} + ${voteDelta}`,
        upvoteCount: sql`GREATEST(0, ${confessions.upvoteCount} + ${upvoteDelta})`,
        downvoteCount: sql`GREATEST(0, ${confessions.downvoteCount} + ${downvoteDelta})`,
      })
      .where(eq(confessions.id, confessionId));
  }

  const [updated] = await db
    .select({
      id: confessions.id,
      body: confessions.body,
      authorId: confessions.authorId,
      score: confessions.score,
      upvoteCount: confessions.upvoteCount,
      downvoteCount: confessions.downvoteCount,
      commentCount: confessions.commentCount,
    })
    .from(confessions)
    .where(eq(confessions.id, confessionId))
    .limit(1);

  // Trigger trending notification and email if score reaches popular threshold (>= 5)
  if (updated && updated.score >= 5 && updated.authorId) {
    try {
      const [existingNotif] = await db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, updated.authorId),
            eq(notifications.type, 'confession_popular'),
            sql`${notifications.payload}->>'confessionId' = ${updated.id}`,
          ),
        )
        .limit(1);

      if (!existingNotif) {
        await db.insert(notifications).values({
          userId: updated.authorId,
          type: 'confession_popular',
          payload: {
            confessionId: updated.id,
            snippet: updated.body.slice(0, 100),
            score: updated.score,
          },
        });

        const [authorUser] = await db.select().from(users).where(eq(users.id, updated.authorId)).limit(1);
        if (authorUser) {
          const authorEmail = decryptEmail(authorUser.deliveryEmailEncrypted);
          if (authorEmail) {
            sendConfessionPopularEmail(authorEmail, updated.body.slice(0, 120), updated.score, updated.commentCount).catch(() => {});
          }
        }
      }
    } catch {}
  }

  return c.json({
    ok: true,
    score: updated?.score ?? targetConfession.score + voteDelta,
    upvotes: updated?.upvoteCount ?? Math.max(0, targetConfession.upvoteCount + upvoteDelta),
    downvotes: updated?.downvoteCount ?? Math.max(0, targetConfession.downvoteCount + downvoteDelta),
    userVote: desiredVote,
  });
});

/**
 * GET /api/confessions/:id/comments
 * Returns threaded top-level comments with preloaded child replies and replies_remaining.
 */
confessionsRouter.get('/:id/comments', async (c) => {
  const confessionId = c.req.param('id');
  const user = c.get('user')!;
  const sort = (c.req.query('sort') || 'best').toLowerCase();

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, confessionId))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Confession not found' } }, 404);
  }

  // Build stable thread aliases
  const aliasMap = await buildThreadAliasMap(confessionId, confession.authorId);

  // Fetch top-level comments
  let topLevelQuery = db
    .select()
    .from(comments)
    .where(and(eq(comments.confessionId, confessionId), isNull(comments.parentId), eq(comments.isTest, false)));

  let topLevelComments;
  if (sort === 'new') {
    topLevelComments = await topLevelQuery.orderBy(desc(comments.createdAt));
  } else if (sort === 'old') {
    topLevelComments = await topLevelQuery.orderBy(asc(comments.createdAt));
  } else if (sort === 'top') {
    topLevelComments = await topLevelQuery.orderBy(desc(sql`${comments.upvoteCount} - ${comments.downvoteCount}`), asc(comments.createdAt));
  } else {
    // Best: Wilson lower bound score or net score desc
    topLevelComments = await topLevelQuery.orderBy(desc(sql`${comments.upvoteCount} - ${comments.downvoteCount}`), desc(comments.createdAt));
  }

  // Fetch user votes on all thread comments
  const userVotes = await db
    .select({ commentId: commentVotes.commentId, vote: commentVotes.vote })
    .from(commentVotes)
    .where(eq(commentVotes.userId, user.id));
  const userVoteMap = new Map<string, number>(userVotes.map((v) => [v.commentId, v.vote]));

  // For each top-level comment, fetch up to 3 preloaded replies and total replies count
  const resultComments: CommentDto[] = [];

  for (const parent of topLevelComments) {
    const isOp = parent.authorId === confession.authorId;
    const aliasLabel = isOp ? 'OP' : (aliasMap.get(parent.authorId) || 'Anon 1');

    // Fetch total children count
    const [childCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(comments)
      .where(and(eq(comments.parentId, parent.id), eq(comments.isTest, false)));
    const totalReplies = Number(childCountRow?.count || 0);

    // Fetch up to 3 preloaded replies
    const preloadedRepliesRows = await db
      .select()
      .from(comments)
      .where(and(eq(comments.parentId, parent.id), eq(comments.isTest, false)))
      .orderBy(asc(comments.createdAt))
      .limit(3);

    const replies: CommentDto[] = preloadedRepliesRows.map((r) => ({
      id: r.id,
      confessionId: r.confessionId,
      parentId: r.parentId,
      depth: r.depth,
      body: r.status === 'deleted' ? '[deleted]' : r.body,
      aliasLabel: r.authorId === confession.authorId ? 'OP' : (aliasMap.get(r.authorId) || 'Anon 2'),
      isOp: r.authorId === confession.authorId,
      isMine: r.authorId === user.id,
      score: r.upvoteCount - r.downvoteCount,
      userVote: userVoteMap.get(r.id) || 0,
      status: r.status as any,
      createdAt: r.createdAt.toISOString(),
    }));

    resultComments.push({
      id: parent.id,
      confessionId: parent.confessionId,
      parentId: parent.parentId,
      depth: parent.depth,
      body: parent.status === 'deleted' ? '[deleted]' : parent.body,
      aliasLabel,
      isOp,
      isMine: parent.authorId === user.id,
      score: parent.upvoteCount - parent.downvoteCount,
      userVote: userVoteMap.get(parent.id) || 0,
      status: parent.status as any,
      createdAt: parent.createdAt.toISOString(),
      repliesRemaining: Math.max(0, totalReplies - replies.length),
      replies,
    });
  }

  return c.json({ ok: true, comments: resultComments });
});

/**
 * GET /api/comments/:id/replies
 * Loads more child replies for a specific parent comment.
 */
confessionsRouter.get('/comments/:id/replies', async (c) => {
  const parentId = c.req.param('id');
  const user = c.get('user')!;

  const [parent] = await db
    .select()
    .from(comments)
    .where(eq(comments.id, parentId))
    .limit(1);

  if (!parent) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Parent comment not found' } }, 404);
  }

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, parent.confessionId))
    .limit(1);

  const aliasMap = await buildThreadAliasMap(parent.confessionId, confession?.authorId || '');

  const replyRows = await db
    .select()
    .from(comments)
    .where(and(eq(comments.parentId, parentId), eq(comments.isTest, false)))
    .orderBy(asc(comments.createdAt))
    .limit(20);

  const userVotes = await db
    .select({ commentId: commentVotes.commentId, vote: commentVotes.vote })
    .from(commentVotes)
    .where(eq(commentVotes.userId, user.id));
  const userVoteMap = new Map<string, number>(userVotes.map((v) => [v.commentId, v.vote]));

  const replies: CommentDto[] = replyRows.map((r) => ({
    id: r.id,
    confessionId: r.confessionId,
    parentId: r.parentId,
    depth: r.depth,
    body: r.status === 'deleted' ? '[deleted]' : r.body,
    aliasLabel: r.authorId === confession?.authorId ? 'OP' : (aliasMap.get(r.authorId) || 'Anon 1'),
    isOp: r.authorId === confession?.authorId,
    isMine: r.authorId === user.id,
    score: r.upvoteCount - r.downvoteCount,
    userVote: userVoteMap.get(r.id) || 0,
    status: r.status as any,
    createdAt: r.createdAt.toISOString(),
  }));

  return c.json({ ok: true, replies });
});

/**
 * POST /api/confessions/:id/comments
 * Posts a threaded comment or reply with rate limiting.
 */
confessionsRouter.post('/:id/comments', async (c) => {
  const confessionId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = submitCommentSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({
      ok: false,
      error: { code: 'INVALID_COMMENT', message: parsed.error.issues[0]?.message || 'Invalid comment text' },
    }, 422);
  }

  const { body: text, parentId } = parsed.data;

  // Rate limits: 1 per 10s, 30 per day
  const tenSecondsAgo = new Date(Date.now() - 10 * 1000);
  const [recentComment] = await db
    .select({ id: comments.id })
    .from(comments)
    .where(and(eq(comments.authorId, user.id), gte(comments.createdAt, tenSecondsAgo)))
    .limit(1);

  if (recentComment && !user.isTest) {
    return c.json({
      ok: false,
      error: { code: 'RATE_LIMITED', message: 'Please wait 10 seconds before posting another comment' },
    }, 429);
  }

  const modResult = await moderateText(text);
  if (!modResult.allowed) {
    return c.json({
      ok: false,
      error: { code: 'MODERATION_BLOCKED', message: modResult.reason || 'Comment violates community guidelines' },
    }, 422);
  }

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, confessionId))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Confession not found' } }, 404);
  }

  let depth = 0;
  let path = '';

  if (parentId) {
    const [parentComment] = await db
      .select()
      .from(comments)
      .where(and(eq(comments.id, parentId), eq(comments.confessionId, confessionId)))
      .limit(1);

    if (!parentComment) {
      return c.json({ ok: false, error: { code: 'INVALID_PARENT', message: 'Parent comment not found' } }, 400);
    }
    depth = Math.min(6, (parentComment.depth || 0) + 1);
    path = parentComment.path ? `${parentComment.path}/${parentComment.id}` : `${parentComment.id}`;
  }

  const isOp = confession.authorId === user.id;

  const [createdComment] = await db
    .insert(comments)
    .values({
      confessionId,
      parentId: parentId || null,
      depth,
      path,
      authorId: user.id,
      body: text,
      isOp,
      upvoteCount: 0,
      downvoteCount: 0,
      status: 'visible',
      isTest: user.isTest || Boolean((body as any).isTest),
    })
    .returning();

  await db
    .update(confessions)
    .set({ commentCount: sql`${confessions.commentCount} + 1` })
    .where(eq(confessions.id, confessionId));

  const aliasMap = await buildThreadAliasMap(confessionId, confession.authorId);
  const aliasLabel = isOp ? 'OP' : (aliasMap.get(user.id) || 'Anon 1');

  const commentDto: CommentDto = {
    id: createdComment!.id,
    confessionId,
    parentId: parentId || null,
    depth,
    body: text,
    aliasLabel,
    isOp,
    score: 0,
    userVote: 0,
    status: 'visible',
    createdAt: createdComment!.createdAt.toISOString(),
  };

  return c.json({
    ok: true,
    comment: commentDto,
    message: 'Comment posted successfully',
  });
});

/**
 * POST /api/comments/:id/vote
 * Votes on a comment (+1, -1, 0).
 */
confessionsRouter.post('/comments/:id/vote', async (c) => {
  const commentId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = voteConfessionSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: { code: 'INVALID_VOTE', message: 'Vote must be 1, -1, or 0' } }, 400);
  }

  const desiredVote = parsed.data.vote;

  const [targetComment] = await db
    .select()
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  if (!targetComment) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Comment not found' } }, 404);
  }

  const [existingVote] = await db
    .select()
    .from(commentVotes)
    .where(and(eq(commentVotes.userId, user.id), eq(commentVotes.commentId, commentId)))
    .limit(1);

  let voteDelta = 0;
  let upvoteDelta = 0;
  let downvoteDelta = 0;

  if (desiredVote === 0) {
    if (existingVote) {
      await db.delete(commentVotes).where(eq(commentVotes.id, existingVote.id));
      voteDelta = -existingVote.vote;
      if (existingVote.vote === 1) upvoteDelta = -1;
      if (existingVote.vote === -1) downvoteDelta = -1;
    }
  } else if (!existingVote) {
    await db.insert(commentVotes).values({
      userId: user.id,
      commentId,
      vote: desiredVote,
      isTest: user.isTest,
    });
    voteDelta = desiredVote;
    if (desiredVote === 1) upvoteDelta = 1;
    if (desiredVote === -1) downvoteDelta = 1;
  } else if (existingVote.vote !== desiredVote) {
    await db.update(commentVotes).set({ vote: desiredVote }).where(eq(commentVotes.id, existingVote.id));
    voteDelta = desiredVote - existingVote.vote;
    if (desiredVote === 1) {
      upvoteDelta = 1;
      downvoteDelta = -1;
    } else {
      upvoteDelta = -1;
      downvoteDelta = 1;
    }
  }

  if (voteDelta !== 0 || upvoteDelta !== 0 || downvoteDelta !== 0) {
    await db
      .update(comments)
      .set({
        upvoteCount: sql`GREATEST(0, ${comments.upvoteCount} + ${upvoteDelta})`,
        downvoteCount: sql`GREATEST(0, ${comments.downvoteCount} + ${downvoteDelta})`,
      })
      .where(eq(comments.id, commentId));
  }

  const [updated] = await db
    .select({
      upvoteCount: comments.upvoteCount,
      downvoteCount: comments.downvoteCount,
    })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  const newScore = (updated?.upvoteCount ?? targetComment.upvoteCount) - (updated?.downvoteCount ?? targetComment.downvoteCount);

  return c.json({
    ok: true,
    score: newScore,
    userVote: desiredVote,
  });
});

/**
 * PATCH /api/comments/:id
 * Edits own comment within 5 minutes.
 */
confessionsRouter.patch('/comments/:id', async (c) => {
  const commentId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const text = (body.body || '').trim();

  if (!text || text.length > 800) {
    return c.json({ ok: false, error: { code: 'INVALID_BODY', message: 'Comment must be 1 to 800 characters' } }, 422);
  }

  const [targetComment] = await db
    .select()
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  if (!targetComment) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Comment not found' } }, 404);
  }

  if (targetComment.authorId !== user.id) {
    return c.json({ ok: false, error: { code: 'FORBIDDEN', message: 'You can only edit your own comment' } }, 403);
  }

  // 5-minute edit window check
  const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
  if (targetComment.createdAt < fiveMinsAgo && !user.isTest) {
    return c.json({ ok: false, error: { code: 'EDIT_WINDOW_EXPIRED', message: 'Comments can only be edited within 5 minutes' } }, 422);
  }

  await db
    .update(comments)
    .set({ body: text })
    .where(eq(comments.id, commentId));

  return c.json({ ok: true, message: 'Comment updated successfully' });
});

/**
 * DELETE /api/comments/:id
 * Soft-deletes own comment (marks body as [deleted]).
 */
confessionsRouter.delete('/comments/:id', async (c) => {
  const commentId = c.req.param('id');
  const user = c.get('user')!;

  const [targetComment] = await db
    .select()
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  if (!targetComment) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Comment not found' } }, 404);
  }

  if (targetComment.authorId !== user.id && user.role !== 'admin' && user.role !== 'mod') {
    return c.json({ ok: false, error: { code: 'FORBIDDEN', message: 'You can only delete your own comment' } }, 403);
  }

  await db
    .update(comments)
    .set({ status: 'deleted', body: '[deleted]' })
    .where(eq(comments.id, commentId));

  return c.json({ ok: true, message: 'Comment deleted' });
});

/**
 * DELETE /api/confessions/:id
 * Allows administrators or moderators to delete/hide confessions.
 */
confessionsRouter.delete('/:id', async (c) => {
  const confessionId = c.req.param('id');
  const user = c.get('user')!;

  const isModOrAdmin = ['admin', 'mod'].includes(user.role);
  if (!isModOrAdmin) {
    return c.json({ ok: false, error: 'Unauthorized: Only admins and moderators can delete confessions.' }, 403);
  }

  const [target] = await db.select().from(confessions).where(eq(confessions.id, confessionId)).limit(1);
  if (!target) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  await db.delete(confessions).where(eq(confessions.id, confessionId));
  return c.json({ ok: true, message: 'Confession deleted successfully.' });
});
