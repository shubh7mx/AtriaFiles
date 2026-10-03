import { Hono } from 'hono';
import {
  createDmRequestSchema,
  blockUserSchema,
  type DmUnlockStatus,
  type DmRequestDto,
  type DmConversationDto,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  users,
  messages,
  rooms,
  roomMembers,
  dmRequests,
  blocks,
  settings,
  notifications,
} from '../db/schema/index.js';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { eq, and, or, desc, sql, gte, inArray } from 'drizzle-orm';
import crypto from 'crypto';

export const dmRouter = new Hono<AppEnv>();

dmRouter.use('*', requireAuth);

/**
 * Helper to fetch unlock requirements from settings or defaults.
 * Defaults: 7 days account age + 20 messages sent.
 */
export async function getDmUnlockConfig(): Promise<{ requiredAgeDays: number; requiredMessages: number }> {
  try {
    const [configRow] = await db.select().from(settings).where(eq(settings.key, 'dm_unlock_config')).limit(1);
    if (configRow && configRow.value) {
      const val = configRow.value as { requiredAgeDays?: number; requiredMessages?: number };
      return {
        requiredAgeDays: typeof val.requiredAgeDays === 'number' ? val.requiredAgeDays : 7,
        requiredMessages: typeof val.requiredMessages === 'number' ? val.requiredMessages : 20,
      };
    }
  } catch (_err) {
    // Fallback to default
  }
  return { requiredAgeDays: 7, requiredMessages: 20 };
}

/**
 * Helper to check whether a user meets DM unlock criteria.
 */
export async function checkUserDmUnlock(userId: string, userCreatedAt: Date): Promise<DmUnlockStatus> {
  const { requiredAgeDays, requiredMessages } = await getDmUnlockConfig();

  const accountAgeMs = Date.now() - new Date(userCreatedAt).getTime();
  const accountAgeDays = Math.max(0, accountAgeMs / (1000 * 60 * 60 * 24));

  const [msgCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages)
    .where(eq(messages.authorId, userId));

  const messagesSent = msgCount?.count || 0;

  const daysRemaining = Math.max(0, Math.ceil(requiredAgeDays - accountAgeDays));
  const messagesRemaining = Math.max(0, requiredMessages - messagesSent);

  const unlocked = daysRemaining === 0 && messagesRemaining === 0;

  let reason: string | undefined;
  if (!unlocked) {
    const parts = [];
    if (daysRemaining > 0) parts.push(`${daysRemaining} day(s) left on account age`);
    if (messagesRemaining > 0) parts.push(`${messagesRemaining} more message(s) required in public channels`);
    reason = `DMs unlock in: ${parts.join(' and ')}.`;
  }

  return {
    unlocked,
    accountAgeDays: Math.round(accountAgeDays * 10) / 10,
    requiredAgeDays,
    daysRemaining,
    messagesSent,
    requiredMessages,
    messagesRemaining,
    reason,
  };
}

/**
 * GET /api/dm/status
 * Returns current user's DM unlock status and progression.
 */
dmRouter.get('/status', async (c) => {
  const user = c.get('user')!;
  const status = await checkUserDmUnlock(user.id, user.createdAt);
  return c.json({ ok: true, status });
});

/**
 * GET /api/dm/requests
 * Lists incoming and outgoing pending DM requests.
 */
dmRouter.get('/requests', async (c) => {
  const user = c.get('user')!;

  const incomingRows = await db
    .select({
      id: dmRequests.id,
      status: dmRequests.status,
      createdAt: dmRequests.createdAt,
      fromUserId: dmRequests.fromUserId,
      fromUserHandle: users.handle,
      fromUserAvatarSeed: users.avatarSeed,
      roomId: dmRequests.roomId,
    })
    .from(dmRequests)
    .innerJoin(users, eq(dmRequests.fromUserId, users.id))
    .where(and(eq(dmRequests.toUserId, user.id), eq(dmRequests.status, 'pending')))
    .orderBy(desc(dmRequests.createdAt));

  const incomingDtos: DmRequestDto[] = incomingRows.map((r) => ({
    id: r.id,
    fromUserHandle: r.fromUserHandle,
    fromUserAvatarSeed: r.fromUserAvatarSeed,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    contextSnippet: 'Someone initiated an anonymous direct chat request with you.',
  }));

  return c.json({ ok: true, incoming: incomingDtos });
});

