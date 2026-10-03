import { z } from 'zod';

export const notificationDtoSchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  payload: z.record(z.string(), z.any()),
  readAt: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type NotificationDto = z.infer<typeof notificationDtoSchema>;

export const notificationsListResponseSchema = z.object({
  ok: z.boolean(),
  notifications: z.array(notificationDtoSchema),
  unreadCount: z.number(),
});
export type NotificationsListResponse = z.infer<typeof notificationsListResponseSchema>;

export const dailyPromptDtoSchema = z.object({
  id: z.string(),
  question: z.string(),
  scheduledDate: z.string(),
  targetRoomSlug: z.string().default('general'),
  createdAt: z.string(),
});
export type DailyPromptDto = z.infer<typeof dailyPromptDtoSchema>;

export const setDailyPromptInputSchema = z.object({
  question: z.string().trim().min(5).max(300),
  scheduledDate: z.string().optional(),
  targetRoomSlug: z.string().trim().default('general'),
});
export type SetDailyPromptInput = z.infer<typeof setDailyPromptInputSchema>;

export const userPreferencesSchema = z.object({
  quietHoursEnabled: z.boolean().default(false),
  quietHoursStart: z.string().default('22:00'), // e.g. "22:00"
  quietHoursEnd: z.string().default('08:00'),   // e.g. "08:00"
  mutedRoomSlugs: z.array(z.string()).default([]),
  pushEnabled: z.boolean().default(false),
  pushSubscription: z.record(z.string(), z.any()).nullable().optional(),
});
export type UserPreferences = z.infer<typeof userPreferencesSchema>;

export const webPushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string(),
    auth: z.string(),
  }),
});
export type WebPushSubscription = z.infer<typeof webPushSubscriptionSchema>;
