import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and, desc, sql, gte, ilike, inArray } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  feedbackPosts,
  feedbackVotes,
  protectedTerms,
  notifications,
} from '../db/schema/index.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';

export const feedbackRouter = new Hono<AppEnv>();

const FEEDBACK_CATEGORIES = [
  'Academics',
  'Teaching and courses',
  'Exams and evaluation',
  'Hostel',
  'Canteen',
  'Transport',
  'Infrastructure and Wi-Fi',
  'Administration and fees',
  'Events and clubs',
  'Placements',
  'Other',
] as const;

const createFeedbackSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES),
  title: z.string().trim().min(3).max(100),
  body: z.string().trim().min(10).max(1500),
});

const feedbackStatusSchema = z.object({
  status: z.enum(['open', 'seen', 'in_progress', 'resolved', 'wont_fix']),
  officialNote: z.string().trim().max(1000).optional(),
});

/**
 * Check if text mentions any protected term (faculty / staff name)
 */
async function containsProtectedName(text: string): Promise<boolean> {
  const terms = await db.select({ term: protectedTerms.term }).from(protectedTerms);
  const lower = text.toLowerCase();
  return terms.some((t) => lower.includes(t.term.toLowerCase()));
}

/**
 * GET /api/feedback
 * Fetch feedback posts with filters, sort, and user vote state
 */