/**
 * GET /api/dm/conversations
 * Lists active accepted DM conversations with unread counts and last message snippet.
 */
dmRouter.get('/conversations', async (c) => {
  const user = c.get('user')!;

  // Fetch all DM rooms where the user is a member
  const myDmRooms = await db
    .select({
      roomId: rooms.id,
      roomSlug: rooms.slug,
      name: rooms.name,
      description: rooms.description,
      createdAt: rooms.createdAt,
    })
    .from(roomMembers)
    .innerJoin(rooms, eq(roomMembers.roomId, rooms.id))
    .where(and(eq(roomMembers.userId, user.id), eq(rooms.type, 'dm')));

  if (myDmRooms.length === 0) {
    return c.json({ ok: true, conversations: [] });
  }

  const roomIds = myDmRooms.map((r) => r.roomId);

  // Fetch the OTHER member for each room
  const otherMembers = await db
    .select({
      roomId: roomMembers.roomId,
      userId: roomMembers.userId,
      handle: users.handle,
      avatarSeed: users.avatarSeed,
    })
    .from(roomMembers)
    .innerJoin(users, eq(roomMembers.userId, users.id))
    .where(and(inArray(roomMembers.roomId, roomIds), sql`${roomMembers.userId} != ${user.id}`));

  const otherMemberMap = new Map(otherMembers.map((m) => [m.roomId, m]));

  // Check blocked status
  const otherUserIds = otherMembers.map((m) => m.userId);
  const blockRows = otherUserIds.length > 0
    ? await db
        .select()
        .from(blocks)
        .where(
          or(
            and(eq(blocks.blockerId, user.id), inArray(blocks.blockedId, otherUserIds)),
            and(eq(blocks.blockedId, user.id), inArray(blocks.blockerId, otherUserIds)),
          ),
        )
    : [];

  const blockedUserSet = new Set<string>();
  for (const b of blockRows) {
    blockedUserSet.add(b.blockerId);
    blockedUserSet.add(b.blockedId);
  }

  // Fetch unread counts and last message snippets
  const conversations: DmConversationDto[] = [];

  for (const r of myDmRooms) {
    const other = otherMemberMap.get(r.roomId) || { handle: 'AnonymousStudent', avatarSeed: 0, userId: '' };
    const isBlocked = blockedUserSet.has(other.userId);

    const [latestMsg] = await db
      .select({
        body: messages.body,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.roomId, r.roomId))
      .orderBy(desc(messages.id))
      .limit(1);

    conversations.push({
      roomId: r.roomId,
      roomSlug: r.roomSlug,
      otherUserHandle: other.handle,
      otherUserAvatarSeed: other.avatarSeed,
      lastMessageSnippet: latestMsg ? latestMsg.body.slice(0, 60) : null,
      lastMessageAt: latestMsg ? latestMsg.createdAt.toISOString() : r.createdAt.toISOString(),
      unreadCount: 0,
      isBlocked,
    });
  }

  return c.json({ ok: true, conversations });
});

/**
 * POST /api/dm/request
 * Create a new DM request.
 * Safeguards:
 * 1. Sender must be unlocked (>= 7 days old & >= 20 messages).
 * 2. Sender must not be banned or shadow-banned.
 * 3. Max 5 new DM requests per day per user.
 * 4. Mutual block check: cannot message if either party blocked the other.
 * 5. Cooldown: If previously declined, 7-day cooldown before re-requesting.
 */
