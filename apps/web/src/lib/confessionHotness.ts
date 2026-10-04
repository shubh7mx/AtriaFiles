/**
 * Calculates a dynamic hotness/trending score for a confession.
 * Combines net score, upvotes, and comment activity with a sub-linear recency decay.
 *
 * Formula:
 * hotScore = (score * 1.5 + upvotes * 1.0 + commentCount * 2.5 + 0.1) * (1 / (hoursSinceCreation + 2)^0.45)
 */
export function calculateConfessionHotScore(
  confession: {
    score?: number;
    upvotes?: number;
    downvotes?: number;
    commentCount?: number;
    createdAt: string;
  },
  now: Date = new Date(),
): number {
  const createdAtMs = new Date(confession.createdAt).getTime();
  const nowMs = now.getTime();
  const hoursSinceCreation = Math.max(0, (nowMs - createdAtMs) / (1000 * 60 * 60));

  const netScore = Math.max(0, confession.score ?? 0);
  const upvotes = confession.upvotes ?? netScore;
  const comments = confession.commentCount ?? 0;

  // Weighted engagement
  const rawEngagement = (netScore * 1.5) + (upvotes * 1.0) + (comments * 2.5) + 0.1;

  // Sub-linear recency decay
  const recencyMultiplier = 1 / Math.pow(hoursSinceCreation + 2, 0.45);

  return rawEngagement * recencyMultiplier;
}

/**
 * Ranks a list of confessions by hotness score descending.
 */
export function rankConfessionsByHotness<
  T extends {
    createdAt: string;
    score?: number;
    upvotes?: number;
    downvotes?: number;
    commentCount?: number;
  },
>(confessions: T[], now: Date = new Date()): T[] {
  return [...confessions].sort((a, b) => {
    const scoreA = calculateConfessionHotScore(a, now);
    const scoreB = calculateConfessionHotScore(b, now);
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    // Tie breaker: newest first
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/**
 * Returns the hottest single confession from a list, or null if empty.
 */
export function getHotConfession<
  T extends {
    createdAt: string;
    score?: number;
    upvotes?: number;
    downvotes?: number;
    commentCount?: number;
  },
>(confessions: T[], now: Date = new Date()): T | null {
  if (!confessions || confessions.length === 0) return null;
  const ranked = rankConfessionsByHotness(confessions, now);
  return ranked[0] || null;
}
