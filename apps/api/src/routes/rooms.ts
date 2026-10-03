import { Hono } from 'hono';
import {
  postMessageInputSchema,
  toggleReactionInputSchema,
  ALLOWED_EMOJIS,
  type AllowedEmoji,
  type ChatMessageDto,
  type GroupedRoomsResponse,
  type RoomSummaryDto,
  type ReactionSummary,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  rooms,
  roomMembers,
  messages,
  users,
  reactions,
  roomReads,
} from '../db/schema/index.js';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { hub, moderateText } from '../lib/hub.js';
import { eq, and, desc, lt, inArray, sql } from 'drizzle-orm';

export const roomsRouter = new Hono<AppEnv>();

/**
 * Helper to build empty reaction summary.
 */
export function createEmptyReactions(): ReactionSummary {
  const summary: Record<string, { count: number; reacted: boolean }> = {};
  for (const emoji of ALLOWED_EMOJIS) {
    summary[emoji] = { count: 0, reacted: false };
  }
  return summary as ReactionSummary;
}

/**
 * Helper to enrich a batch of raw message rows into public DTOs.
 * PRIVACY RULE 1: Never expose author_id or email_hash.
 */
export async function enrichMessages(
  rawMessages: Array<{
    id: bigint;
    roomId: string;
    authorId: string;
    body: string;
    replyToId: bigint | null;
    status: 'visible' | 'hidden' | 'deleted';
    createdAt: Date;
    authorHandle: string;
    authorAvatarSeed: number;
  }>,
  currentUserId?: string,
  roomSlugMap?: Record<string, string>,
): Promise<ChatMessageDto[]> {
  if (rawMessages.length === 0) return [];

  const messageIds = rawMessages.map((m) => String(m.id));

  // 1. Fetch reply-to preview details
  const replyIds = rawMessages
    .map((m) => m.replyToId)
    .filter((id): id is bigint => id !== null);

  const replyMap = new Map<string, { id: string; authorHandle: string; body: string }>();

  if (replyIds.length > 0) {
    const replies = await db
      .select({
        id: messages.id,
        body: messages.body,
        status: messages.status,
        authorHandle: users.handle,
      })
      .from(messages)
      .innerJoin(users, eq(messages.authorId, users.id))
      .where(inArray(messages.id, replyIds));

    for (const r of replies) {
      replyMap.set(String(r.id), {
        id: String(r.id),
        authorHandle: r.authorHandle,
        body: r.status === 'visible' ? r.body.slice(0, 120) : '[Hidden]',
      });
    }
  }

  // 2. Fetch reactions summary
  const allReactions = await db
    .select({
      targetId: reactions.targetId,
      emoji: reactions.emoji,
      userId: reactions.userId,
    })
    .from(reactions)
    .where(
      and(
        eq(reactions.targetType, 'message'),
        inArray(reactions.targetId, messageIds),
      ),
    );

  const reactionsMap = new Map<string, ReactionSummary>();
  for (const mid of messageIds) {
    reactionsMap.set(mid, createEmptyReactions());
  }

  for (const r of allReactions) {
    const mid = r.targetId;
    const emoji = r.emoji as AllowedEmoji;
    const map = reactionsMap.get(mid);
    if (map && map[emoji]) {
      map[emoji].count += 1;
      if (currentUserId && r.userId === currentUserId) {
        map[emoji].reacted = true;
      }
    }
  }

  // 3. Map to clean ChatMessageDto
  return rawMessages.map((m) => {
    const stringId = String(m.id);
    const replyPreview =
      m.replyToId && m.replyToId !== m.id
        ? replyMap.get(String(m.replyToId)) || null
        : null;
    const isMine = Boolean(currentUserId && m.authorId === currentUserId);
    const slug = roomSlugMap?.[m.roomId] ?? '';

    return {
      id: stringId,
      roomId: m.roomId,
      roomSlug: slug,
      authorHandle: m.authorHandle,
      authorAvatarSeed: m.authorAvatarSeed,
      body: m.status === 'visible' ? m.body : '[Message hidden]',
      replyTo: replyPreview,
      reactions: reactionsMap.get(stringId) || createEmptyReactions(),
      status: m.status,
      mine: isMine,
      createdAt: m.createdAt.toISOString(),
    };
  });
}

