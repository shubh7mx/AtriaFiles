import { z } from 'zod';

export const CONFESSION_CATEGORIES = [
  'Crush',
  'Appreciation',
  'Apology',
  'Funny',
  'Vent',
  'Wholesome',
  'Other',
] as const;

export type ConfessionCategory = (typeof CONFESSION_CATEGORIES)[number];

export interface ConfessionDto {
  id: string;
  sequentialId: number;
  body: string;
  category: string;
  targetName?: string | undefined;
  targetBranch?: string | undefined;
  targetSection?: string | undefined;
  forLabel?: string | undefined; // E.g., "For: Rahul · CSE · Sec A"
  authorHandle?: string | undefined;
  authorAvatarSeed?: number | undefined;
  status: 'pending' | 'approved' | 'rejected' | 'archived';
  score: number;
  upvotes: number;
  downvotes: number;
  userVote: number; // +1 up, -1 down, 0 none
  commentCount: number;
  isSelfHarm: boolean;
  createdAt: string;
}

export const submitConfessionSchema = z.object({
  body: z.string().trim().min(20, 'Confession must be at least 20 characters').max(1500, 'Confession cannot exceed 1500 characters'),
  category: z.string().trim().default('Wholesome'),
  targetName: z.string().trim().min(2).max(30).optional(),
  targetBranch: z.string().trim().max(32).optional(),
  targetSection: z.string().trim().max(8).optional(),
});

export const voteConfessionSchema = z.object({
  vote: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
});

export interface CommentDto {
  id: string;
  confessionId: string;
  parentId: string | null;
  depth?: number;
  body: string;
  aliasLabel: string; // E.g., "OP", "Anon 1", "Anon 2"
  isOp: boolean;
  isMine?: boolean;
  score: number;
  userVote: number;
  status: 'visible' | 'deleted' | 'hidden';
  createdAt: string;
  isEdited?: boolean;
  repliesRemaining?: number;
  replies?: CommentDto[];
}

export const submitCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(800, 'Comment cannot exceed 800 characters'),
  parentId: z.string().uuid().optional(),
});

/**
 * Calculates a dynamic hotness/trending score for a confession.
 * Combines net score, upvotes, and comment activity with a sub-linear recency decay.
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

  const rawEngagement = (netScore * 1.5) + (upvotes * 1.0) + (comments * 2.5) + 0.1;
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
