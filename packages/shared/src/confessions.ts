import { z } from 'zod';
import { allowedEmojiSchema, reactionSummarySchema, type ReactionSummary } from './chat.js';

export const createConfessionSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Confession cannot be empty')
    .max(1500, 'Confessions must be 1500 characters or fewer'),
});
export type CreateConfessionInput = z.infer<typeof createConfessionSchema>;

export const confessionDtoSchema = z.object({
  id: z.string().uuid(),
  body: z.string(),
  status: z.enum(['pending', 'approved', 'rejected', 'hidden']),
  score: z.number(),
  commentCount: z.number(),
  reactionCount: z.number(),
  reactions: reactionSummarySchema,
  isMine: z.boolean().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ConfessionDto = z.infer<typeof confessionDtoSchema>;

export const confessionListResponseSchema = z.object({
  ok: z.boolean(),
  confessions: z.array(confessionDtoSchema),
  nextCursor: z.string().nullable().optional(),
  hasMore: z.boolean(),
});
export type ConfessionListResponse = z.infer<typeof confessionListResponseSchema>;

export interface CommentDto {
  id: string;
  confessionId: string;
  parentId: string | null;
  authorHandle: string;
  authorAvatarSeed: number;
  body: string;
  status: 'visible' | 'hidden' | 'deleted';
  reactions: ReactionSummary;
  mine: boolean;
  createdAt: string;
  replies?: CommentDto[] | undefined;
}

export const commentDtoSchema: z.ZodType<CommentDto> = z.lazy(() =>
  z.object({
    id: z.string().uuid(),
    confessionId: z.string().uuid(),
    parentId: z.string().uuid().nullable(),
    authorHandle: z.string(),
    authorAvatarSeed: z.number(),
    body: z.string(),
    status: z.enum(['visible', 'hidden', 'deleted']),
    reactions: reactionSummarySchema,
    mine: z.boolean(),
    createdAt: z.string(),
    replies: z.array(commentDtoSchema).optional(),
  }),
);

export const confessionDetailDtoSchema = z.object({
  id: z.string().uuid(),
  body: z.string(),
  status: z.enum(['pending', 'approved', 'rejected', 'hidden']),
  score: z.number(),
  commentCount: z.number(),
  reactionCount: z.number(),
  reactions: reactionSummarySchema,
  isMine: z.boolean().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  comments: z.array(commentDtoSchema),
});
export type ConfessionDetailDto = z.infer<typeof confessionDetailDtoSchema>;

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(500, 'Comment must be 500 characters or fewer'),
  parentId: z.string().uuid().nullable().optional(),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const toggleTargetReactionSchema = z.object({
  targetType: z.enum(['message', 'confession', 'comment']),
  targetId: z.string(),
  emoji: allowedEmojiSchema,
});
export type ToggleTargetReactionInput = z.infer<typeof toggleTargetReactionSchema>;

export const modRejectSchema = z.object({
  reason: z.string().trim().min(1, 'Reason required').max(300),
});
export type ModRejectInput = z.infer<typeof modRejectSchema>;