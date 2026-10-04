import { Hono } from 'hono';
import crypto from 'node:crypto';
import { eq, and, desc, gte, inArray, or } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  pairRequests,
  pairs,
  users,
  rooms,
  roomMembers,
  messages,
  blocks,
  notifications,
} from '../db/schema/index.js';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { sendPairRequestSchema, type PairRequestDto, type PairDto } from '@atrifiles/shared';
import { decryptEmail } from '../lib/crypto.js';
import { sendDmRequestEmail, sendDmAcceptedEmail } from '../lib/mailer.js';

export const pairsRouter = new Hono<AppEnv>();

pairsRouter.use('*', requireAuth);

/**
 * GET /api/pairs/incoming
 * Lists pending incoming pair requests with quoted message snippets.
 */
pairsRouter.get('/incoming', async (c) => {
  const user = c.get('user')!;

  const rows = await db
    .select({
      id: pairRequests.id,
      fromUserId: pairRequests.fromUserId,
      fromUserHandle: users.handle,
      fromUserAvatarConfig: users.avatarConfig,
      fromUserRole: users.role,
      sourceRoomId: pairRequests.sourceRoomId,
      sourceMessageId: pairRequests.sourceMessageId,
      initialMessage: pairRequests.initialMessage,
      status: pairRequests.status,
      createdAt: pairRequests.createdAt,
    })
    .from(pairRequests)
    .innerJoin(users, eq(pairRequests.fromUserId, users.id))
    .where(and(eq(pairRequests.toUserId, user.id), eq(pairRequests.status, 'pending')))
    .orderBy(desc(pairRequests.createdAt));

  const dtos: PairRequestDto[] = [];
  for (const r of rows) {
    let snippet: string | null = r.initialMessage || null;
    let roomSlug: string | null = null;

    if (!snippet && r.sourceMessageId) {
      const [msg] = await db
        .select({ body: messages.body, roomId: messages.roomId })
        .from(messages)
        .where(eq(messages.id, r.sourceMessageId))
        .limit(1);
      if (msg) {
        snippet = msg.body.slice(0, 100);
        const [rm] = await db.select({ slug: rooms.slug }).from(rooms).where(eq(rooms.id, msg.roomId)).limit(1);
        roomSlug = rm?.slug || null;
      }
    }

    dtos.push({
      id: r.id,
      senderHandle: r.fromUserHandle,
      senderAvatarConfig: r.fromUserAvatarConfig,
      senderRole: r.fromUserRole,
      sourceRoomSlug: roomSlug,
      sourceMessageSnippet: snippet,
      status: r.status as any,
      createdAt: r.createdAt.toISOString(),
    });
  }

  return c.json({ ok: true, incoming: dtos });
});

/**
 * GET /api/pairs
 * Lists active pairs with private 1-on-1 thread IDs.
 */
pairsRouter.get('/', async (c) => {
  const user = c.get('user')!;

  const pairRows = await db
    .select()
    .from(pairs)
    .where(and(or(eq(pairs.userLow, user.id), eq(pairs.userHigh, user.id)), eq(pairs.status, 'active')))
    .orderBy(desc(pairs.createdAt));

  const otherUserIds = pairRows.map((p) => (p.userLow === user.id ? p.userHigh : p.userLow));

  const otherUsersMap = new Map<string, typeof users.$inferSelect>();
  if (otherUserIds.length > 0) {
    const otherUsers = await db.select().from(users).where(inArray(users.id, otherUserIds));
    otherUsers.forEach((u) => otherUsersMap.set(u.id, u));
  }

  const dtos: PairDto[] = [];
  for (const p of pairRows) {
    const otherId = p.userLow === user.id ? p.userHigh : p.userLow;
    const otherUser = otherUsersMap.get(otherId);

    if (otherUser) {
      // Fetch last message in thread
      const [latestMsg] = await db
        .select({ body: messages.body, createdAt: messages.createdAt })
        .from(messages)
        .where(eq(messages.roomId, p.threadId))
        .orderBy(desc(messages.id))
        .limit(1);

      dtos.push({
        threadId: p.threadId,
        pairedUserHandle: otherUser.handle,
        pairedUserAvatarConfig: otherUser.avatarConfig,
        pairedUserRole: otherUser.role,
        pairedUserAffiliation: otherUser.affiliation,
        isOnline: false,
        lastMessageSnippet: latestMsg?.body ? latestMsg.body.slice(0, 80) : null,
        lastMessageAt: latestMsg?.createdAt ? latestMsg.createdAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      });
    }
  }

  return c.json({ ok: true, pairs: dtos });
});

/**
 * POST /api/pairs/request
 * Send a Pair request or auto-match if mutual.
 */
