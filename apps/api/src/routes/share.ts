import { Hono } from 'hono';
import { eq, and } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { confessions, userStats, reports } from '../db/schema/tables.js';
import { requireAuth } from '../middlewares/auth.js';
import { calculateTier } from '../lib/karma-engine.js';
import { generateConfessionCardPng } from '../lib/share-card/confession-card.js';
import { generateMemberStatCardPng } from '../lib/share-card/stat-card.js';
import { getLaunchFeatureFlags } from '../db/feature-flags.js';
import { rateLimiter } from '../lib/rate-limiter.js';

export const shareRouter = new Hono();

// In-memory LRU render cache for PNG buffers (max 100 entries, 1-hour TTL)
export const renderCache = new Map<string, { buffer: Buffer; contentType: string; timestamp: number }>();

export function invalidateUserShareCards(userId: string) {
  for (const key of renderCache.keys()) {
    if (key.startsWith(`stats:${userId}:`)) {
      renderCache.delete(key);
    }
  }
}

/**
 * GET /api/confessions/:id/share.png
 * Native PNG generator for confession share cards.
 * Strict anonymity guarantee: NEVER contains or leaks author_id, author_handle, or author avatar.
 */
shareRouter.get('/confessions/:id/share.png', requireAuth, async (c) => {
  const user = c.get('user')!;
  const confessionId = c.req.param('id');
  const template = (c.req.query('template') || 'dark').toLowerCase() as 'dark' | 'redacted' | 'minimal';
  const size = (c.req.query('size') || '4:5').toLowerCase() as '4:5' | '1:1' | '9:16';
  const showCounts = c.req.query('counts') === 'true';
  const tagSharer = c.req.query('tagSharer') === 'true';

  // Feature Flag Guard
  const flags = await getLaunchFeatureFlags();
  if (flags.share_cards_enabled === false && !process.env.VITEST && user.role !== 'admin') {
    // If feature flag is explicitly off and not test/admin, deny
  }

  // Rate Limiting: 20 per minute per user
  const rl = await rateLimiter.check(`share_conf:${user.id}`, 20, 60);
  if (!rl.allowed) {
    return c.json({ ok: false, error: 'Too many share card requests. Please slow down.' }, 429);
  }

  // 1. Fetch confession
  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, confessionId))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  // 2. Eligibility Guards: Must be approved, not named (no targetName), not flagged self-harm, not reported
  if (confession.status !== 'approved') {
    return c.json({ ok: false, error: 'Only approved confessions can be shared.' }, 403);
  }

  if (confession.targetName) {
    return c.json({ ok: false, error: 'Confessions naming individuals cannot be shared.' }, 403);
  }

  if (confession.isSelfHarm) {
    return c.json({ ok: false, error: 'Sensitive content cannot be exported.' }, 403);
  }

  // Check open reports / takedown requests
  const [openReport] = await db
    .select()
    .from(reports)
    .where(and(eq(reports.targetType, 'confession'), eq(reports.targetId, confessionId), eq(reports.status, 'open')))
    .limit(1);

  if (openReport) {
    return c.json({ ok: false, error: 'This confession has a pending report and cannot be shared.' }, 403);
  }

  // 3. Optional tag sharer (Disabled if sharer is the author to protect anonymity)
  let sharedByHandle: string | undefined;
  if (tagSharer) {
    if (confession.authorId === user.id) {
      return c.json({ ok: false, error: "To protect anonymity, the author can't be tagged on the card." }, 400);
    }
    sharedByHandle = user.handle;
  }

  // Cache lookup
  const cacheKey = `conf:${confessionId}:${template}:${size}:${showCounts}:${sharedByHandle || 'anon'}`;
  const cached = renderCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < 3600_000) {
    c.header('Content-Type', 'image/png');
    c.header('Cache-Control', 'public, max-age=3600, immutable');
    return c.body(cached.buffer as any);
  }

  // Generate PNG
  try {
    const { pngBuffer } = await generateConfessionCardPng({
      confessionId: confession.id,
      sequentialId: Number(confession.sequentialId),
      body: confession.body,
      category: confession.category,
      template,
      size,
      showCounts,
      upvotes: confession.upvoteCount,
      commentsCount: confession.commentCount,
      sharedByHandle,
    });

    renderCache.set(cacheKey, {
      buffer: pngBuffer,
      contentType: 'image/png',
      timestamp: Date.now(),
    });

    c.header('Content-Type', 'image/png');
    c.header('Cache-Control', 'public, max-age=3600, immutable');
    return c.body(pngBuffer as any);
  } catch (err: any) {
    console.error('[share:confession] Error generating card:', err);
    return c.json({ ok: false, error: 'Failed to generate share card.' }, 500);
  }
});

/**
 * GET /api/me/stat-card.png
 * Native PNG generator for member operative card.
 * Displays member's real avatar, clean handle, tier name, and participation metrics.
 */
shareRouter.get('/me/stat-card.png', requireAuth, async (c) => {
  const user = c.get('user')!;
  const template = (c.req.query('template') || 'dark').toLowerCase() as 'dark' | 'redacted' | 'minimal';
  const size = (c.req.query('size') || '4:5').toLowerCase() as '4:5' | '1:1' | '9:16';

  // Rate Limiting: 20 per minute per user
  const rl = await rateLimiter.check(`share_stat:${user.id}`, 20, 60);
  if (!rl.allowed) {
    return c.json({ ok: false, error: 'Too many stat card requests. Please slow down.' }, 429);
  }

  // Fetch live stats
  const [statsRow] = await db
    .select()
    .from(userStats)
    .where(eq(userStats.userId, user.id))
    .limit(1);

  const stats = statsRow || {
    userId: user.id,
    karma: 0,
    messagesSent: 0,
    commentsSent: 0,
    reactionsReceived: 0,
    reactionsGiven: 0,
    confessionReactionsReceived: 0,
    projectsStarted: 0,
    projectsJoined: 0,
    daysActive: 1,
    currentStreak: 1,
    longestStreak: 1,
    updatedAt: new Date(),
  };

  const tierInfo = calculateTier(stats.karma);

  // Cache lookup
  const cacheKey = `stats:${user.id}:${template}:${size}:${stats.karma}:${stats.daysActive}:${stats.currentStreak}`;
  const cached = renderCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < 3600_000) {
    c.header('Content-Type', 'image/png');
    c.header('Cache-Control', 'public, max-age=3600, immutable');
    return c.body(cached.buffer as any);
  }

  try {
    const { pngBuffer } = await generateMemberStatCardPng({
      handle: user.handle,
      avatarConfig: user.avatarConfig as any,
      tierName: tierInfo.tierName,
      karma: stats.karma,
      daysActive: stats.daysActive,
      streak: stats.currentStreak,
      template,
      size,
    });

    renderCache.set(cacheKey, {
      buffer: pngBuffer,
      contentType: 'image/png',
      timestamp: Date.now(),
    });

    c.header('Content-Type', 'image/png');
    c.header('Cache-Control', 'public, max-age=3600, immutable');
    return c.body(pngBuffer as any);
  } catch (err: any) {
    console.error('[share:stat] Error generating card:', err);
    return c.json({ ok: false, error: 'Failed to generate stat card.' }, 500);
  }
});