feedbackRouter.get('/', async (c) => {
  const category = c.req.query('category');
  const sort = c.req.query('sort') || 'top_week';
  const statusParam = c.req.query('status');
  const currentUser = c.get('user');

  let dbQuery = db.select().from(feedbackPosts);
  const conditions = [];

  if (category && FEEDBACK_CATEGORIES.includes(category as any)) {
    conditions.push(eq(feedbackPosts.category, category));
  }

  if (statusParam && ['open', 'seen', 'in_progress', 'resolved', 'wont_fix'].includes(statusParam)) {
    conditions.push(eq(feedbackPosts.status, statusParam as any));
  }

  if (sort === 'top_week') {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    conditions.push(gte(feedbackPosts.createdAt, oneWeekAgo));
    dbQuery = dbQuery.orderBy(desc(feedbackPosts.upvoteCount), desc(feedbackPosts.createdAt)) as any;
  } else if (sort === 'unresolved') {
    conditions.push(inArray(feedbackPosts.status, ['open', 'seen', 'in_progress']));
    dbQuery = dbQuery.orderBy(desc(feedbackPosts.upvoteCount), desc(feedbackPosts.createdAt)) as any;
  } else {
    // 'new'
    dbQuery = dbQuery.orderBy(desc(feedbackPosts.createdAt)) as any;
  }

  if (conditions.length > 0) {
    dbQuery = dbQuery.where(and(...conditions)) as any;
  }

  const posts = await dbQuery.limit(50);

  // Fetch upvote state for current user
  const userUpvotesSet = new Set<string>();
  if (currentUser && posts.length > 0) {
    const postIds = posts.map((p) => p.id);
    const votes = await db
      .select({ postId: feedbackVotes.postId })
      .from(feedbackVotes)
      .where(and(eq(feedbackVotes.userId, currentUser.id), inArray(feedbackVotes.postId, postIds)));

    votes.forEach((v) => userUpvotesSet.add(v.postId));
  }

  return c.json({
    ok: true,
    posts: posts.map((p) => ({
      id: p.id,
      category: p.category,
      title: p.title,
      body: p.body,
      status: p.status,
      officialNote: p.officialNote,
      upvoteCount: p.upvoteCount,
      commentCount: p.commentCount,
      hasUpvoted: userUpvotesSet.has(p.id),
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
  });
});

/**
 * GET /api/feedback/duplicates
 * Finds up to 3 similar existing feedback posts by title keywords
 */
feedbackRouter.get('/duplicates', async (c) => {
  const query = (c.req.query('title') || '').trim();
  if (!query || query.length < 3) {
    return c.json({ ok: true, duplicates: [] });
  }

  const words = query.split(/\s+/).filter((w) => w.length > 3);
  if (words.length === 0) {
    return c.json({ ok: true, duplicates: [] });
  }

  const matches = await db
    .select({
      id: feedbackPosts.id,
      title: feedbackPosts.title,
      category: feedbackPosts.category,
      upvoteCount: feedbackPosts.upvoteCount,
    })
    .from(feedbackPosts)
    .where(ilike(feedbackPosts.title, `%${words[0]}%`))
    .orderBy(desc(feedbackPosts.upvoteCount))
    .limit(3);

  return c.json({ ok: true, duplicates: matches });
});

/**
 * POST /api/feedback
 * Submit feedback post with name hard-block & account age checks
 */
feedbackRouter.post('/', requireAuth, async (c) => {
  const currentUser = c.get('user')!;

  // 1. Account age >= 24h check
  const accountAgeHours = (Date.now() - currentUser.createdAt.getTime()) / (1000 * 60 * 60);
  if (accountAgeHours < 24) {
    return c.json({ ok: false, error: 'Accounts must be at least 24 hours old to post in Brutal Feedback' }, 403);
  }

  // 2. Daily limit: 2 posts per user per day
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [postCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(feedbackPosts)
    .where(and(eq(feedbackPosts.authorId, currentUser.id), gte(feedbackPosts.createdAt, oneDayAgo)));

  if (Number(postCount?.count || 0) >= 2) {
    return c.json({ ok: false, error: 'Daily limit reached: Maximum 2 feedback posts per day' }, 429);
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = createFeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid feedback data' }, 400);
  }

  const { category, title, body: contentBody } = parsed.data;

  // 3. Name rule: Hard-block protected faculty/staff names
  const hasName = (await containsProtectedName(title)) || (await containsProtectedName(contentBody));
  if (hasName) {
    return c.json(
      { ok: false, error: 'Talk about the course or process, not the person.' },
      400,
    );
  }

  // 4. Create post and auto-upvote for author
  const [created] = await db
    .insert(feedbackPosts)
    .values({
      authorId: currentUser.id,
      category,
      title,
      body: contentBody,
      status: 'open',
      upvoteCount: 1,
    })
    .returning();

  await db.insert(feedbackVotes).values({
    postId: created!.id,
    userId: currentUser.id,
  });

  return c.json(
    {
      ok: true,
      post: {
        ...created!,
        hasUpvoted: true,
      },
    },
    201,
  );
});

/**
 * POST /api/feedback/:id/upvote
 * Toggle "Same here" upvote (one per user, no downvotes)
 */
feedbackRouter.post('/:id/upvote', requireAuth, async (c) => {
  const id = c.req.param('id');
  const currentUser = c.get('user')!;

  const [post] = await db.select().from(feedbackPosts).where(eq(feedbackPosts.id, id)).limit(1);
  if (!post) {
    return c.json({ ok: false, error: 'Feedback post not found' }, 404);
  }

  const [existingVote] = await db
    .select()
    .from(feedbackVotes)
    .where(and(eq(feedbackVotes.postId, id), eq(feedbackVotes.userId, currentUser.id)))
    .limit(1);

  if (existingVote) {
    // Remove upvote
    await db.delete(feedbackVotes).where(and(eq(feedbackVotes.postId, id), eq(feedbackVotes.userId, currentUser.id)));
    await db
      .update(feedbackPosts)
      .set({
        upvoteCount: sql`GREATEST(1, ${feedbackPosts.upvoteCount} - 1)`,
        updatedAt: new Date(),
      })
      .where(eq(feedbackPosts.id, id));

    return c.json({ ok: true, hasUpvoted: false });
  } else {
    // Add upvote
    await db.insert(feedbackVotes).values({
      postId: id,
      userId: currentUser.id,
    });
    await db
      .update(feedbackPosts)
      .set({
        upvoteCount: sql`${feedbackPosts.upvoteCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(feedbackPosts.id, id));

    return c.json({ ok: true, hasUpvoted: true });
  }
});

/**
 * POST /api/feedback/:id/status
 * Update status workflow (Open, Seen, In progress, Resolved, Won't fix) & notify upvoters
 */
feedbackRouter.post('/:id/status', requireAuth, requireRole(['mod', 'admin']), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const parsed = feedbackStatusSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid status' }, 400);
  }

  const { status, officialNote } = parsed.data;

  const [updated] = await db
    .update(feedbackPosts)
    .set({
      status,
      officialNote: officialNote || null,
      updatedAt: new Date(),
    })
    .where(eq(feedbackPosts.id, id))
    .returning();

  if (!updated) {
    return c.json({ ok: false, error: 'Post not found' }, 404);
  }

  // Notify author and all upvoters in-app without leaking identities
  const allVoters = await db.select({ userId: feedbackVotes.userId }).from(feedbackVotes).where(eq(feedbackVotes.postId, id));
  const uniqueRecipientIds = Array.from(new Set([updated.authorId, ...allVoters.map((v) => v.userId)]));

  for (const uid of uniqueRecipientIds) {
    await db.insert(notifications).values({
      userId: uid,
      type: 'feedback_status',
      payload: {
        postId: id,
        title: updated.title,
        status,
        officialNote: officialNote || null,
      },
    });
  }

  return c.json({ ok: true, post: updated });
});

/**
 * GET /api/feedback/digest
 * Summary of top 10 issues per category with counts only
 */
feedbackRouter.get('/digest', async (c) => {
  const digest: Record<string, any[]> = {};

  for (const cat of FEEDBACK_CATEGORIES) {
    const topPosts = await db
      .select({
        id: feedbackPosts.id,
        title: feedbackPosts.title,
        status: feedbackPosts.status,
        upvoteCount: feedbackPosts.upvoteCount,
        commentCount: feedbackPosts.commentCount,
        createdAt: feedbackPosts.createdAt,
      })
      .from(feedbackPosts)
      .where(eq(feedbackPosts.category, cat))
      .orderBy(desc(feedbackPosts.upvoteCount))
      .limit(10);

    digest[cat] = topPosts;
  }

  return c.json({
    ok: true,
    generatedAt: new Date().toISOString(),
    digest,
  });
});
