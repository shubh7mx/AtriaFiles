import { z } from 'zod';

export const sendPairRequestSchema = z.object({
  targetHandle: z.string().trim().min(2).max(32),
  sourceRoomId: z.string().uuid().optional(),
  sourceMessageId: z.string().optional(),
  initialMessage: z.string().trim().max(300).optional(),
});
export type SendPairRequestInput = z.infer<typeof sendPairRequestSchema>;

export const pairRequestDtoSchema = z.object({
  id: z.string().uuid(),
  senderHandle: z.string(),
  senderAvatarConfig: z.any().optional(),
  senderRole: z.string(),
  sourceRoomSlug: z.string().nullable().optional(),
  sourceMessageSnippet: z.string().nullable().optional(),
  status: z.enum(['pending', 'accepted', 'declined', 'cancelled', 'expired']),
  createdAt: z.string(),
});
export type PairRequestDto = z.infer<typeof pairRequestDtoSchema>;

export const pairDtoSchema = z.object({
  threadId: z.string().uuid(),
  pairedUserHandle: z.string(),
  pairedUserAvatarConfig: z.any().optional(),
  pairedUserRole: z.string(),
  pairedUserAffiliation: z.string().optional(),
  isOnline: z.boolean().default(false),
  lastMessageSnippet: z.string().nullable().optional(),
  lastMessageAt: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type PairDto = z.infer<typeof pairDtoSchema>;
