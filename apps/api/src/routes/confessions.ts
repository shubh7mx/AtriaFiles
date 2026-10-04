import { Hono } from 'hono';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  confessions,
  confessionVotes,
  comments,
} from '../db/schema/index.js';
import {
  submitConfessionSchema,
  submitCommentSchema,
  voteConfessionSchema,
  getHotConfession,
  type ConfessionDto,
  type CommentDto,
} from '@atrifiles/shared';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { moderateText } from '../lib/hub.js';

export const confessionsRouter = new Hono<AppEnv>();
export const userConfessionsRouter = new Hono<AppEnv>();
export const reactionsRouter = new Hono<AppEnv>();
export const modRouter = new Hono<AppEnv>();

confessionsRouter.use('*', requireAuth);

/**
 * GET /api/confessions
 * Returns public approved confessions feed with Reddit-style votes and target lines.
 * PRIVACY INVARIANT: Never returns author_id, handle, or user_id.
 */
confessionsRouter.get('/', async (c) => {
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
    })
    .from(confessions)
    .where(eq(confessions.status, 'approved'))
    .orderBy(desc(confessions.createdAt))
    .limit(50);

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
      const parts = [`For: ${r.targetName}`];
      if (r.targetBranch) parts.push(r.targetBranch);
      if (r.targetSection) parts.push(`Sec ${r.targetSection}`);
      forLabel = parts.join(' · ');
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
 * Returns the single hottest approved confession dynamically scored by engagement & recency.
 */
confessionsRouter.get('/hot-single', async (c) => {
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
    })
    .from(confessions)
    .where(eq(confessions.status, 'approved'))
    .orderBy(desc(confessions.createdAt))
    .limit(50);

  if (rows.length === 0) {
    return c.json({ ok: true, confession: null });
  }

  const items: ConfessionDto[] = rows.map((r) => ({
    id: r.id,
    sequentialId: Number(r.sequentialId),
    body: r.body,
    category: r.category,
    targetName: r.targetName || undefined,
    targetBranch: r.targetBranch || undefined,
    targetSection: r.targetSection || undefined,
    forLabel: r.targetName
      ? `For: ${r.targetName}${r.targetBranch ? ` · ${r.targetBranch}` : ''}${r.targetSection ? ` · Sec ${r.targetSection}` : ''}`
      : undefined,
    status: r.status as any,
    score: r.score,
    upvotes: r.upvoteCount,
    downvotes: r.downvoteCount,
    userVote: 0,
    commentCount: r.commentCount,
    isSelfHarm: r.isSelfHarm,
    createdAt: r.createdAt.toISOString(),
  }));

  const hottest = getHotConfession(items);
  return c.json({ ok: true, confession: hottest });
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

  // Moderate text for prohibited slurs or external URLs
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

  // Named confessions always require manual moderator review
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

  // Prevent author from voting on their own confession
  if (targetConfession.authorId === user.id) {
    return c.json({
      ok: false,
      error: { code: 'SELF_VOTE_PROHIBITED', message: 'You cannot vote on your own confession' },
    }, 422);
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
    // Remove vote
    if (existingVote) {
      await db.delete(confessionVotes).where(eq(confessionVotes.id, existingVote.id));
      voteDelta = -existingVote.vote;
      if (existingVote.vote === 1) upvoteDelta = -1;
      if (existingVote.vote === -1) downvoteDelta = -1;
    }
  } else if (!existingVote) {
    // Insert new vote
    await db.insert(confessionVotes).values({
      userId: user.id,
      confessionId,
      vote: desiredVote,
    });
    voteDelta = desiredVote;
    if (desiredVote === 1) upvoteDelta = 1;
    if (desiredVote === -1) downvoteDelta = 1;
  } else if (existingVote.vote !== desiredVote) {
    // Switch vote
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

  const [updated] = await db.select().from(confessions).where(eq(confessions.id, confessionId)).limit(1);

  return c.json({
    ok: true,
    score: updated?.score || 0,
    upvotes: updated?.upvoteCount || 0,
    downvotes: updated?.downvoteCount || 0,
    userVote: desiredVote,
  });
});

/**
 * GET /api/confessions/:id/comments
 * Returns nested Reddit-style comments with stable per-post anonymous aliases ("OP", "Anon 1", "Anon 2").
 */
confessionsRouter.get('/:id/comments', async (c) => {
  const confessionId = c.req.param('id');

  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, confessionId))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  const rawComments = await db
    .select()
    .from(comments)
    .where(eq(comments.confessionId, confessionId))
    .orderBy(comments.createdAt);

  // Map author IDs to stable sequential aliases per confession thread
  const authorAliasMap = new Map<string, number>();
  let nextAliasNumber = 1;

  const dtos: CommentDto[] = rawComments.map((com) => {
    const isOp = com.authorId === confession.authorId;
    let aliasLabel = 'OP';

    if (!isOp) {
      if (!authorAliasMap.has(com.authorId)) {
        authorAliasMap.set(com.authorId, nextAliasNumber++);
      }
      aliasLabel = `Anon ${authorAliasMap.get(com.authorId)}`;
    }

    return {
      id: com.id,
      confessionId: com.confessionId,
      parentId: com.parentId,
      body: com.status === 'deleted' ? '[deleted]' : com.body,
      aliasLabel,
      isOp,
      score: com.upvoteCount - com.downvoteCount,
      userVote: 0,
      status: com.status as any,
      createdAt: com.createdAt.toISOString(),
    };
  });

  return c.json({ ok: true, comments: dtos });
});

/**
 * POST /api/confessions/:id/comments
 * Posts a threaded comment with alias numbering.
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

  const isOp = confession.authorId === user.id;

  const [createdComment] = await db
    .insert(comments)
    .values({
      confessionId,
      parentId: parentId || null,
      authorId: user.id,
      body: text,
      isOp,
      upvoteCount: 0,
      downvoteCount: 0,
      status: 'visible',
    })
    .returning();

  await db
    .update(confessions)
    .set({ commentCount: sql`${confessions.commentCount} + 1` })
    .where(eq(confessions.id, confessionId));

  return c.json({
    ok: true,
    commentId: createdComment!.id,
    message: 'Comment posted successfully',
  });
});
