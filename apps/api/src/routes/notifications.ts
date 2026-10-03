import { Hono } from 'hono';
import {
  userPreferencesSchema,
  setDailyPromptInputSchema,
  type NotificationDto,
  type DailyPromptDto,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  notifications,
  settings,
  rooms,
  roomReads,
  messages,
} from '../db/schema/index.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';
import { eq, and, desc, sql } from 'drizzle-orm';
import { sendUserWebPush } from '../lib/push-sender.js';

export const notificationsRouter = new Hono<AppEnv>();

notificationsRouter.use('*', requireAuth);

/**
 * GET /api/notifications
 * Lists student's notifications (paginated) + unread count.
 */
notificationsRouter.get('/', async (c) => {
  const user = c.get('user')!;

  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(40);

  const [unreadCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), sql`${notifications.readAt} IS NULL`));

  const dtos: NotificationDto[] = rows.map((r) => ({
    id: r.id,
    type: r.type,
    payload: (r.payload as Record<string, any>) || {},
    readAt: r.readAt ? r.readAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));

  return c.json({
    ok: true,
    notifications: dtos,
    unreadCount: unreadCountRow?.count || 0,
  });
});

/**
 * POST /api/notifications/mark-read
 * Marks all or specific notification as read.
 */
notificationsRouter.post('/mark-read', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  if (body.id) {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, body.id), eq(notifications.userId, user.id)));
  } else {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), sql`${notifications.readAt} IS NULL`));
  }

  return c.json({ ok: true, message: 'Notifications marked as read' });
});

/**
 * DELETE /api/notifications/:id
 * Delete a single notification.
 */
notificationsRouter.delete('/:id', async (c) => {
  const user = c.get('user')!;
  const id = c.req.param('id');

  await db
    .delete(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));

  return c.json({ ok: true, message: 'Notification deleted' });
});

/**
 * POST /api/notifications/rooms/:slug/read
 * Updates user's room_reads pointer to latest message when entering room.
 */
notificationsRouter.post('/rooms/:slug/read', async (c) => {
  const user = c.get('user')!;
  const slug = c.req.param('slug');

  const [room] = await db.select().from(rooms).where(eq(rooms.slug, slug)).limit(1);
  if (!room) return c.json({ ok: false, error: 'Room not found' }, 404);

  const [latestMsg] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(eq(messages.roomId, room.id))
    .orderBy(desc(messages.id))
    .limit(1);

  if (latestMsg) {
    await db
      .insert(roomReads)
      .values({
        userId: user.id,
        roomId: room.id,
        lastReadMessageId: latestMsg.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [roomReads.userId, roomReads.roomId],
        set: {
          lastReadMessageId: latestMsg.id,
          updatedAt: new Date(),
        },
      });
  }

  return c.json({ ok: true });
});

/**
 * GET /api/notifications/preferences
 * Returns quiet hours, muted rooms, and push notification status.
 */
notificationsRouter.get('/preferences', async (c) => {
  const user = c.get('user')!;

  const [prefRow] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, `user_prefs:${user.id}`))
    .limit(1);

  const defaultPrefs = {
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '08:00',
    mutedRoomSlugs: [],
    pushEnabled: false,
    pushSubscription: null,
  };

  const prefs = prefRow?.value ? { ...defaultPrefs, ...(prefRow.value as object) } : defaultPrefs;

  return c.json({ ok: true, preferences: prefs });
});

/**
 * POST /api/notifications/preferences
 * Updates quiet hours, muted rooms, and push subscription.
 */
notificationsRouter.post('/preferences', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = userPreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid preferences' }, 400);
  }

  await db
    .insert(settings)
    .values({
      key: `user_prefs:${user.id}`,
      value: parsed.data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: parsed.data,
        updatedAt: new Date(),
      },
    });

  return c.json({ ok: true, message: 'Preferences updated.' });
});

/**
 * POST /api/notifications/test-push
 * Triggers a test push notification to verify device receipt.
 */
notificationsRouter.post('/test-push', async (c) => {
  const user = c.get('user')!;
  const sent = await sendUserWebPush(
    user.id,
    'AtriaFiles Campus',
    'Test push received successfully! Your notifications are configured.',
    '/me',
  );

  return c.json({
    ok: true,
    sent,
    message: sent ? 'Test push dispatched.' : 'Push notification skipped (disabled, quiet hours, or unconfigured).',
  });
});

// ---------------------------------------------------------------------------
// Daily Prompt Endpoints
// ---------------------------------------------------------------------------
export const dailyPromptRouter = new Hono<AppEnv>();

/**
 * GET /api/daily-prompt/today & GET /api/daily-prompt/current
 * Returns currently active daily question scheduled for today.
 */
dailyPromptRouter.get('/today', async (c) => {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [promptRow] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, `daily_prompt:${todayStr}`))
    .limit(1);

  let currentPrompt: DailyPromptDto | null = null;

  if (promptRow && promptRow.value) {
    const val = promptRow.value as any;
    currentPrompt = {
      id: promptRow.key,
      question: val.question,
      scheduledDate: todayStr,
      targetRoomSlug: val.targetRoomSlug || 'general',
      createdAt: promptRow.updatedAt.toISOString(),
    };
  } else {
    // Default campus daily icebreaker
    currentPrompt = {
      id: 'default',
      question: 'What is one thing about campus you wish more people knew?',
      scheduledDate: todayStr,
      targetRoomSlug: 'general',
      createdAt: new Date().toISOString(),
    };
  }

  return c.json({ ok: true, prompt: currentPrompt });
});

dailyPromptRouter.get('/current', async (c) => {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [promptRow] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, `daily_prompt:${todayStr}`))
    .limit(1);

  let currentPrompt: DailyPromptDto | null = null;

  if (promptRow && promptRow.value) {
    const val = promptRow.value as any;
    currentPrompt = {
      id: promptRow.key,
      question: val.question,
      scheduledDate: todayStr,
      targetRoomSlug: val.targetRoomSlug || 'general',
      createdAt: promptRow.updatedAt.toISOString(),
    };
  } else {
    // Default campus daily icebreaker
    currentPrompt = {
      id: 'default',
      question: 'What is one thing about campus you wish more people knew?',
      scheduledDate: todayStr,
      targetRoomSlug: 'general',
      createdAt: new Date().toISOString(),
    };
  }

  return c.json({ ok: true, prompt: currentPrompt });
});

/**
 * POST /api/daily-prompt
 * Admin schedules or updates daily prompt for a specific date.
 */
dailyPromptRouter.post('/', requireAuth, requireRole(['admin']), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = setDailyPromptInputSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid daily prompt input' }, 400);
  }

  const { question, scheduledDate, targetRoomSlug } = parsed.data;
  const dateKey = scheduledDate || new Date().toISOString().slice(0, 10);

  await db
    .insert(settings)
    .values({
      key: `daily_prompt:${dateKey}`,
      value: {
        question,
        targetRoomSlug,
      },
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: { question, targetRoomSlug },
        updatedAt: new Date(),
      },
    });

  return c.json({
    ok: true,
    message: `Daily prompt scheduled for ${dateKey}`,
  });
});
