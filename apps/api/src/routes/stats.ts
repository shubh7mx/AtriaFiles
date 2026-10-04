import { Hono } from 'hono';
import { eq, and, sql, gte } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  userStats,
  userActivityDays,
  karmaEvents,
  confessions,
  collabPosts,
  collabMembers,
  collabProfiles,
  rooms,
} from '../db/schema/tables.js';
import { requireAuth } from '../middlewares/auth.js';
import { type UserStatsDto, userStatsSchema, type ConfessionDto, type CollabPostDto } from '@atrifiles/shared';
import { desc, inArray } from 'drizzle-orm';
import { calculateTier } from '../lib/karma-engine.js';
import { hub } from '../lib/hub.js';

export const statsRouter = new Hono();

/**
 * GET /api/me/pulse
 * Lightweight live counters for the Home screen compact header.
 */
statsRouter.get('/pulse', async (c) => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [confCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(confessions)
    .where(and(eq(confessions.status, 'approved'), gte(confessions.createdAt, oneDayAgo)));

  const onlineCount = hub.getTotalOnlineCount();
  const confessionsToday = Number(confCount?.count || 0);

  return c.json({
    ok: true,
    onlineCount,
    confessionsToday,
  });
});

/**
 * GET /api/me/stats
 * Full personal dashboard statistics cached for 30 seconds
 */
statsRouter.get('/stats', requireAuth, async (c) => {
  const user = c.get('user')!;

  // 1. Fetch or initialize user_stats
  let [stats] = await db
    .select()
    .from(userStats)
    .where(eq(userStats.userId, user.id))
    .limit(1);

  if (!stats) {
    const [inserted] = await db
      .insert(userStats)
      .values({
        userId: user.id,
        karma: 0,
      })
      .returning();
    stats = inserted!;
  }

  // 2. Calculate Tier & Next Tier
  const tierInfo = calculateTier(stats.karma);

  // 3. Compute 30-day daily karma history for SVG Sparkline
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const karmaRecords = await db
    .select({
      delta: karmaEvents.delta,
      createdAt: karmaEvents.createdAt,
    })
    .from(karmaEvents)
    .where(
      and(
        eq(karmaEvents.userId, user.id),
        gte(karmaEvents.createdAt, thirtyDaysAgo),
      ),
    )
    .orderBy(karmaEvents.createdAt);

  // Group by day into 30 array buckets
  const karma30Days = Array.from({ length: 30 }, () => 0);
  let running = Math.max(0, stats.karma - karmaRecords.reduce((acc, r) => acc + r.delta, 0));
  for (let i = 0; i < 30; i++) {
    const targetDay = new Date(thirtyDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
    const dayStr = targetDay.toISOString().slice(0, 10);
    const dayDelta = karmaRecords
      .filter((r) => r.createdAt.toISOString().slice(0, 10) === dayStr)
      .reduce((acc, r) => acc + r.delta, 0);
    running = Math.max(0, running + dayDelta);
    karma30Days[i] = running;
  }
  // Ensure last point aligns with current total
  karma30Days[29] = stats.karma;

  // 4. Compute 12-week activity heatmap (84 days)
  const eightyFourDaysAgo = new Date(Date.now() - 84 * 24 * 60 * 60 * 1000);
  const activityDays = await db
    .select()
    .from(userActivityDays)
    .where(
      and(
        eq(userActivityDays.userId, user.id),
        gte(userActivityDays.day, eightyFourDaysAgo.toISOString().slice(0, 10)),
      ),
    );

  const activeDatesSet = new Set(activityDays.map((a) => a.day));

  const heatmap = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(eightyFourDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().slice(0, 10);
    const isActive = activeDatesSet.has(dateStr);
    return {
      date: dateStr,
      count: isActive ? 1 : 0,
      level: (isActive ? 3 : 0) as 0 | 1 | 2 | 3 | 4,
    };
  });

  const payload: UserStatsDto = {
    karma: stats.karma,
    tierName: tierInfo.tierName,
    tierProgress: tierInfo.tierProgress,
    nextTierName: tierInfo.nextTierName,
    nextTierThreshold: tierInfo.nextTierThreshold,
    messagesSent: stats.messagesSent,
    commentsSent: stats.commentsSent,
    reactionsReceived: stats.reactionsReceived,
    reactionsGiven: stats.reactionsGiven,
    confessionReactionsReceived: stats.confessionReactionsReceived,
    projectsStarted: stats.projectsStarted,
    projectsJoined: stats.projectsJoined,
    daysActive: stats.daysActive,
    currentStreak: stats.currentStreak,
    longestStreak: stats.longestStreak,
    karmaHistory30Days: karma30Days,
    activityHeatmap12Weeks: heatmap,
  };

  const validated = userStatsSchema.safeParse(payload);
  if (!validated.success) {
    return c.json({ ok: false, error: 'Internal serialization error' }, 500);
  }

  // Set Cache-Control header for 30s
  c.header('Cache-Control', 'private, max-age=30');
  return c.json({ ok: true, stats: validated.data });
});

