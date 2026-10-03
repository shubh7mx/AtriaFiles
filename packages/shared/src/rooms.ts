import { z } from 'zod';
import { roomTypeSchema } from './chat.js';

export const createAdminRoomSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug must be at least 2 characters')
    .max(64)
    .regex(/^[a-z0-9_-]+$/, 'Slug can only contain lowercase letters, numbers, hyphens, and underscores'),
  description: z.string().trim().max(500).default(''),
  type: roomTypeSchema.default('chat'),
  isLocked: z.boolean().default(false),
  iconName: z.string().trim().max(32).default('MessageSquare'),
  category: z.enum(['social', 'campus', 'requested', 'private']).default('campus'),
  pinnedMessage: z.string().trim().max(1000).optional(),
  rulesBlurb: z.string().trim().max(1000).optional(),
});
export type CreateAdminRoomInput = z.infer<typeof createAdminRoomSchema>;

export const updateAdminRoomSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  isLocked: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  iconName: z.string().trim().max(32).optional(),
  category: z.enum(['social', 'campus', 'requested', 'private']).optional(),
  pinnedMessage: z.string().trim().max(1000).optional(),
  rulesBlurb: z.string().trim().max(1000).optional(),
});
export type UpdateAdminRoomInput = z.infer<typeof updateAdminRoomSchema>;

export const createRoomRequestSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(80),
  purpose: z.string().trim().min(5, 'Purpose must be at least 5 characters').max(500),
  whyNeeded: z.string().trim().min(10, 'Explanation must be at least 10 characters').max(1000),
});
export type CreateRoomRequestInput = z.infer<typeof createRoomRequestSchema>;

export const roomRequestDtoSchema = z.object({
  id: z.string().uuid(),
  requesterId: z.string().uuid().optional(),
  name: z.string(),
  purpose: z.string(),
  whyNeeded: z.string().optional(),
  status: z.enum(['pending', 'approved', 'rejected']),
  decisionNote: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type RoomRequestDto = z.infer<typeof roomRequestDtoSchema>;

export const approveRoomRequestSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9_-]+$/, 'Valid slug required')
    .optional(),
  description: z.string().trim().max(500).optional(),
  pinnedWelcomeMessage: z.string().trim().max(1000).optional(),
  rulesBlurb: z.string().trim().max(1000).optional(),
});
export type ApproveRoomRequestInput = z.infer<typeof approveRoomRequestSchema>;

export const rejectRoomRequestSchema = z.object({
  reason: z.string().trim().min(1, 'Reason is required').max(300),
});
export type RejectRoomRequestInput = z.infer<typeof rejectRoomRequestSchema>;
