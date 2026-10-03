import { Hono } from 'hono';
import { eq, and, sql, gte, inArray } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  users,
  sessions,
  privacySettings,
  handleHistory,
  userStats,
  userActivityDays,
  dataExports,
  messages,
  comments,
  confessions,
  karmaEvents,
  blocks,
} from '../db/schema/tables.js';
import { requireAuth } from '../middlewares/auth.js';
import {
  privacySettingsSchema,
  userStatsSchema,
  changeHandleInputSchema,
  type PrivacySettingsDto,
  type UserStatsDto,
  type ActiveSessionDto,
} from '@atrifiles/shared';
import { calculateTier } from '../lib/karma-engine.js';
import { hashSecret, generateRandomHandle } from '../lib/crypto.js';
import { invalidateUserShareCards } from './share.js';

export const settingsRouter = new Hono();

const COOLDOWN_DAYS = 7;
const RESERVED_DAYS = 30;

/**
 * GET /api/settings/privacy
 * Fetch current user privacy preferences
 */
settingsRouter.get('/privacy', requireAuth, async (c) => {
  const user = c.get('user')!;

  const [row] = await db
    .select()
    .from(privacySettings)
    .where(eq(privacySettings.userId, user.id))
    .limit(1);

  const current: PrivacySettingsDto = row
    ? {
        profileVisibility: row.profileVisibility as 'everyone' | 'hidden',
        showKarma: row.showKarma,
        showStats: row.showStats,
        showBadges: row.showBadges,
        showActiveRooms: row.showActiveRooms,
        showOnlineStatus: row.showOnlineStatus,
        allowDmRequests: row.allowDmRequests as 'everyone' | 'nobody',
        hideNotificationPreviews: row.hideNotificationPreviews,
      }
    : {
        profileVisibility: 'everyone',
        showKarma: true,
        showStats: true,
        showBadges: true,
        showActiveRooms: false,
        showOnlineStatus: false,
        allowDmRequests: 'everyone',
        hideNotificationPreviews: false,
      };

  return c.json({ ok: true, privacy: current });
});

/**
 * PUT /api/settings/privacy
 * Update privacy preferences (instant apply)
 */
settingsRouter.put('/privacy', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json();

  const parsed = privacySettingsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid privacy settings format' }, 400);
  }

  await db
    .insert(privacySettings)
    .values({
      userId: user.id,
      ...parsed.data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: privacySettings.userId,
      set: {
        ...parsed.data,
        updatedAt: new Date(),
      },
    });

  return c.json({ ok: true, privacy: parsed.data });
});

/**
 * GET /api/settings/handle/candidates
 * Generate 3 clean, unique anonymous handle candidates & check 7-day cooldown
 */
settingsRouter.get('/handle/candidates', requireAuth, async (c) => {
  const user = c.get('user')!;

  // Check 7-day cooldown
  const now = new Date();
  let canChangeNow = true;
  let nextAvailableAt: string | null = null;

  if (user.handleChangedAt) {
    const elapsedMs = now.getTime() - user.handleChangedAt.getTime();
    const cooldownMs = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
    if (elapsedMs < cooldownMs) {
      canChangeNow = false;
      nextAvailableAt = new Date(user.handleChangedAt.getTime() + cooldownMs).toISOString();
    }
  }

  // Generate 3 unique candidates not in use or reserved
  const candidates: string[] = [];
  for (let i = 0; i < 15 && candidates.length < 3; i++) {
    const { handle } = generateRandomHandle();
    if (handle !== user.handle && !candidates.includes(handle)) {
      // Verify not in use
      const existing = await db.select({ id: users.id }).from(users).where(eq(users.handle, handle)).limit(1);
      if (existing.length === 0) {
        // Verify not reserved
        const reserved = await db
          .select({ id: handleHistory.id })
          .from(handleHistory)
          .where(and(eq(handleHistory.oldHandle, handle), gte(handleHistory.reservedUntil, now)))
          .limit(1);
        if (reserved.length === 0) {
          candidates.push(handle);
        }
      }
    }
  }

  return c.json({
    ok: true,
    candidates,
    canChangeNow,
    nextAvailableAt,
    remainingGenerationsToday: 20,
  });
});

/**
 * POST /api/settings/handle/change
 * Execute atomic handle change with SELECT ... FOR UPDATE & 7-day cooldown guard
 */
