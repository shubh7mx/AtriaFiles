import { eq, and, sql, gte } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { karmaEvents, userStats, users, settings } from '../db/schema/tables.js';

export interface KarmaConfig {
  weights: {
    reaction: number;
    collabJoin: number;
    collabComplete: number;
    goodPostAward: number;
    dailyMessage: number;
    modPenalty: number;
    harassmentPenalty: number;
  };
  caps: {
    maxDailyFromReactions: number;
    maxDailyPerReactorPair: number;
    minAccountAgeDays: number;
  };
  tiers: Array<{
    name: string;
    threshold: number;
  }>;
}

export const DEFAULT_KARMA_CONFIG: KarmaConfig = {
  weights: {
    reaction: 1, // heart, fire, laugh, clap = +1 (eyes, skull = 0)
    collabJoin: 2,
    collabComplete: 10,
    goodPostAward: 5,
    dailyMessage: 1,
    modPenalty: -5,
    harassmentPenalty: -20,
  },
  caps: {
    maxDailyFromReactions: 100,
    maxDailyPerReactorPair: 10,
    minAccountAgeDays: 3,
  },
  tiers: [
    { name: 'Unlisted', threshold: 0 },
    { name: 'Cleared', threshold: 50 },
    { name: 'Insider', threshold: 250 },
    { name: 'Keeper', threshold: 1000 },
    { name: 'Archivist', threshold: 5000 },
  ],
};

/**
 * Fetch dynamic karma config from `settings` table with fallback to defaults
 */
export async function getKarmaConfig(): Promise<KarmaConfig> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, 'karma_config'))
    .limit(1);

  if (!row || !row.value) {
    return DEFAULT_KARMA_CONFIG;
  }

  return row.value as unknown as KarmaConfig;
}

/**
 * Derive user Tier from current karma score
 */
export function calculateTier(karma: number, tiers = DEFAULT_KARMA_CONFIG.tiers) {
  const sorted = [...tiers].sort((a, b) => a.threshold - b.threshold);
  let currentTier = sorted[0]!;
  let nextTier: (typeof sorted)[0] | null = sorted[1] || null;

  for (let i = 0; i < sorted.length; i++) {
    if (karma >= sorted[i]!.threshold) {
      currentTier = sorted[i]!;
      nextTier = sorted[i + 1] || null;
    }
  }

  const currentThreshold = currentTier.threshold;
  const nextThreshold = nextTier ? nextTier.threshold : currentThreshold;
  const range = nextThreshold - currentThreshold;
  const progress =
    range > 0
      ? Math.min(100, Math.max(0, Math.round(((karma - currentThreshold) / range) * 100)))
      : 100;

  return {
    tierName: currentTier.name,
    tierThreshold: currentTier.threshold,
    tierProgress: progress,
    nextTierName: nextTier ? nextTier.name : null,
    nextTierThreshold: nextTier ? nextTier.threshold : null,
  };
}

/**
 * Record a Karma Ledger Event in a strict database transaction
 * NEVER awards karma for confessions. Applies daily caps, pair limits, and anti-abuse.
 */