/**
 * GET /api/me/my-confessions
 * Returns all confessions authored by the current student across all moderation statuses.
 */
statsRouter.get('/my-confessions', requireAuth, async (c) => {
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
    .where(eq(confessions.authorId, user.id))
    .orderBy(desc(confessions.createdAt));

  const items: ConfessionDto[] = rows.map((r) => {
    let forLabel: string | undefined;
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
      authorHandle: user.handle,
      status: r.status as any,
      score: r.score,
      upvotes: r.upvoteCount,
      downvotes: r.downvoteCount,
      userVote: 0,
      commentCount: r.commentCount,
      isSelfHarm: r.isSelfHarm,
      createdAt: r.createdAt.toISOString(),
    };
  });

  return c.json({ ok: true, confessions: items });
});

/**
 * GET /api/me/my-collabs
 * Returns all collab projects created by or joined by the current student.
 */
statsRouter.get('/my-collabs', requireAuth, async (c) => {
  const user = c.get('user')!;

  // 1. Get projects where user is creator
  const createdPosts = await db
    .select()
    .from(collabPosts)
    .where(eq(collabPosts.authorId, user.id))
    .orderBy(desc(collabPosts.createdAt));

  // 2. Get projects where user is an accepted member
  const memberRows = await db
    .select({ collabId: collabMembers.collabId })
    .from(collabMembers)
    .where(eq(collabMembers.userId, user.id));

  const joinedCollabIds = memberRows.map((m) => m.collabId);

  let joinedPosts: (typeof collabPosts.$inferSelect)[] = [];
  if (joinedCollabIds.length > 0) {
    joinedPosts = await db
      .select()
      .from(collabPosts)
      .where(inArray(collabPosts.id, joinedCollabIds))
      .orderBy(desc(collabPosts.createdAt));
  }

  // Combine and deduplicate
  const allPostMap = new Map<string, typeof collabPosts.$inferSelect>();
  createdPosts.forEach((p) => allPostMap.set(p.id, p));
  joinedPosts.forEach((p) => allPostMap.set(p.id, p));

  const allPosts = Array.from(allPostMap.values());
  if (allPosts.length === 0) {
    return c.json({ ok: true, posts: [] });
  }

  // Fetch thread room slugs
  const threadRoomIds = allPosts.map((p) => p.threadRoomId).filter((id): id is string => Boolean(id));
  const roomSlugMap = new Map<string, string>();
  if (threadRoomIds.length > 0) {
    const roomRows = await db
      .select({ id: rooms.id, slug: rooms.slug })
      .from(rooms)
      .where(inArray(rooms.id, threadRoomIds));
    roomRows.forEach((r) => roomSlugMap.set(r.id, r.slug));
  }

  // Fetch author profiles
  const profileIds = allPosts.map((p) => p.creatorProfileId).filter((id): id is string => Boolean(id));
  const profileMap = new Map<string, typeof collabProfiles.$inferSelect>();
  if (profileIds.length > 0) {
    const profiles = await db.select().from(collabProfiles).where(inArray(collabProfiles.id, profileIds));
    profiles.forEach((pr) => profileMap.set(pr.id, pr));
  }

  const dtos: CollabPostDto[] = allPosts.map((p) => {
    const isCreator = p.authorId === user.id;
    const isMember = joinedCollabIds.includes(p.id);
    const spotsLeft = Math.max(0, p.spotsTotal - p.spotsTaken);
    const postedByLabel = `Posted by a Sem ${p.semester} · ${p.branch} student`;

    return {
      id: p.id,
      title: p.title,
      description: p.description,
      category: p.category,
      semester: p.semester,
      branch: p.branch,
      meetingMode: p.meetingMode as any,
      spotsTotal: p.spotsTotal,
      spotsTaken: p.spotsTaken,
      spotsLeft,
      deadline: p.deadline.toISOString(),
      postedByLabel,
      tags: p.tags,
      status: p.status as any,
      createdAt: p.createdAt.toISOString(),
      isCreator,
      isMember,
      threadRoomSlug: p.threadRoomId ? roomSlugMap.get(p.threadRoomId) || undefined : undefined,
    };
  });

  return c.json({ ok: true, posts: dtos });
});
