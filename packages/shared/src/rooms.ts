import { z } from 'zod';
import { roomTypeSchema } from './chat.js';

export const roomConfigSchema = z.object({
  slowModeSeconds: z.number().min(0).max(3600).default(0),
  burstLimit: z.number().min(1).max(50).default(5),
  maxLength: z.number().min(10).max(5000).default(1000),
  allowReplies: z.boolean().default(true),
  allowReactions: z.boolean().default(true),
  editWindowMinutes: z.number().min(0).max(1440).default(5),
  allowDeleteOwn: z.boolean().default(true),
  retentionDays: z.number().min(1).max(3650).default(90),
  requiresApproval: z.boolean().default(false),
  publishDelayMinutesRange: z.tuple([z.number().min(0), z.number().min(0)]).default([10, 90]),
  categories: z.array(z.string()).default([]),
  linkPolicy: z.enum(['allow', 'min_age_24h', 'disallow']).default('min_age_24h'),
  nameFilterMode: z.enum(['none', 'flag_review', 'hard_block']).default('flag_review'),
  minAccountAgeHours: z.number().min(0).default(0),
  dailyPostLimit: z.number().min(0).default(0), // 0 = unlimited
  dailyCommentLimit: z.number().min(0).default(0), // 0 = unlimited
  showTags: z.boolean().default(true),
  allowedAffiliations: z.array(z.enum(['student', 'faculty', 'staff', 'alumni', 'pending'])).default(['student', 'faculty', 'staff', 'alumni']),
  karmaEligible: z.boolean().default(true),
  voteMode: z.enum(['none', 'reactions', 'upvote_only']).default('reactions'),
  joinMode: z.enum(['auto', 'instant', 'approval_required']).default('auto'),
});

export type RoomConfig = z.infer<typeof roomConfigSchema>;

export const DEFAULT_ROOM_CONFIGS: Record<string, RoomConfig> = {
  general: {
    slowModeSeconds: 2,
    burstLimit: 5,
    maxLength: 1000,
    allowReplies: true,
    allowReactions: true,
    editWindowMinutes: 5,
    allowDeleteOwn: true,
    retentionDays: 90,
    requiresApproval: false,
    publishDelayMinutesRange: [0, 0],
    categories: [],
    linkPolicy: 'min_age_24h',
    nameFilterMode: 'hard_block',
    minAccountAgeHours: 0,
    dailyPostLimit: 0,
    dailyCommentLimit: 0,
    showTags: true,
    allowedAffiliations: ['student', 'faculty', 'staff', 'alumni'],
    karmaEligible: true,
    voteMode: 'reactions',
    joinMode: 'auto',
  },
  brutal: {
    slowModeSeconds: 0,
    burstLimit: 1,
    maxLength: 1500,
    allowReplies: true,
    allowReactions: false,
    editWindowMinutes: 0,
    allowDeleteOwn: true,
    retentionDays: 180,
    requiresApproval: false,
    publishDelayMinutesRange: [0, 0],
    categories: [
      'Academics',
      'Teaching and courses',
      'Exams and evaluation',
      'Hostel',
      'Canteen',
      'Transport',
      'Infrastructure and Wi-Fi',
      'Administration and fees',
      'Events and clubs',
      'Placements',
      'Other',
    ],
    linkPolicy: 'disallow',
    nameFilterMode: 'hard_block',
    minAccountAgeHours: 24,
    dailyPostLimit: 2,
    dailyCommentLimit: 20,
    showTags: false,
    allowedAffiliations: ['student', 'alumni'],
    karmaEligible: false,
    voteMode: 'upvote_only',
    joinMode: 'auto',
  },
  confessions: {
    slowModeSeconds: 0,
    burstLimit: 1,
    maxLength: 1500,
    allowReplies: true,
    allowReactions: true,
    editWindowMinutes: 0,
    allowDeleteOwn: true,
    retentionDays: 365,
    requiresApproval: true,
    publishDelayMinutesRange: [10, 90],
    categories: ['Funny', 'Crush', 'Vent', 'Wholesome', 'Other'],
    linkPolicy: 'disallow',
    nameFilterMode: 'flag_review',
    minAccountAgeHours: 24,
    dailyPostLimit: 3,
    dailyCommentLimit: 0,
    showTags: false,
    allowedAffiliations: ['student', 'alumni'],
    karmaEligible: false,
    voteMode: 'reactions',
    joinMode: 'auto',
  },
  collab: {
    slowModeSeconds: 0,
    burstLimit: 2,
    maxLength: 1000,
    allowReplies: true,
    allowReactions: false,
    editWindowMinutes: 15,
    allowDeleteOwn: true,
    retentionDays: 180,
    requiresApproval: false,
    publishDelayMinutesRange: [0, 0],
    categories: ['Hackathon', 'Study group', 'Side project', 'Research', 'Startup', 'Club or event', 'Other'],
    linkPolicy: 'allow',
    nameFilterMode: 'hard_block',
    minAccountAgeHours: 24,
    dailyPostLimit: 2,
    dailyCommentLimit: 0,
    showTags: true,
    allowedAffiliations: ['student', 'faculty', 'staff', 'alumni'],
    karmaEligible: true,
    voteMode: 'none',
    joinMode: 'instant',
  },
};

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
  config: roomConfigSchema.optional(),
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
  config: roomConfigSchema.optional(),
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
  category: z.enum(['social', 'campus', 'requested', 'private']).default('campus'),
});
export type ApproveRoomRequestInput = z.infer<typeof approveRoomRequestSchema>;

export const rejectRoomRequestSchema = z.object({
  reason: z.string().trim().max(1000).optional(),
  decisionNote: z.string().trim().max(1000).optional(),
});
export type RejectRoomRequestInput = z.infer<typeof rejectRoomRequestSchema>;