pairsRouter.post('/request', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = sendPairRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid pair request data' }, 400);
  }

  const { targetHandle, sourceRoomId, sourceMessageId, initialMessage } = parsed.data;

  const [targetUser] = await db.select().from(users).where(eq(users.handle, targetHandle)).limit(1);
  if (!targetUser) {
    return c.json({ ok: false, error: 'This profile is not available.' }, 404);
  }

  if (targetUser.id === user.id) {
    return c.json({ ok: false, error: 'Cannot pair with yourself.' }, 400);
  }

  // 3. Affiliation check: Faculty/Staff cannot pair with students
  const isTargetFaculty = targetUser.affiliation === 'faculty' || targetUser.affiliation === 'staff';
  const isSenderFaculty = user.affiliation === 'faculty' || user.affiliation === 'staff';
  if ((isTargetFaculty || isSenderFaculty) && user.role === 'member') {
    return c.json({ ok: false, error: 'Cannot pair with this account.' }, 403);
  }

  // 4. Block check (both directions)
  const [isBlocked] = await db
    .select()
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, user.id), eq(blocks.blockedId, targetUser.id)),
        and(eq(blocks.blockerId, targetUser.id), eq(blocks.blockedId, user.id)),
      ),
    )
    .limit(1);

  if (isBlocked) {
    return c.json({ ok: false, error: 'This profile is not available.' }, 404);
  }

  // 5. Check if already paired
  const [userLow, userHigh] = user.id < targetUser.id ? [user.id, targetUser.id] : [targetUser.id, user.id];
  const [existingPair] = await db
    .select()
    .from(pairs)
    .where(and(eq(pairs.userLow, userLow), eq(pairs.userHigh, userHigh), eq(pairs.status, 'active')))
    .limit(1);

  if (existingPair) {
    return c.json({ ok: true, threadId: existingPair.threadId, message: 'Already paired.' });
  }

  // 6. Auto-match check: If target sent you a pending request, accept it automatically
  const [reciprocalRequest] = await db
    .select()
    .from(pairRequests)
    .where(and(eq(pairRequests.fromUserId, targetUser.id), eq(pairRequests.toUserId, user.id), eq(pairRequests.status, 'pending')))
    .limit(1);

  if (reciprocalRequest) {
    // Auto-match and create thread
    const randomSlug = `dm_${crypto.randomBytes(6).toString('hex')}`;
    const [thread] = await db
      .insert(rooms)
      .values({
        slug: randomSlug,
        name: 'Private Pair Thread',
        type: 'dm',
        isLocked: false,
      })
      .returning();

    await db.insert(roomMembers).values([
      { roomId: thread!.id, userId: user.id },
      { roomId: thread!.id, userId: targetUser.id },
    ]);

    await db.insert(pairs).values({
      userLow,
      userHigh,
      threadId: thread!.id,
      status: 'active',
    });

    // If initial message was provided, insert into thread
    const initialText = initialMessage || reciprocalRequest.initialMessage;
    if (initialText) {
      await db.insert(messages).values({
        roomId: thread!.id,
        authorId: user.id,
        body: initialText,
        status: 'visible',
      });
    }

    await db
      .update(pairRequests)
      .set({ status: 'accepted', decidedAt: new Date() })
      .where(eq(pairRequests.id, reciprocalRequest.id));

    await db.insert(notifications).values({
      userId: targetUser.id,
      type: 'pair_accepted',
      payload: { threadId: thread!.id, handle: user.handle },
    });

    return c.json({ ok: true, autoMatched: true, threadId: thread!.id });
  }

  // 7. Check 14-day decline cooldown
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const [declinedRecent] = await db
    .select()
    .from(pairRequests)
    .where(
      and(
        eq(pairRequests.fromUserId, user.id),
        eq(pairRequests.toUserId, targetUser.id),
        eq(pairRequests.status, 'declined'),
        gte(pairRequests.decidedAt, fourteenDaysAgo),
      ),
    )
    .limit(1);

  if (declinedRecent) {
    return c.json({ ok: false, error: 'You cannot send a pair request to this person right now.' }, 403);
  }

  // 8. Create pair request
  const [createdReq] = await db
    .insert(pairRequests)
    .values({
      fromUserId: user.id,
      toUserId: targetUser.id,
      sourceRoomId: sourceRoomId || null,
      sourceMessageId: sourceMessageId ? BigInt(sourceMessageId) : null,
      initialMessage: initialMessage || null,
      status: 'pending',
    })
    .returning();

  await db.insert(notifications).values({
    userId: targetUser.id,
    type: 'pair_request',
    payload: { requestId: createdReq!.id, senderHandle: user.handle },
  });

  // Transactional Email Notification
  const targetEmail = decryptEmail(targetUser.deliveryEmailEncrypted);
  if (targetEmail) {
    sendDmRequestEmail(targetEmail, user.handle, initialMessage || undefined).catch((err) => {
      console.warn('[pairs:request] Email notification failed:', err);
    });
  }

  return c.json({ ok: true, requestId: createdReq!.id, message: 'Pair request sent.' }, 201);
});

/**
 * POST /api/pairs/:id/accept
 * Accept incoming pair request and create private DM thread.
 */