export async function awardKarmaEvent(params: {
  userId: string;
  actorId?: string | null;
  sourceType: string;
  sourceId: string;
  delta: number;
  reason: string;
  isConfession?: boolean;
}): Promise<{ ok: boolean; awardedDelta: number; reason?: string }> {
  // RULE: Confessions NEVER add to public karma or stats
  if (params.isConfession) {
    return { ok: false, awardedDelta: 0, reason: 'Confessions do not grant karma' };
  }

  // Prevent self-reactions
  if (params.actorId && params.actorId === params.userId) {
    return { ok: false, awardedDelta: 0, reason: 'Self action does not grant karma' };
  }

  const config = await getKarmaConfig();

  // If action is actor-driven (e.g. reaction), check anti-abuse caps
  if (params.actorId && params.delta > 0) {
    const [actor] = await db
      .select()
      .from(users)
      .where(eq(users.id, params.actorId))
      .limit(1);

    if (!actor || actor.status === 'banned') {
      return { ok: false, awardedDelta: 0, reason: 'Actor not eligible' };
    }

    // Check actor account age (must be >= 3 days old)
    const ageDays = (Date.now() - actor.createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays < config.caps.minAccountAgeDays) {
      return { ok: false, awardedDelta: 0, reason: 'Account too new to award karma' };
    }

    // Check pair limit (max 10 karma per reactor-to-author pair per day)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const pairEvents = await db
      .select({ totalDelta: sql<number>`COALESCE(SUM(delta), 0)` })
      .from(karmaEvents)
      .where(
        and(
          eq(karmaEvents.userId, params.userId),
          eq(karmaEvents.actorId, params.actorId),
          gte(karmaEvents.createdAt, oneDayAgo),
        ),
      );

    const currentPairTotal = Number(pairEvents[0]?.totalDelta || 0);
    if (currentPairTotal >= config.caps.maxDailyPerReactorPair) {
      return { ok: false, awardedDelta: 0, reason: 'Pair limit reached today' };
    }

    // Check recipient daily cap from reactions (max 100 per day)
    const dailyEvents = await db
      .select({ totalDelta: sql<number>`COALESCE(SUM(delta), 0)` })
      .from(karmaEvents)
      .where(
        and(
          eq(karmaEvents.userId, params.userId),
          eq(karmaEvents.sourceType, 'reaction'),
          gte(karmaEvents.createdAt, oneDayAgo),
        ),
      );

    const currentDailyTotal = Number(dailyEvents[0]?.totalDelta || 0);
    if (currentDailyTotal >= config.caps.maxDailyFromReactions) {
      return { ok: false, awardedDelta: 0, reason: 'Daily reaction cap reached' };
    }
  }

  // Execute ledger entry and update cached user_stats in single transaction
  return await db.transaction(async (tx) => {
    // 1. Insert ledger event
    await tx.insert(karmaEvents).values({
      userId: params.userId,
      actorId: params.actorId || null,
      sourceType: params.sourceType,
      sourceId: params.sourceId,
      delta: params.delta,
      reason: params.reason,
    });

    // 2. Recompute total karma (strictly floors at 0)
    const sumResult = await tx
      .select({ totalKarma: sql<number>`COALESCE(SUM(${karmaEvents.delta}), 0)::int` })
      .from(karmaEvents)
      .where(eq(karmaEvents.userId, params.userId));

    const newKarma = Math.max(0, Number(sumResult[0]?.totalKarma || 0));

    // 3. Upsert user_stats
    await tx
      .insert(userStats)
      .values({
        userId: params.userId,
        karma: newKarma,
      })
      .onConflictDoUpdate({
        target: userStats.userId,
        set: {
          karma: newKarma,
          updatedAt: new Date(),
        },
      });

    return { ok: true, awardedDelta: params.delta };
  });
}

/**
 * Reverse a karma ledger event (for mod reversals or deleted content)
 */
export async function reverseKarmaEvent(sourceType: string, sourceId: string, reason: string): Promise<boolean> {
  const existing = await db
    .select()
    .from(karmaEvents)
    .where(and(eq(karmaEvents.sourceType, sourceType), eq(karmaEvents.sourceId, sourceId)))
    .limit(1);

  if (existing.length === 0 || !existing[0]) return false;
  const orig = existing[0];

  await awardKarmaEvent({
    userId: orig.userId,
    actorId: null,
    sourceType: 'reversal',
    sourceId: `${sourceType}:${sourceId}:reversal`,
    delta: -orig.delta,
    reason: `Reversal: ${reason}`,
  });

  return true;
}

/**
 * Reconcile all cached user_stats.karma with karma_events ledger
 */
export async function reconcileKarmaLedger(): Promise<{ checked: number; fixed: number }> {
  const allUsers = await db.select({ id: users.id }).from(users);
  let fixed = 0;

  for (const u of allUsers) {
    const sumResult = await db
      .select({ total: sql<number>`GREATEST(0, COALESCE(SUM(delta), 0))` })
      .from(karmaEvents)
      .where(eq(karmaEvents.userId, u.id));

    const ledgerTotal = Number(sumResult[0]?.total || 0);

    const [stats] = await db
      .select()
      .from(userStats)
      .where(eq(userStats.userId, u.id))
      .limit(1);

    if (!stats || stats.karma !== ledgerTotal) {
      await db
        .insert(userStats)
        .values({
          userId: u.id,
          karma: ledgerTotal,
        })
        .onConflictDoUpdate({
          target: userStats.userId,
          set: { karma: ledgerTotal, updatedAt: new Date() },
        });
      fixed++;
    }
  }

  return { checked: allUsers.length, fixed };
}
