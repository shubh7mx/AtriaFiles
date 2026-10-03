import { z } from 'zod';
import { avatarConfigSchema } from './avatar/index.js';

export const updateAvatarSchema = z.object({
  avatarConfig: avatarConfigSchema,
});
export type UpdateAvatarInput = z.infer<typeof updateAvatarSchema>;

// ---------------------------------------------------------------------------
// 1. Privacy Settings Schemas
// ---------------------------------------------------------------------------
export const privacySettingsSchema = z.object({
  profileVisibility: z.enum(['everyone', 'hidden']).default('everyone'),
  showKarma: z.boolean().default(true),
  showStats: z.boolean().default(true),
  showBadges: z.boolean().default(true),
  showActiveRooms: z.boolean().default(false),
  showOnlineStatus: z.boolean().default(false),
  allowDmRequests: z.enum(['everyone', 'nobody']).default('everyone'),
  hideNotificationPreviews: z.boolean().default(false),
});

export type PrivacySettingsDto = z.infer<typeof privacySettingsSchema>;

// ---------------------------------------------------------------------------
// 2. User Stats & Streak Schemas
// ---------------------------------------------------------------------------
export const userStatsSchema = z.object({
  karma: z.number().int().default(0),
  tierName: z.string().default('Unlisted'),
  tierProgress: z.number().min(0).max(100).default(0),
  nextTierName: z.string().nullable().default('Cleared'),
  nextTierThreshold: z.number().nullable().default(50),
  messagesSent: z.number().int().default(0),
  commentsSent: z.number().int().default(0),
  reactionsReceived: z.number().int().default(0),
  reactionsGiven: z.number().int().default(0),
  confessionReactionsReceived: z.number().int().default(0), // PRIVATE ONLY
  projectsStarted: z.number().int().default(0),
  projectsJoined: z.number().int().default(0),
  daysActive: z.number().int().default(1),
  currentStreak: z.number().int().default(1),
  longestStreak: z.number().int().default(1),
  karmaHistory30Days: z.array(z.number().int()).default([]), // 30 values for sparkline
  activityHeatmap12Weeks: z.array(
    z.object({
      date: z.string(), // YYYY-MM-DD
      count: z.number().int(),
      level: z.number().int().min(0).max(4), // 0 to 4 intensity
    }),
  ).default([]),
});

export type UserStatsDto = z.infer<typeof userStatsSchema>;

// ---------------------------------------------------------------------------
// 3. Badges System
// ---------------------------------------------------------------------------
export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export const ATRIUM_BADGES: BadgeDefinition[] = [
  { id: 'FIRST_WORDS', name: 'First Words', description: 'Posted your first message on the network.', icon: 'MessageSquare', rarity: 'common' },
  { id: 'WEEK_STREAK', name: 'Week Streak', description: 'Active for 7 consecutive days.', icon: 'Flame', rarity: 'rare' },
  { id: 'MONTH_STREAK', name: 'Month Streak', description: 'Active for 30 consecutive days.', icon: 'Zap', rarity: 'epic' },
  { id: 'HELPER', name: 'Helper', description: 'Joined 5 community collab projects.', icon: 'Users', rarity: 'rare' },
  { id: 'PROMPT_ANSWERER', name: 'Prompt Answerer', description: 'Contributed to daily campus prompts.', icon: 'HelpCircle', rarity: 'common' },
  { id: 'FOUNDING_MEMBER', name: 'Founding Member', description: 'Among the earliest registered operatives.', icon: 'Shield', rarity: 'legendary' },
  { id: 'REPORTER', name: 'Campus Guard', description: 'Submitted 3 actioned community reports.', icon: 'Eye', rarity: 'rare' },
  { id: 'COLLABORATOR', name: 'Collaborator', description: 'Successfully finished a collab project.', icon: 'Sparkles', rarity: 'epic' },
  { id: 'NIGHT_OWL', name: 'Night Owl', description: 'Active late night between 12am - 4am.', icon: 'Moon', rarity: 'rare' },
  { id: 'OLD_TIMER', name: 'Old Timer', description: 'Operative account active for 90+ days.', icon: 'Clock', rarity: 'legendary' },
];

// ---------------------------------------------------------------------------
// 4. Public Profile DTO (Refined with Privacy Matrix)
// ---------------------------------------------------------------------------
export const publicProfileSchema = z.object({
  handle: z.string(),
  avatarConfig: avatarConfigSchema.nullable().optional(),
  avatarSeed: z.number().int().optional(),
  role: z.enum(['member', 'mod', 'admin']),
  tierTitle: z.string().default('Unlisted'),
  karma: z.number().int().nullable().optional(), // Null if hidden by user
  joinedMonthYear: z.string(), // e.g. "April 2024"
  stats: z
    .object({
      messagesSent: z.number().int(),
      reactionsReceived: z.number().int(),
      currentStreak: z.number().int(),
    })
    .nullable()
    .optional(),
  activeRooms: z.array(z.string()).default([]),
  badges: z.array(z.string()).default([]),
  messageStatus: z.enum(['allowed', 'restricted', 'blocked', 'self']),
  messageDisabledReason: z.string().nullable().optional(),
  isBlockedByYou: z.boolean().default(false),
  isMutedByYou: z.boolean().default(false),
});

export type PublicProfileDTO = z.infer<typeof publicProfileSchema>;

// ---------------------------------------------------------------------------
// 5. Handle Reroll & Candidates Schemas
// ---------------------------------------------------------------------------
export const handleCandidatesResponseSchema = z.object({
  candidates: z.array(z.string()),
  canChangeNow: z.boolean(),
  nextAvailableAt: z.string().nullable(),
  remainingGenerationsToday: z.number().int(),
});
export type HandleCandidatesResponse = z.infer<typeof handleCandidatesResponseSchema>;

export const changeHandleInputSchema = z.object({
  newHandle: z.string().min(3).max(32),
});
export type ChangeHandleInput = z.infer<typeof changeHandleInputSchema>;

// ---------------------------------------------------------------------------
// 6. Active Sessions & Account Management
// ---------------------------------------------------------------------------
export const activeSessionDtoSchema = z.object({
  id: z.string(),
  label: stringOrNullFallback(z.string()),
  isCurrent: z.boolean(),
  lastUsedAt: z.string(),
  createdAt: z.string(),
});
function stringOrNullFallback<T extends z.ZodTypeAny>(schema: T) {
  return schema.nullable().optional();
}
export type ActiveSessionDto = z.infer<typeof activeSessionDtoSchema>;

export const dataExportStatusSchema = z.object({
  id: z.string(),
  status: z.enum(['pending', 'ready', 'failed']),
  downloadUrl: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type DataExportStatus = z.infer<typeof dataExportStatusSchema>;
