import { Hono } from 'hono';
import { eq, and, or } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  users,
  blocks,
  roomMembers,
  rooms,
  privacySettings,
  userStats,
} from '../db/schema/tables.js';
import { requireAuth } from '../middlewares/auth.js';
import {
  publicProfileSchema,
  updateAvatarSchema,
  type PublicProfileDTO,
} from '@atrifiles/shared';
import { calculateTier } from '../lib/karma-engine.js';
import { validateAvatarUnlock } from '../lib/avatar-engine.js';
import { invalidateUserShareCards } from './share.js';

export const usersRouter = new Hono();

function formatMonthYear(date: Date): string {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return `${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * GET /api/users/:handle
 * Returns sanitized PublicProfileDTO through explicit mapper.
 * Strictly respects target user's privacy matrix settings.
 */
usersRouter.get('/:handle', requireAuth, async (c) => {
  const currentUser = c.get('user')!;
  const targetHandle = c.req.param('handle').trim();

  // Find target user by handle
  const [targetUser] = await db
    .select()
    .from(users)
    .where(eq(users.handle, targetHandle))
    .limit(1);

  if (!targetUser || targetUser.status === 'banned') {
    return c.json({ ok: false, error: "This profile isn't available." }, 404);
  }

  // Check blocks between currentUser and targetUser
  const existingBlock = await db
    .select()
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, currentUser.id), eq(blocks.blockedId, targetUser.id)),
        and(eq(blocks.blockerId, targetUser.id), eq(blocks.blockedId, currentUser.id)),
      ),
    )
    .limit(1);

  const isBlocked = existingBlock.length > 0;
  const isBlockedByYou = existingBlock.some((b) => b.blockerId === currentUser.id);

  if (isBlocked && targetUser.id !== currentUser.id) {
    return c.json({ ok: false, error: "This profile isn't available." }, 404);
  }

  // Fetch target user's privacy settings
  const [privacy] = await db
    .select()
    .from(privacySettings)
    .where(eq(privacySettings.userId, targetUser.id))
    .limit(1);

  const isSelf = currentUser.id === targetUser.id;
  const isViewerModOrAdmin = ['admin', 'mod'].includes(currentUser.role);
  // Hide admin/mod role badge from regular members viewing another user's profile
  const effectiveRole = isSelf || isViewerModOrAdmin ? targetUser.role : 'member';
  const isHiddenMode = privacy?.profileVisibility === 'hidden' && !isSelf;

  // Fetch target user's stats
  const [stats] = await db
    .select()
    .from(userStats)
    .where(eq(userStats.userId, targetUser.id))
    .limit(1);

  const currentKarma = stats?.karma || 0;
  const tierInfo = calculateTier(currentKarma);

  // Derive Tier Title
  let tierTitle = tierInfo.tierName;
  if (targetUser.role === 'admin') tierTitle = 'Administrator';
  else if (targetUser.role === 'mod') tierTitle = 'Moderator';

  // Fetch public active rooms (if allowed by privacy)
  let activeRooms: string[] = [];
  if (isSelf || (!isHiddenMode && (privacy?.showActiveRooms ?? false))) {
    const memberRooms = await db
      .select({ roomName: rooms.name })
      .from(roomMembers)
      .innerJoin(rooms, eq(roomMembers.roomId, rooms.id))
      .where(eq(roomMembers.userId, targetUser.id))
      .limit(5);
    activeRooms = memberRooms.map((r) => `#${r.roomName}`);
  }

  // Determine Badges (if allowed by privacy)
  let badges: string[] = [];
  if (isSelf || (!isHiddenMode && (privacy?.showBadges ?? true))) {
    badges = targetUser.role !== 'member'
      ? [targetUser.role.toUpperCase(), 'CAMPUS_VERIFIED']
      : ['CAMPUS_VERIFIED'];
    if (stats && stats.daysActive >= 7) badges.push('WEEK_STREAK');
    if (stats && stats.projectsJoined >= 5) badges.push('HELPER');
  }

  // Determine Stats (if allowed by privacy)
  let publicStats = null;
  if (isSelf || (!isHiddenMode && (privacy?.showStats ?? true))) {
    publicStats = {
      messagesSent: stats?.messagesSent || 0,
      reactionsReceived: stats?.reactionsReceived || 0,
      currentStreak: stats?.currentStreak || 1,
    };
  }

  // Construct explicit DTO mapper
  const profile: PublicProfileDTO = {
    handle: targetUser.handle,
    avatarConfig: (targetUser.avatarConfig as PublicProfileDTO['avatarConfig']) || null,
    role: effectiveRole,
    tierTitle,
    karma: isSelf || (!isHiddenMode && (privacy?.showKarma ?? true)) ? currentKarma : null,
    joinedMonthYear: formatMonthYear(targetUser.createdAt),
    stats: publicStats,
    activeRooms,
    badges,
    messageStatus: isSelf
      ? 'self'
      : isBlocked
        ? 'blocked'
        : privacy?.allowDmRequests === 'nobody'
          ? 'restricted'
          : 'allowed',
    messageDisabledReason: isBlocked
      ? 'You have blocked communication with this user'
      : privacy?.allowDmRequests === 'nobody'
        ? "This person isn't accepting messages"
        : null,
    isBlockedByYou,
    isMutedByYou: false,
  };

  const validated = publicProfileSchema.safeParse(profile);
  if (!validated.success) {
    return c.json({ ok: false, error: 'Internal serialization error' }, 500);
  }

  return c.json({ ok: true, profile: validated.data });
});

/**
 * PUT /api/users/me/avatar
 * Update custom avatar configuration (validating unlock requirements)
 */
usersRouter.put('/me/avatar', requireAuth, async (c) => {
  const currentUser = c.get('user')!;
  const body = await c.req.json();

  const parsed = updateAvatarSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid avatar configuration format' }, 400);
  }

  // Fetch user stats for unlock verification
  const [stats] = await db
    .select()
    .from(userStats)
    .where(eq(userStats.userId, currentUser.id))
    .limit(1);

  const unlockValidation = validateAvatarUnlock(parsed.data.avatarConfig, {
    karma: stats?.karma || 0,
    currentStreak: stats?.currentStreak || 1,
    badges: [],
  });

  if (!unlockValidation.ok) {
    return c.json({ ok: false, error: unlockValidation.error }, 403);
  }

  // Check avatar editing lock
  if (currentUser.avatarLockedUntil && new Date(currentUser.avatarLockedUntil) > new Date()) {
    return c.json({
      ok: false,
      error: `Avatar editing is locked until ${new Date(currentUser.avatarLockedUntil).toLocaleDateString()}`,
    }, 403);
  }

  const [updated] = await db
    .update(users)
    .set({
      avatarConfig: parsed.data.avatarConfig,
      updatedAt: new Date(),
    })
    .where(eq(users.id, currentUser.id))
    .returning();

  // Invalidate cached share cards on avatar change
  invalidateUserShareCards(currentUser.id);

  return c.json({
    ok: true,
    avatarConfig: updated!.avatarConfig,
  });
});