/**
 * GET /api/rooms
 * Returns all accessible rooms grouped by category with unread counts and live online presence.
 */
roomsRouter.get('/', async (c) => {
  const currentUser = c.get('user');

  // For private rooms (collab_thread or dm), only return rooms the user is a member of
  let memberRoomIdSet = new Set<string>();
  if (currentUser) {
    const memberRows = await db
      .select({ roomId: roomMembers.roomId })
      .from(roomMembers)
      .where(eq(roomMembers.userId, currentUser.id));
    memberRoomIdSet = new Set(memberRows.map((r) => r.roomId));
  }

  const allRooms = await db.select().from(rooms).where(eq(rooms.isArchived, false));

  // Get unread counts if user is signed in
  const unreadMap = new Map<string, number>();
  if (currentUser) {
    const reads = await db
      .select()
      .from(roomReads)
      .where(eq(roomReads.userId, currentUser.id));

    for (const r of reads) {
      if (r.lastReadMessageId) {
        const count = await db
          .select({ count: sql<number>`count(*)` })
          .from(messages)
          .where(
            and(
              eq(messages.roomId, r.roomId),
              sql`${messages.id} > ${r.lastReadMessageId}`,
            ),
          );
        unreadMap.set(r.roomId, Number(count[0]?.count ?? 0));
      }
    }
  }

  const onlineCounts = hub.getAllOnlineCounts();

  const grouped: GroupedRoomsResponse = {
    social: [],
    campus: [],
    requested: [],
    private: [],
  };

  for (const r of allRooms) {
    // If room is private (collab_thread or dm), only show if member or mod
    if (r.type === 'collab_thread' || r.type === 'dm') {
      const isMember = memberRoomIdSet.has(r.id);
      const isMod = currentUser && ['mod', 'admin'].includes(currentUser.role);
      if (!isMember && !isMod) {
        continue;
      }
    }

    let category: 'social' | 'campus' | 'requested' | 'private' = 'campus';
    let iconName = 'MessageSquare';

    if (r.slug === 'general') {
      category = 'social';
      iconName = 'Coffee';
    } else if (r.slug === 'brutal') {
      category = 'social';
      iconName = 'Flame';
    } else if (r.slug === 'confessions') {
      category = 'social';
      iconName = 'HeartHandshake';
    } else if (r.slug === 'collab') {
      category = 'social';
      iconName = 'Users';
    } else if (r.type === 'collab_thread') {
      category = 'private';
      iconName = 'Users';
    } else if (r.type === 'dm') {
      category = 'private';
      iconName = 'Lock';
    }

    const summary: RoomSummaryDto = {
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      type: r.type,
      iconName,
      category,
      isLocked: r.isLocked,
      isArchived: r.isArchived,
      unreadCount: unreadMap.get(r.id) ?? 0,
      onlineCount: onlineCounts[r.slug] ?? 0,
    };

    grouped[category].push(summary);
  }

  return c.json(grouped, 200);
});

/**
 * GET /api/rooms/:slug
 * Fetch metadata for a single room by slug.
 */
roomsRouter.get('/:slug', async (c) => {
  const slug = c.req.param('slug');
  const currentUser = c.get('user');

  const [room] = await db
    .select()
    .from(rooms)
    .where(eq(rooms.slug, slug))
    .limit(1);

  if (!room || room.isArchived) {
    return c.json({ ok: false, error: 'Room not found' }, 404);
  }

  // Check private room access
  if (room.type === 'collab_thread' || room.type === 'dm') {
    if (!currentUser) {
      return c.json({ ok: false, error: 'Authentication required' }, 401);
    }
    const isMod = ['mod', 'admin'].includes(currentUser.role);
    if (!isMod) {
      const [membership] = await db
        .select()
        .from(roomMembers)
        .where(
          and(
            eq(roomMembers.roomId, room.id),
            eq(roomMembers.userId, currentUser.id),
          ),
        )
        .limit(1);

      if (!membership) {
        return c.json({ ok: false, error: 'Forbidden' }, 403);
      }
    }
  }

  const onlineCounts = hub.getAllOnlineCounts();

  let category: 'social' | 'campus' | 'requested' | 'private' = 'campus';
  let iconName = 'Hash';

  if (room.slug === 'general') {
    category = 'social';
    iconName = 'Sparkles';
  } else if (room.slug === 'brutal') {
    category = 'social';
    iconName = 'Flame';
  } else if (room.slug === 'confessions') {
    category = 'social';
    iconName = 'HeartHandshake';
  } else if (room.slug === 'collab') {
    category = 'social';
    iconName = 'Users';
  } else if (room.type === 'collab_thread') {
    category = 'private';
    iconName = 'Users';
  } else if (room.type === 'dm') {
    category = 'private';
    iconName = 'Lock';
  }

  const summary: RoomSummaryDto = {
    id: room.id,
    name: room.name,
    slug: room.slug,
    description: room.description,
    type: room.type,
    iconName,
    category,
    isLocked: room.isLocked,
    isArchived: room.isArchived,
    unreadCount: 0,
    onlineCount: onlineCounts[room.slug] ?? 0,
  };

  return c.json({ ok: true, room: summary }, 200);
});

