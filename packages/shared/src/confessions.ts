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
  body: string;
  aliasLabel: string; // E.g., "OP", "Anon 1", "Anon 2"
  isOp: boolean;
  score: number;
  userVote: number;
  status: 'visible' | 'deleted' | 'hidden';
  createdAt: string;
  replies?: CommentDto[];
}

export const submitCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(800, 'Comment cannot exceed 800 characters'),
  parentId: z.string().uuid().optional(),
});