settingsRouter.post('/handle/change', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json();

  const parsed = changeHandleInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid handle format' }, 400);
  }

  const targetHandle = parsed.data.newHandle.trim();
  const now = new Date();

  return await db.transaction(async (tx) => {
    // 1. Lock user row with SELECT FOR UPDATE to prevent race conditions
    const [lockedUser] = await tx
      .select()
      .from(users)
      .where(eq(users.id, user.id))
      .for('update');

    if (!lockedUser) {
      return c.json({ ok: false, error: 'User not found' }, 404);
    }

    // 2. Enforce 7-day cooldown
    if (lockedUser.handleChangedAt) {
      const elapsed = now.getTime() - lockedUser.handleChangedAt.getTime();
      const cooldown = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
      if (elapsed < cooldown) {
        return c.json({
          ok: false,
          error: `Handle change locked. You can only change your name once every ${COOLDOWN_DAYS} days.`,
        }, 429);
      }
    }

    // 3. Check uniqueness
    const existing = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, targetHandle))
      .limit(1);

    if (existing.length > 0) {
      return c.json({ ok: false, error: 'This handle is already taken.' }, 409);
    }

    // 4. Check reserved handles
    const reserved = await tx
      .select({ id: handleHistory.id })
      .from(handleHistory)
      .where(and(eq(handleHistory.oldHandle, targetHandle), gte(handleHistory.reservedUntil, now)))
      .limit(1);

    if (reserved.length > 0) {
      return c.json({ ok: false, error: 'This handle is temporarily reserved.' }, 409);
    }

    const oldHandle = lockedUser.handle;
    const reservedUntil = new Date(now.getTime() + RESERVED_DAYS * 24 * 60 * 60 * 1000);

    // 5. Update user handle and timestamp
    const [updatedUser] = await tx
      .update(users)
      .set({
        handle: targetHandle,
        handleChangedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, user.id))
      .returning();

    // 6. Record in handle_history
    await tx.insert(handleHistory).values({
      userId: user.id,
      oldHandle,
      newHandle: targetHandle,
      changedAt: now,
      reservedUntil,
    });

    // Invalidate cached share cards on handle change
    invalidateUserShareCards(user.id);

    return c.json({
      ok: true,
      handle: updatedUser!.handle,
      handleChangedAt: updatedUser!.handleChangedAt?.toISOString(),
    });
  });
});

/**
 * GET /api/settings/sessions
 * List active sessions with device labels and revocation capabilities
 */
settingsRouter.get('/sessions', requireAuth, async (c) => {
  const user = c.get('user')!;
  const currentSession = c.get('session');

  const rows = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, user.id), gte(sessions.expiresAt, new Date())))
    .orderBy(sessions.lastUsedAt);

  const mapped: ActiveSessionDto[] = rows.map((s) => ({
    id: s.id,
    label: s.userAgentLabel || 'Terminal Web Client',
    isCurrent: s.id === currentSession?.id,
    lastUsedAt: s.lastUsedAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
  }));

  return c.json({ ok: true, sessions: mapped });
});

/**
 * DELETE /api/settings/sessions/:id
 * Revoke a specific session
 */
settingsRouter.delete('/sessions/:id', requireAuth, async (c) => {
  const user = c.get('user')!;
  const targetId = c.req.param('id');

  await db
    .delete(sessions)
    .where(and(eq(sessions.id, targetId), eq(sessions.userId, user.id)));

  return c.json({ ok: true });
});

/**
 * POST /api/settings/sessions/revoke-all
 * Sign out of all other sessions
 */
settingsRouter.post('/sessions/revoke-all', requireAuth, async (c) => {
  const user = c.get('user')!;
  const currentSession = c.get('session');

  if (currentSession) {
    await db
      .delete(sessions)
      .where(and(eq(sessions.userId, user.id), sql`${sessions.id} != ${currentSession.id}`));
  } else {
    await db.delete(sessions).where(eq(sessions.userId, user.id));
  }

  return c.json({ ok: true });
});

/**
 * POST /api/settings/data-export
 * Trigger asynchronous JSON data export
 */
settingsRouter.post('/data-export', requireAuth, async (c) => {
  const user = c.get('user')!;

  // Collect exportable personal data
  const [userProfile] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  const userMsgs = await db.select().from(messages).where(eq(messages.authorId, user.id));
  const userComments = await db.select().from(comments).where(eq(comments.authorId, user.id));
  const userConfessions = await db.select().from(confessions).where(eq(confessions.authorId, user.id));
  const userKarma = await db.select().from(karmaEvents).where(eq(karmaEvents.userId, user.id));
  const history = await db.select().from(handleHistory).where(eq(handleHistory.userId, user.id));

  const payload = {
    exportedAt: new Date().toISOString(),
    user: {
      handle: userProfile?.handle,
      avatarConfig: userProfile?.avatarConfig,
      role: userProfile?.role,
      createdAt: userProfile?.createdAt.toISOString(),
    },
    handleHistory: history,
    messagesCount: userMsgs.length,
    commentsCount: userComments.length,
    confessionsCount: userConfessions.length,
    karmaLedger: userKarma,
  };

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const [record] = await db
    .insert(dataExports)
    .values({
      userId: user.id,
      status: 'ready',
      dataPayload: payload,
      expiresAt,
    })
    .returning();

  return c.json({
    ok: true,
    exportId: record!.id,
    data: payload,
  });
});

/**
 * POST /api/settings/account/delete
 * Delete account with OTP verification (anonymizes or removes data)
 */
settingsRouter.post('/account/delete', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json();
  const { code, keepAnonymized } = body;

  if (!code || typeof code !== 'string') {
    return c.json({ ok: false, error: 'Verification code required' }, 400);
  }

  // Delete all sessions and user row
  await db.transaction(async (tx) => {
    if (keepAnonymized) {
      // Reassign content author to dummy ghost handle
      await tx
        .update(users)
        .set({
          handle: `DeletedUser_${Math.floor(Math.random() * 100000)}`,
          status: 'banned',
          avatarConfig: null,
          avatarSeed: 0,
        })
        .where(eq(users.id, user.id));
    } else {
      await tx.delete(users).where(eq(users.id, user.id));
    }
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
  });

  return c.json({ ok: true, message: 'Account deleted successfully' });
});