/**
 * GET /api/rooms/:slug/messages?before=<id>&limit=30
 * Cursor paginated message list (newest first).
 */
roomsRouter.get('/:slug/messages', async (c) => {
  const slug = c.req.param('slug');
  const before = c.req.query('before');
  const limitQuery = Number(c.req.query('limit')) || 30;
  const limit = Math.min(Math.max(1, limitQuery), 50);
  const currentUser = c.get('user');

  const [room] = await db
    .select()
    .from(rooms)
    .where(eq(rooms.slug, slug))
    .limit(1);

  if (!room) {
    return c.json({ ok: false, error: 'Room not found' }, 404);
  }

  // Check private room access (collab_thread or dm)
  if (room.type === 'collab_thread' || room.type === 'dm') {
    if (!currentUser) {
      return c.json({ ok: false, error: 'Private room: authentication required' }, 401);
    }
    const isMod = ['mod', 'admin'].includes(currentUser.role);
    if (!isMod) {
      const [membership] = await db
        .select()
        .from(roomMembers)
        .where(and(eq(roomMembers.roomId, room.id), eq(roomMembers.userId, currentUser.id)))
        .limit(1);

      if (!membership) {
        return c.json({ ok: false, error: 'Access denied: You are not a member of this private thread' }, 403);
      }
    }
  }

  let conditions = eq(messages.roomId, room.id);
  if (before) {
    try {
      const beforeId = BigInt(before);
      conditions = and(conditions, lt(messages.id, beforeId))!;
    } catch {
      return c.json({ ok: false, error: 'Invalid before cursor' }, 400);
    }
  }

  const raw = await db
    .select({
      id: messages.id,
      roomId: messages.roomId,
      authorId: messages.authorId,
      body: messages.body,
      replyToId: messages.replyToId,
      status: messages.status,
      createdAt: messages.createdAt,
      authorHandle: users.handle,
      authorAvatarSeed: users.avatarSeed,
    })
    .from(messages)
    .innerJoin(users, eq(messages.authorId, users.id))
    .where(conditions)
    .orderBy(desc(messages.id))
    .limit(limit);

  const dtos = await enrichMessages(
    raw,
    currentUser?.id,
    { [room.id]: room.slug },
  );

  return c.json({
    ok: true,
    room: {
      id: room.id,
      slug: room.slug,
      name: room.name,
      description: room.description,
      type: room.type,
      isLocked: room.isLocked,
    },
    messages: dtos,
    hasMore: dtos.length === limit,
  });
});

/**
 * POST /api/rooms/:slug/messages
 * REST fallback to post a message.
 */
