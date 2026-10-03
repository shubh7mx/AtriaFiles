import { z } from 'zod';

export const reportReasonSchema = z.enum([
  'harassment',
  'names/doxxing',
  'sexual',
  'hate',
  'spam',
  'self-harm',
  'other',
]);
export type ReportReason = z.infer<typeof reportReasonSchema>;

export const reportTargetTypeSchema = z.enum([
  'message',
  'confession',
  'comment',
  'collab_post',
]);
export type ReportTargetType = z.infer<typeof reportTargetTypeSchema>;

export const createReportSchema = z.object({
  targetType: reportTargetTypeSchema,
  targetId: z.string().min(1, 'Target ID is required'),
  reason: reportReasonSchema,
  note: z.string().trim().max(500).optional(),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

export const reportDtoSchema = z.object({
  id: z.string().uuid(),
  targetType: reportTargetTypeSchema,
  targetId: z.string(),
  reason: reportReasonSchema,
  note: z.string().nullable().optional(),
  status: z.enum(['open', 'actioned', 'dismissed']),
  distinctReporterCount: z.number().default(1),
  isHighPriority: z.boolean().default(false), // true if self-harm
  targetPreview: z.string().nullable().optional(),
  targetStatus: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type ReportDto = z.infer<typeof reportDtoSchema>;

export const modActionAuditDtoSchema = z.object({
  id: z.string().uuid(),
  actorHandle: z.string(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  note: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type ModActionAuditDto = z.infer<typeof modActionAuditDtoSchema>;

export const protectedTermDtoSchema = z.object({
  id: z.string().uuid(),
  term: z.string(),
  kind: z.enum(['name', 'banned_word']),
  addedByHandle: z.string().optional(),
  createdAt: z.string(),
});
export type ProtectedTermDto = z.infer<typeof protectedTermDtoSchema>;

export const createProtectedTermSchema = z.object({
  term: z.string().trim().min(2, 'Term must be at least 2 characters').max(128),
  kind: z.enum(['name', 'banned_word']),
});
export type CreateProtectedTermInput = z.infer<typeof createProtectedTermSchema>;

export const modUserDtoSchema = z.object({
  id: z.string().uuid(),
  handle: z.string(),
  avatarSeed: z.number(),
  role: z.enum(['member', 'mod', 'admin']),
  status: z.enum(['active', 'shadow_banned', 'banned']),
  mutedUntil: z.string().nullable().optional(),
  createdAt: z.string(),
  lastSeenAt: z.string().nullable().optional(),
  postCount: z.number().optional(),
  reportCount: z.number().optional(),
});
export type ModUserDto = z.infer<typeof modUserDtoSchema>;

export const safetyHelplineSchema = z.object({
  campusCounselorContact: z.string(),
  campusCounselorEmail: z.string(),
  nationalHelplineName: z.string(),
  nationalHelplineNumber: z.string(),
  supportMessage: z.string(),
});
export type SafetyHelplineConfig = z.infer<typeof safetyHelplineSchema>;
