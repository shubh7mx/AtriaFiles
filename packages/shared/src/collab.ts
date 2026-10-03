import { z } from 'zod';

export const createCollabPostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(140, 'Title must be 140 characters or fewer'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(3000, 'Description must be 3000 characters or fewer'),
  tags: z
    .array(
      z
        .string()
        .trim()
        .regex(/^[a-zA-Z0-9_.-]+$/, 'Tags can only contain letters, numbers, dots, and dashes')
        .max(24, 'Tag length max 24 chars'),
    )
    .max(5, 'Maximum 5 tags allowed')
    .default([]),
  spotsTotal: z
    .number()
    .int('Spots must be an integer')
    .min(1, 'Spots must be at least 1')
    .max(10, 'Spots cannot exceed 10')
    .default(4),
});
export type CreateCollabPostInput = z.infer<typeof createCollabPostSchema>;

export const collabMemberDtoSchema = z.object({
  userId: z.string().uuid().optional(), // omitted in public views if needed, or included for client checks
  handle: z.string(),
  avatarSeed: z.number(),
  joinedAt: z.string(),
});
export type CollabMemberDto = z.infer<typeof collabMemberDtoSchema>;

export const collabPostDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  spotsTotal: z.number(),
  spotsTaken: z.number(),
  status: z.enum(['open', 'full', 'closed']),
  threadRoomId: z.string().uuid().nullable(),
  threadRoomSlug: z.string().nullable(),
  isOwner: z.boolean(),
  isMember: z.boolean(),
  ownerHandle: z.string(),
  ownerAvatarSeed: z.number(),
  members: z.array(collabMemberDtoSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CollabPostDto = z.infer<typeof collabPostDtoSchema>;

export const collabListResponseSchema = z.object({
  ok: z.boolean(),
  posts: z.array(collabPostDtoSchema),
  nextCursor: z.string().nullable().optional(),
  hasMore: z.boolean(),
});
export type CollabListResponse = z.infer<typeof collabListResponseSchema>;
