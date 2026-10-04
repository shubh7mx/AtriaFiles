import { Hono } from 'hono';
import { eq, and, desc, sql, gte } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  confessions,
  confessionVotes,
  users,
} from '../db/schema/tables.js';
import { type ConfessionDto } from '@atrifiles/shared';
import { type AppEnv } from '../middlewares/auth.js';

export const homeRouter = new Hono<AppEnv>();

/**
 * GET /api/home/hot
 * Returns the top Hot-ranked APPROVED confession published in the last 48 hours
 * that meets the engagement threshold (score >= 1 or comments >= 2), excluding is_test rows.
 * Otherwise returns null.
 */
homeRouter.get('/hot', async (c) => {
  const user = c.get('user');
  const now = new Date();
  const window48hAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

  // Engagement thresholds (editable via admin settings or sensible defaults: score >= 1 or commentCount >= 2)
  const minScore = 1;
  const minComments = 2;

  // Query top hot approved non-test confessions within 48h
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
    .where(
      and(
        eq(confessions.status, 'approved'),
        eq(confessions.isTest, false),
        gte(confessions.createdAt, window48hAgo),
        sql`(${confessions.score} >= ${minScore} OR ${confessions.commentCount} >= ${minComments})`,
      ),
    )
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

  if (user) {
    const [voteRow] = await db
      .select({ vote: confessionVotes.vote })
      .from(confessionVotes)
      .where(and(eq(confessionVotes.userId, user.id), eq(confessionVotes.confessionId, r.id)))
      .limit(1);
    if (voteRow) userVote = voteRow.vote;
  }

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
