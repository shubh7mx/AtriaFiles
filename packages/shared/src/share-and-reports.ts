import { z } from 'zod';

export const shareCardOptionsSchema = z.object({
  template: z.enum(['dossier', 'redacted', 'minimal']).default('redacted'),
  size: z.enum(['4:5', '1:1', '9:16']).default('4:5'),
  showCounts: z.boolean().default(true),
});
export type ShareCardOptions = z.infer<typeof shareCardOptionsSchema>;

export const userStatCardOptionsSchema = z.object({
  template: z.enum(['dossier', 'redacted', 'minimal']).default('dossier'),
  size: z.enum(['4:5', '1:1', '9:16']).default('4:5'),
  showAvatar: z.boolean().default(true),
  showHandle: z.boolean().default(true),
  showTier: z.boolean().default(true),
  showKarma: z.boolean().default(true),
  showDaysActive: z.boolean().default(true),
  showMessagesSent: z.boolean().default(false),
  showReactionsReceived: z.boolean().default(false),
  showStreak: z.boolean().default(false),
  showTopPercent: z.boolean().default(false),
});
export type UserStatCardOptions = z.infer<typeof userStatCardOptionsSchema>;

export const unifiedReportInputSchema = z.object({
  targetType: z.enum(['message', 'confession', 'comment', 'collab', 'dm_message', 'profile', 'room', 'avatar']),
  targetId: z.string().min(1),
  reason: z.enum([
    'harassment',
    'doxxing',
    'sexual',
    'hate',
    'violence',
    'self_harm',
    'spam',
    'impersonation',
    'offensive_name_or_avatar',
    'other',
  ]),
  details: z.string().max(300).optional(),
  blockUser: z.boolean().default(false),
});
export type UnifiedReportInput = z.infer<typeof unifiedReportInputSchema>;

export const submitAppealInputSchema = z.object({
  reportId: z.string(),
  reason: z.string().min(5).max(500),
});
export type SubmitAppealInput = z.infer<typeof submitAppealInputSchema>;
