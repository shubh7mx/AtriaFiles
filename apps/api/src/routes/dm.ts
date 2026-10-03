import { Hono } from 'hono';
import {
  blockUserSchema,
  type DmUnlockStatus,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  users,
  pairs,
  blocks,
  settings,
  userStats,
} from '../db/schema/index.js';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { eq, and } from 'drizzle-orm';

export const dmRouter = new Hono<AppEnv>();

dmRouter.use('*', requireAuth);

/**
 * Helper to fetch unlock requirements from settings or defaults.
 * Defaults: 7 days account age + 20 messages sent.
 */
async function getUnlockConfig(): Promise<{
  minAccountAgeDays: number;
  minMessagesSent: number;
}> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, 'dm_unlock_rules'))
    .limit(1);

  if (row?.value) {
    const val = row.value as any;
    return {
      minAccountAgeDays: val.minAccountAgeDays ?? 7,
      minMessagesSent: val.minMessagesSent ?? 20,
    };
  }

  return {
    minAccountAgeDays: 7,
    minMessagesSent: 20,
  };
}

/**
 * GET /api/dm/unlock-status
 * Checks if current user meets eligibility rules for direct conversations.
 */
dmRouter.get('/unlock-status', async (c) => {
  const user = c.get('user')!;

  const config = await getUnlockConfig();

  // 1. Account age in days
  const now = Date.now();
  const createdMs = user.createdAt.getTime();
  const accountAgeDays = Math.floor((now - createdMs) / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, config.minAccountAgeDays - accountAgeDays);

  // 2. Messages sent count from user_stats
  const [stats] = await db
    .select()
    .from(userStats)
    .where(eq(userStats.userId, user.id))
    .limit(1);

  const messagesSent = stats?.messagesSent ?? 0;
  const messagesRemaining = Math.max(0, config.minMessagesSent - messagesSent);

  const unlocked = daysRemaining === 0 && messagesRemaining === 0;

  const payload: DmUnlockStatus = {
    unlocked,
    daysRemaining,
    messagesRemaining,
    accountAgeDays,
    messagesSent,
    requiredAgeDays: config.minAccountAgeDays,
    requiredMessages: config.minMessagesSent,
  };

  return c.json({ ok: true, ...payload });
});

/**
 * POST /api/dm/block
 * Blocks a user permanently and unpairs them.
 */
dmRouter.post('/block', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = blockUserSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid block request' }, 400);
  }

  let resolvedTargetId = parsed.data.targetUserId;

  if (!resolvedTargetId && parsed.data.targetHandle) {
    const [targetU] = await db.select({ id: users.id }).from(users).where(eq(users.handle, parsed.data.targetHandle)).limit(1);
    resolvedTargetId = targetU?.id;
  }

  if (!resolvedTargetId) {
    return c.json({ ok: false, error: 'Target user not found' }, 404);
  }

  if (resolvedTargetId === user.id) {
    return c.json({ ok: false, error: 'Cannot block yourself' }, 400);
  }

  await db.transaction(async (tx) => {
    // 1. Insert block relation
    await tx
      .insert(blocks)
      .values({
        blockerId: user.id,
        blockedId: resolvedTargetId!,
      })
      .onConflictDoNothing();

    // 2. Unpair them if actively paired
    const [userLow, userHigh] = user.id < resolvedTargetId! ? [user.id, resolvedTargetId!] : [resolvedTargetId!, user.id];
    await tx
      .update(pairs)
      .set({ status: 'unpaired' })
      .where(and(eq(pairs.userLow, userLow), eq(pairs.userHigh, userHigh)));
  });

  return c.json({ ok: true, message: 'User blocked successfully' });
});

/**
 * POST /api/dm/unblock
 * Unblocks a previously blocked user.
 */
dmRouter.post('/unblock', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = blockUserSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid unblock request' }, 400);
  }

  let resolvedTargetId = parsed.data.targetUserId;

  if (!resolvedTargetId && parsed.data.targetHandle) {
    const [targetU] = await db.select({ id: users.id }).from(users).where(eq(users.handle, parsed.data.targetHandle)).limit(1);
    resolvedTargetId = targetU?.id;
  }

  if (!resolvedTargetId) {
    return c.json({ ok: false, error: 'Target user not found' }, 404);
  }

  await db
    .delete(blocks)
    .where(and(eq(blocks.blockerId, user.id), eq(blocks.blockedId, resolvedTargetId!)));

  return c.json({ ok: true, message: 'User unblocked successfully' });
});
