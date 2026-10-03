import { z } from 'zod';

export const STAGE_CATEGORIES = [
  'Study session',
  'Career and placements',
  'Tech talk',
  'Q&A',
  'Hangout',
  'Club event',
  'Other',
] as const;
export type StageCategory = typeof STAGE_CATEGORIES[number];

export const stageStatusSchema = z.enum([
  'draft',
  'pending_review',
  'changes_requested',
  'approved',
  'live',
  'ended',
  'cancelled',
  'rejected',
  'expired',
]);
export type StageStatus = z.infer<typeof stageStatusSchema>;

export const requestStageSchema = z.object({
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(500).default(''),
  category: z.enum(STAGE_CATEGORIES),
  startsAt: z.string().datetime(),
  durationMinutes: z.number().int().min(15).max(120).default(60),
  expectedSize: z.number().int().min(5).max(500).default(20),
  maxSpeakers: z.number().int().min(2).max(12).default(8),
  allowQuestions: z.boolean().default(true),
  proposedModeratorHandles: z.array(z.string().trim()).max(3).default([]),
  rulesAcknowledged: z.boolean().refine((val) => val === true, {
    message: 'You must acknowledge the stage safety rules',
  }),
});
export type RequestStageInput = z.infer<typeof requestStageSchema>;

export const reviewStageSchema = z.object({
  action: z.enum(['approve', 'request_changes', 'reject']),
  adjustedStartsAt: z.string().datetime().optional(),
  adminNote: z.string().trim().max(1000).optional(),
  facultyAllowed: z.boolean().default(true),
});
export type ReviewStageInput = z.infer<typeof reviewStageSchema>;

export const submitQuestionSchema = z.object({
  body: z.string().trim().min(5).max(200),
  showHandle: z.boolean().default(false),
});
export type SubmitQuestionInput = z.infer<typeof submitQuestionSchema>;

export const stageDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  startsAt: z.string(),
  durationMinutes: z.number(),
  expectedSize: z.number(),
  maxSpeakers: z.number(),
  allowQuestions: z.boolean(),
  facultyAllowed: z.boolean(),
  status: stageStatusSchema,
  hostHandle: z.string(),
  hostAvatarConfig: z.any().optional(),
  speakerCount: z.number(),
  peakListeners: z.number(),
  hasReminder: z.boolean().default(false),
  userRole: z.enum(['host', 'moderator', 'speaker', 'listener', 'none']).default('none'),
  handRaised: z.boolean().default(false),
  createdAt: z.string(),
});
export type StageDto = z.infer<typeof stageDtoSchema>;