roomsRouter.post('/:slug/messages', requireAuth, async (c) => {
  const slug = c.req.param('slug');
  const currentUser = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = postMessageInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' }, 400);
  }

  const [room] = await db
    .select()
    .from(rooms)
    .where(eq(rooms.slug, slug))
    .limit(1);

  if (!room) {
    return c.json({ ok: false, error: 'Room not found' }, 404);
  }

  // Check private room access (collab_thread or dm)
  if (room.type === 'collab_thread' || room.type === 'dm') {
    const isMod = ['mod', 'admin'].includes(currentUser.role);
    if (!isMod) {
      const [membership] = await db
        .select()
        .from(roomMembers)
        .where(and(eq(roomMembers.roomId, room.id), eq(roomMembers.userId, currentUser.id)))
        .limit(1);

      if (!membership) {
        return c.json({ ok: false, error: 'Access denied: You are not a member of this private thread' }, 403);
      }
    }
  }

  if (room.isLocked || room.isArchived) {
    return c.json({ ok: false, error: 'This room is locked or archived' }, 403);
  }

  // Moderate text
  const modResult = await moderateText(parsed.data.body);
  if (!modResult.allowed) {
    return c.json({ ok: false, error: modResult.reason || 'Message violates guidelines' }, 400);
  }

  const clientMsgId = parsed.data.clientMsgId || parsed.data.tempId;

  // Idempotency check: if message with this clientMsgId exists, return it
  if (clientMsgId) {
    const [existing] = await db
      .select()
      .from(messages)
      .where(and(eq(messages.authorId, currentUser.id), eq(messages.clientMsgId, clientMsgId)))
      .limit(1);

    if (existing) {
      const [existingDto] = await enrichMessages(
        [
          {
            ...existing,
            authorHandle: currentUser.handle,
            authorAvatarSeed: currentUser.avatarSeed,
          },
        ],
        currentUser.id,
        { [room.id]: room.slug },
      );
      return c.json({
        ok: true,
        message: existingDto,
        tempId: parsed.data.tempId,
        clientMsgId,
      });
    }
  }

  const replyToId = parsed.data.replyToId ? BigInt(parsed.data.replyToId) : null;

  const [created] = await db
    .insert(messages)
    .values({
      roomId: room.id,
      authorId: currentUser.id,
      body: parsed.data.body,
      replyToId: replyToId ?? undefined,
      clientMsgId: clientMsgId,
      status: 'visible',
    })
    .returning();

  const [dto] = await enrichMessages(
    [
      {
        ...created!,
        authorHandle: currentUser.handle,
        authorAvatarSeed: currentUser.avatarSeed,
      },
    ],
    currentUser.id,
    { [room.id]: room.slug },
  );

  // Broadcast via Hub to active WebSocket room listeners
  hub.broadcast(room.slug, {
    type: 'message',
    message: {
      ...dto!,
      clientMsgId,
      mine: false, // will be rendered dynamically by recipient
    },
  });

  return c.json({
    ok: true,
    message: {
      ...dto,
      clientMsgId,
    },
    tempId: parsed.data.tempId,
    clientMsgId,
  });
});

/**
 * POST /api/messages/:id/reactions
 * Toggles an emoji reaction.
 */
roomsRouter.post('/messages/:id/reactions', requireAuth, async (c) => {
  const messageId = c.req.param('id');
  const currentUser = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = toggleReactionInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid reaction emoji' }, 400);
  }

  const emoji = parsed.data.emoji;

  // Check if reaction already exists
  const existing = await db
    .select()
    .from(reactions)
    .where(
      and(
        eq(reactions.userId, currentUser.id),
        eq(reactions.targetType, 'message'),
        eq(reactions.targetId, messageId),
        eq(reactions.emoji, emoji),
      ),
    )
    .limit(1);

  if (existing.length > 0 && existing[0]) {
    // Remove reaction
    await db.delete(reactions).where(eq(reactions.id, existing[0].id));
  } else {
    // Add reaction
    await db.insert(reactions).values({
      userId: currentUser.id,
      targetType: 'message',
      targetId: messageId,
      emoji,
    });
  }

  // Get updated reactions summary
  const allReactions = await db
    .select({
      emoji: reactions.emoji,
      userId: reactions.userId,
    })
    .from(reactions)
    .where(
      and(
        eq(reactions.targetType, 'message'),
        eq(reactions.targetId, messageId),
      ),
    );

  const summary = createEmptyReactions();
  for (const r of allReactions) {
    const e = r.emoji as AllowedEmoji;
    if (summary[e]) {
      summary[e].count += 1;
      if (r.userId === currentUser.id) {
        summary[e].reacted = true;
      }
    }
  }

  return c.json({
    ok: true,
    messageId,
    reactions: summary,
  });
});