dmRouter.post('/request', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = createDmRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid DM request parameters' }, 400);
  }

  // 1. Safeguard: Banned or shadow-banned users cannot start DMs
  if (user.status !== 'active') {
    return c.json({ ok: false, error: 'Your account cannot initiate direct messages.' }, 403);
  }

  // 2. Safeguard: Check unlock criteria (fetch fresh user from DB to get accurate createdAt)
  const [freshUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  const unlockStatus = await checkUserDmUnlock(user.id, freshUser ? freshUser.createdAt : user.createdAt);
  if (!unlockStatus.unlocked) {
    return c.json({ ok: false, error: unlockStatus.reason || 'DMs are currently locked.' }, 403);
  }

  // 3. Resolve Target User (from targetMessageId or targetHandle)
  let targetUserId: string | null = null;
  let contextSnippet = parsed.data.contextSnippet;

  if (parsed.data.targetMessageId) {
    try {
      const [msg] = await db
        .select({ authorId: messages.authorId, body: messages.body })
        .from(messages)
        .where(eq(messages.id, BigInt(parsed.data.targetMessageId)))
        .limit(1);

      if (msg) {
        targetUserId = msg.authorId;
        if (!contextSnippet) contextSnippet = msg.body.slice(0, 100);
      }
    } catch (_err) {
      // Ignore parse error
    }
  } else if (parsed.data.targetHandle) {
    const [targetU] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, parsed.data.targetHandle))
      .limit(1);

    if (targetU) targetUserId = targetU.id;
  }

  if (!targetUserId) {
    return c.json({ ok: false, error: 'Target user not found' }, 404);
  }

  if (targetUserId === user.id) {
    return c.json({ ok: false, error: 'You cannot direct message yourself' }, 400);
  }

  // 4. Safeguard: Check Blocks in both directions
  const [existingBlock] = await db
    .select()
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, user.id), eq(blocks.blockedId, targetUserId)),
        and(eq(blocks.blockerId, targetUserId), eq(blocks.blockedId, user.id)),
      ),
    )
    .limit(1);

  if (existingBlock) {
    return c.json({ ok: false, error: 'Unable to send direct message request to this user.' }, 403);
  }

  // 5. Safeguard: Rate limit: 5 new DM requests per day per user
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [dailyReqs] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dmRequests)
    .where(and(eq(dmRequests.fromUserId, user.id), gte(dmRequests.createdAt, oneDayAgo)));

  if (dailyReqs && dailyReqs.count >= 5) {
    return c.json(
      {
        ok: false,
        error: 'Daily limit reached (maximum 5 DM requests per day). Protects campus from spam.',
      },
      429,
    );
  }

  // 6. Safeguard: 7-day cooldown on declined requests
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [recentDeclined] = await db
    .select()
    .from(dmRequests)
    .where(
      and(
        eq(dmRequests.fromUserId, user.id),
        eq(dmRequests.toUserId, targetUserId),
        eq(dmRequests.status, 'declined'),
        gte(dmRequests.createdAt, sevenDaysAgo),
      ),
    )
    .limit(1);

  if (recentDeclined) {
    return c.json(
      {
        ok: false,
        error: 'This student declined a previous request. Please wait 7 days before requesting again.',
      },
      429,
    );
  }

  // 7. Check if already pending or already accepted
  const [existingPending] = await db
    .select()
    .from(dmRequests)
    .where(
      and(
        eq(dmRequests.fromUserId, user.id),
        eq(dmRequests.toUserId, targetUserId),
        or(eq(dmRequests.status, 'pending'), eq(dmRequests.status, 'accepted')),
      ),
    )
    .limit(1);

  if (existingPending) {
    if (existingPending.status === 'accepted') {
      return c.json({ ok: true, message: 'You already have an active direct chat room with this student.' });
    }
    return c.json({ ok: true, message: 'DM request is already pending review by the recipient.' });
  }

  // 8. Create DM Request (Pending)
  const [createdReq] = await db
    .insert(dmRequests)
    .values({
      fromUserId: user.id,
      toUserId: targetUserId,
      status: 'pending',
    })
    .returning();

  // Create notification for recipient
  await db.insert(notifications).values({
    userId: targetUserId,
    type: 'dm_request_received',
    payload: {
      fromHandle: user.handle,
      message: `Anonymous student @${user.handle} sent you a private DM request.`,
    },
  });

  return c.json(
    {
      ok: true,
      message: 'Anonymous DM request sent! No messages can be sent until accepted.',
      request: {
        id: createdReq!.id,
        status: createdReq!.status,
      },
    },
    201,
  );
});

/**
 * POST /api/dm/requests/:id/accept
 * Accepts a DM request: Provisions private dm room for exactly the two users.
 */