pairsRouter.post('/:id/accept', async (c) => {
  const requestId = c.req.param('id');
  const user = c.get('user')!;

  const [req] = await db.select().from(pairRequests).where(eq(pairRequests.id, requestId)).limit(1);
  if (!req || req.toUserId !== user.id) {
    return c.json({ ok: false, error: 'Pair request not found' }, 404);
  }

  const [userLow, userHigh] = user.id < req.fromUserId ? [user.id, req.fromUserId] : [req.fromUserId, user.id];

  const randomSlug = `dm_${crypto.randomBytes(6).toString('hex')}`;
  const [thread] = await db
    .insert(rooms)
    .values({
      slug: randomSlug,
      name: 'Private Pair Thread',
      type: 'dm',
      isLocked: false,
    })
    .returning();

  await db.insert(roomMembers).values([
    { roomId: thread!.id, userId: user.id },
    { roomId: thread!.id, userId: req.fromUserId },
  ]);

  await db.insert(pairs).values({
    userLow,
    userHigh,
    threadId: thread!.id,
    status: 'active',
  });

  // If initial message was included in request, insert as first message in thread
  if (req.initialMessage) {
    await db.insert(messages).values({
      roomId: thread!.id,
      authorId: req.fromUserId,
      body: req.initialMessage,
      status: 'visible',
    });
  }

  await db
    .update(pairRequests)
    .set({ status: 'accepted', decidedAt: new Date() })
    .where(eq(pairRequests.id, requestId));

  await db.insert(notifications).values({
    userId: req.fromUserId,
    type: 'pair_accepted',
    payload: { threadId: thread!.id, handle: user.handle },
  });

  // Transactional Email Notification
  try {
    const [fromUser] = await db.select().from(users).where(eq(users.id, req.fromUserId)).limit(1);
    if (fromUser) {
      const fromEmail = decryptEmail(fromUser.deliveryEmailEncrypted);
      if (fromEmail) {
        sendDmAcceptedEmail(fromEmail, user.handle).catch((err) => {
          console.warn('[pairs:accept] Email delivery failed:', err);
        });
      }
    }
  } catch {}

  return c.json({ ok: true, threadId: thread!.id });
});

/**
 * POST /api/pairs/:id/decline
 * Silent decline: sender still sees pending until expiry, no notification sent.
 */
pairsRouter.post('/:id/decline', async (c) => {
  const requestId = c.req.param('id');
  const user = c.get('user')!;

  await db
    .update(pairRequests)
    .set({ status: 'declined', decidedAt: new Date() })
    .where(and(eq(pairRequests.id, requestId), eq(pairRequests.toUserId, user.id)));

  return c.json({ ok: true });
});

/**
 * POST /api/pairs/:id/cancel
 * Sender cancels pending request.
 */
pairsRouter.post('/:id/cancel', async (c) => {
  const requestId = c.req.param('id');
  const user = c.get('user')!;

  await db
    .update(pairRequests)
    .set({ status: 'cancelled', decidedAt: new Date() })
    .where(and(eq(pairRequests.id, requestId), eq(pairRequests.fromUserId, user.id)));

  return c.json({ ok: true });
});

/**
 * POST /api/pairs/unpair
 * Unpairs active connection and marks thread read-only.
 */
pairsRouter.post('/unpair', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const threadId = body.threadId;
  const targetHandle = body.targetHandle;

  let targetPairRecord = null;

  if (threadId) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(threadId);
    let resolvedThreadId = threadId;
    if (!isUuid) {
      const [r] = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.slug, threadId)).limit(1);
      if (r) resolvedThreadId = r.id;
    }

    const [pairRecord] = await db
      .select()
      .from(pairs)
      .where(and(or(eq(pairs.threadId, resolvedThreadId), eq(pairs.threadId, threadId)), or(eq(pairs.userLow, user.id), eq(pairs.userHigh, user.id))))
      .limit(1);
    targetPairRecord = pairRecord;
  } else if (targetHandle) {
    const [targetUser] = await db.select().from(users).where(eq(users.handle, targetHandle)).limit(1);
    if (targetUser) {
      const userLow = user.id < targetUser.id ? user.id : targetUser.id;
      const userHigh = user.id < targetUser.id ? targetUser.id : user.id;
      const [pairRecord] = await db
        .select()
        .from(pairs)
        .where(and(eq(pairs.userLow, userLow), eq(pairs.userHigh, userHigh)))
        .limit(1);
      targetPairRecord = pairRecord;
    }
  }

  if (!targetPairRecord) {
    return c.json({ ok: false, error: 'Active pair not found' }, 404);
  }

  await db
    .update(pairs)
    .set({ status: 'unpaired' })
    .where(and(eq(pairs.userLow, targetPairRecord.userLow), eq(pairs.userHigh, targetPairRecord.userHigh)));

  // Lock room and remove room members
  if (targetPairRecord.threadId) {
    await db.update(rooms).set({ isLocked: true }).where(eq(rooms.id, targetPairRecord.threadId));
    await db.delete(roomMembers).where(eq(roomMembers.roomId, targetPairRecord.threadId));
  }

  return c.json({ ok: true, message: 'Unpaired successfully' });
});
