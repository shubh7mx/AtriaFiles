import { z } from 'zod';

export const dmUnlockStatusSchema = z.object({
  unlocked: z.boolean(),
  accountAgeDays: z.number(),
  requiredAgeDays: z.number(),
  daysRemaining: z.number(),
  messagesSent: z.number(),
  requiredMessages: z.number(),
  messagesRemaining: z.number(),
  reason: z.string().optional(),
});
export type DmUnlockStatus = z.infer<typeof dmUnlockStatusSchema>;

export const createDmRequestSchema = z.object({
  targetMessageId: z.string().optional(),
  targetHandle: z.string().optional(),
  contextSnippet: z.string().trim().max(200).optional(),
});
export type CreateDmRequestInput = z.infer<typeof createDmRequestSchema>;

export const dmRequestDtoSchema = z.object({
  id: z.string().uuid(),
  fromUserHandle: z.string(),
  fromUserAvatarSeed: z.number(),
  status: z.enum(['pending', 'accepted', 'declined', 'blocked']),
  contextSnippet: z.string().nullable().optional(),
  createdAt: z.string(),
  roomSlug: z.string().nullable().optional(),
});
export type DmRequestDto = z.infer<typeof dmRequestDtoSchema>;

export const dmConversationDtoSchema = z.object({
  roomId: z.string().uuid(),
  roomSlug: z.string(),
  otherUserHandle: z.string(),
  otherUserAvatarSeed: z.number(),
  lastMessageSnippet: z.string().nullable().optional(),
  lastMessageAt: z.string().nullable().optional(),
  unreadCount: z.number().default(0),
  isBlocked: z.boolean().default(false),
});
export type DmConversationDto = z.infer<typeof dmConversationDtoSchema>;

export const blockUserSchema = z.object({
  targetUserId: z.string().uuid().optional(),
  targetHandle: z.string().optional(),
  dmRequestId: z.string().uuid().optional(),
  roomId: z.string().uuid().optional(),
});
export type BlockUserInput = z.infer<typeof blockUserSchema>;