dmRouter.post('/requests/:id/accept', async (c) => {
  const user = c.get('user')!;
  const id = c.req.param('id');

  const [req] = await db
    .select()
    .from(dmRequests)
    .where(and(eq(dmRequests.id, id), eq(dmRequests.toUserId, user.id)))
    .limit(1);

  if (!req) {
    return c.json({ ok: false, error: 'DM request not found' }, 404);
  }

  if (req.status !== 'pending') {
    return c.json({ ok: false, error: `Request is already ${req.status}` }, 400);
  }

  // Create private DM Room in Transaction
  const room = await db.transaction(async (tx) => {
    const slugSuffix = crypto.randomBytes(4).toString('hex');
    const roomSlug = `dm-${slugSuffix}`;

    const [createdRoom] = await tx
      .insert(rooms)
      .values({
        slug: roomSlug,
        name: `Direct Message`,
        description: `Private anonymous chat`,
        type: 'dm',
        isLocked: false,
        isArchived: false,
        createdBy: user.id,
      })
      .returning();

    // Add both users to room_members
    await tx.insert(roomMembers).values([
      { roomId: createdRoom!.id, userId: req.fromUserId, role: 'member' },
      { roomId: createdRoom!.id, userId: req.toUserId, role: 'member' },
    ]);

    // Update dm_request status to accepted
    await tx
      .update(dmRequests)
      .set({
        status: 'accepted',
        roomId: createdRoom!.id,
      })
      .where(eq(dmRequests.id, id));

    return createdRoom!;
  });

  // Notify sender that request was accepted
  await db.insert(notifications).values({
    userId: req.fromUserId,
    type: 'dm_request_accepted',
    payload: {
      roomSlug: room.slug,
      message: `Your DM request to @${user.handle} was accepted! Private room is open.`,
    },
  });

  return c.json({
    ok: true,
    message: 'DM request accepted! Workspace created.',
    roomSlug: room.slug,
  });
});

/**
 * POST /api/dm/requests/:id/decline
 * Declines request and enforces 7-day cooldown.
 */
dmRouter.post('/requests/:id/decline', async (c) => {
  const user = c.get('user')!;
  const id = c.req.param('id');

  const [req] = await db
    .select()
    .from(dmRequests)
    .where(and(eq(dmRequests.id, id), eq(dmRequests.toUserId, user.id)))
    .limit(1);

  if (!req) {
    return c.json({ ok: false, error: 'DM request not found' }, 404);
  }

  await db
    .update(dmRequests)
    .set({ status: 'declined' })
    .where(eq(dmRequests.id, id));

  return c.json({ ok: true, message: 'DM request declined.' });
});

/**
 * POST /api/dm/block
 * Mutual block: Removes any active DM room and permanently blocks further DM requests in both directions.
 */
dmRouter.post('/block', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = blockUserSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid block payload' }, 400);
  }

  let targetUserId: string | null = null;

  if (parsed.data.targetHandle) {
    const [u] = await db.select({ id: users.id }).from(users).where(eq(users.handle, parsed.data.targetHandle)).limit(1);
    if (u) targetUserId = u.id;
  } else if (parsed.data.dmRequestId) {
    const [req] = await db.select().from(dmRequests).where(eq(dmRequests.id, parsed.data.dmRequestId)).limit(1);
    if (req) {
      targetUserId = req.fromUserId === user.id ? req.toUserId : req.fromUserId;
    }
  } else if (parsed.data.roomId) {
    const members = await db.select().from(roomMembers).where(eq(roomMembers.roomId, parsed.data.roomId));
    const other = members.find((m) => m.userId !== user.id);
    if (other) targetUserId = other.userId;
  }

  if (!targetUserId) {
    return c.json({ ok: false, error: 'User to block not found' }, 404);
  }

  // 1. Insert Block Record
  await db
    .insert(blocks)
    .values({
      blockerId: user.id,
      blockedId: targetUserId,
    })
    .onConflictDoNothing();

  // 2. Remove mutual DM rooms if any
  const sharedRooms = await db
    .select({ roomId: roomMembers.roomId })
    .from(roomMembers)
    .where(inArray(roomMembers.userId, [user.id, targetUserId]));

  const roomCounts = new Map<string, number>();
  for (const r of sharedRooms) {
    roomCounts.set(r.roomId, (roomCounts.get(r.roomId) || 0) + 1);
  }

  for (const [rId, count] of roomCounts.entries()) {
    if (count >= 2) {
      // Check if room is DM
      const [r] = await db.select().from(rooms).where(eq(rooms.id, rId)).limit(1);
      if (r && r.type === 'dm') {
        await db.delete(rooms).where(eq(rooms.id, rId));
      }
    }
  }

  return c.json({ ok: true, message: 'User blocked successfully.' });
});
