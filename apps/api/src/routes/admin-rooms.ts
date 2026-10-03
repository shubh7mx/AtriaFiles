import { Hono } from 'hono';
import {
  createAdminRoomSchema,
  updateAdminRoomSchema,
  createRoomRequestSchema,
  approveRoomRequestSchema,
  rejectRoomRequestSchema,
  type RoomRequestDto,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  rooms,
  roomRequests,
  messages,
  notifications,
  modActions,
  settings,
  users,
} from '../db/schema/index.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';
import { hub, moderateText } from '../lib/hub.js';
import { archiveInactiveRooms } from '../lib/room-archiver.js';
import { eq, and, desc, sql, gte } from 'drizzle-orm';

// ---------------------------------------------------------------------------
// Student Room Requests Router
// /api/room-requests
// ---------------------------------------------------------------------------
export const roomRequestsRouter = new Hono<AppEnv>();

roomRequestsRouter.use('*', requireAuth);

/**
 * GET /api/room-requests/my-requests
 * Returns student's submitted room requests and their review statuses.
 */
roomRequestsRouter.get('/my-requests', async (c) => {
  const user = c.get('user')!;

  const reqs = await db
    .select()
    .from(roomRequests)
    .where(eq(roomRequests.requesterId, user.id))
    .orderBy(desc(roomRequests.createdAt));

  const dtos: RoomRequestDto[] = reqs.map((r) => ({
    id: r.id,
    name: r.name,
    purpose: r.purpose,
    status: r.status,
    decisionNote: r.decisionNote,
    createdAt: r.createdAt.toISOString(),
  }));

  return c.json({ ok: true, requests: dtos });
});

/**
 * POST /api/room-requests
 * Submit a student room proposal.
 * Limit: Max 1 pending request per user, max 3 requests per 30-day window.
 */
roomRequestsRouter.post('/', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = createRoomRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' }, 400);
  }

  const { name, purpose, whyNeeded } = parsed.data;

  // 1. Check open pending requests
  const [pendingCheck] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(roomRequests)
    .where(and(eq(roomRequests.requesterId, user.id), eq(roomRequests.status, 'pending')));

  if (pendingCheck && pendingCheck.count >= 1) {
    return c.json(
      {
        ok: false,
        error: 'You already have an open room request pending review by college admins.',
      },
      429,
    );
  }

  // 2. Check monthly limit: max 3 per 30 days
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [monthlyCheck] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(roomRequests)
    .where(and(eq(roomRequests.requesterId, user.id), gte(roomRequests.createdAt, thirtyDaysAgo)));

  if (monthlyCheck && monthlyCheck.count >= 3) {
    return c.json(
      {
        ok: false,
        error: 'Monthly limit reached (max 3 room requests per 30 days).',
      },
      429,
    );
  }

  // Content moderation pre-checks
  const modName = await moderateText(name);
  if (!modName.allowed) {
    return c.json({ ok: false, error: modName.reason || 'Room name violates campus guidelines' }, 400);
  }

  const combinedPurpose = `Purpose: ${purpose}\nWhy Needed: ${whyNeeded}`;
  const modPurpose = await moderateText(combinedPurpose);
  if (!modPurpose.allowed) {
    return c.json({ ok: false, error: modPurpose.reason || 'Purpose violates campus guidelines' }, 400);
  }

  const [created] = await db
    .insert(roomRequests)
    .values({
      requesterId: user.id,
      name: name.trim(),
      purpose: combinedPurpose,
      status: 'pending',
    })
    .returning();

  return c.json(
    {
      ok: true,
      message: 'Room request submitted! Admins will review your channel proposal.',
      request: {
        id: created!.id,
        name: created!.name,
        status: created!.status,
        createdAt: created!.createdAt.toISOString(),
      },
    },
    201,
  );
});

// ---------------------------------------------------------------------------
// Admin Room Management Router
// /api/admin/rooms
// ---------------------------------------------------------------------------
export const adminRoomsRouter = new Hono<AppEnv>();

adminRoomsRouter.use('*', requireAuth);
adminRoomsRouter.use('*', requireRole(['admin']));

/**
 * GET /api/admin/rooms/requests
 * Lists all pending student room requests for admin review.
 */
adminRoomsRouter.get('/requests', async (c) => {
  const reqs = await db
    .select({
      id: roomRequests.id,
      name: roomRequests.name,
      purpose: roomRequests.purpose,
      status: roomRequests.status,
      decisionNote: roomRequests.decisionNote,
      createdAt: roomRequests.createdAt,
      requesterHandle: users.handle,
    })
    .from(roomRequests)
    .innerJoin(users, eq(roomRequests.requesterId, users.id))
    .where(eq(roomRequests.status, 'pending'))
    .orderBy(desc(roomRequests.createdAt));

  return c.json({
    ok: true,
    requests: reqs.map((r) => ({
      id: r.id,
      name: r.name,
      purpose: r.purpose,
      status: r.status,
      decisionNote: r.decisionNote,
      requesterHandle: r.requesterHandle,
      createdAt: r.createdAt.toISOString(),
    })),
  });
});

/**
 * POST /api/admin/rooms/requests/:id/approve
 * Approves a student room request: creates the room with category 'requested', pins welcome message,
 * notifies student, and broadcasts to live hub.
 */
adminRoomsRouter.post('/requests/:id/approve', async (c) => {
  const adminUser = c.get('user')!;
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const parsed = approveRoomRequestSchema.safeParse(body);
  const customSlug = parsed.success ? parsed.data.slug : undefined;
  const customDesc = parsed.success ? parsed.data.description : undefined;
  const customWelcome = parsed.success ? parsed.data.pinnedWelcomeMessage : undefined;
  const customRules = parsed.success ? parsed.data.rulesBlurb : undefined;

  const [req] = await db
    .select()
    .from(roomRequests)
    .where(eq(roomRequests.id, id))
    .limit(1);

  if (!req) {
    return c.json({ ok: false, error: 'Room request not found' }, 404);
  }

  const slug =
    customSlug ||
    req.name
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);

  const roomDescription = customDesc || `Student requested room for ${req.name}`;
  const welcomeText =
    customWelcome ||
    `🎉 Welcome to #${req.name}! This room was requested by campus students and approved by college admins. Speak freely and adhere to community guidelines.`;

  // 1. Create the room
  const [createdRoom] = await db
    .insert(rooms)
    .values({
      slug,
      name: req.name,
      description: roomDescription,
      type: 'chat',
      isLocked: false,
      isArchived: false,
      createdBy: adminUser.id,
    })
    .returning();

  // 2. Pin initial welcome message from admin
  await db.insert(messages).values({
    roomId: createdRoom!.id,
    authorId: adminUser.id,
    body: welcomeText,
    status: 'visible',
  });

  // 3. Store room rules blurb / meta in settings if provided
  if (customRules || welcomeText) {
    await db
      .insert(settings)
      .values({
        key: `room_meta:${createdRoom!.id}`,
        value: {
          rulesBlurb: customRules || 'Standard Atria campus guidelines apply. Zero harassment.',
          pinnedMessage: welcomeText,
          category: 'requested',
          iconName: 'MessageSquare',
        },
      })
      .onConflictDoUpdate({
        target: settings.key,
        set: {
          value: {
            rulesBlurb: customRules || 'Standard Atria campus guidelines apply.',
            pinnedMessage: welcomeText,
            category: 'requested',
            iconName: 'MessageSquare',
          },
          updatedAt: new Date(),
        },
      });
  }

  // 4. Update request status to 'approved'
  await db
    .update(roomRequests)
    .set({
      status: 'approved',
      decidedBy: adminUser.id,
      decisionNote: `Approved and created as #${slug}`,
    })
    .where(eq(roomRequests.id, id));

  // 5. Notify the student requester
  await db.insert(notifications).values({
    userId: req.requesterId,
    type: 'room_request_approved',
    payload: {
      roomSlug: slug,
      roomName: req.name,
      message: `Your room request for #${req.name} was approved and is now live on campus!`,
    },
  });

  // 6. Audit action
  await db.insert(modActions).values({
    actorId: adminUser.id,
    action: 'approve_room_request',
    targetType: 'room',
    targetId: createdRoom!.id,
    note: `Approved student room request #${req.name} (slug: ${slug})`,
  });

  // 7. Global Broadcast to active client hubs
  hub.broadcastGlobal({
    type: 'presence',
    room: slug,
    count: 0,
  });

  return c.json({
    ok: true,
    message: `Room #${slug} created and live.`,
    room: createdRoom,
  });
});

/**
 * POST /api/admin/rooms/requests/:id/reject
 * Rejects a student room request with short reason and notifies the student.
 */
adminRoomsRouter.post('/requests/:id/reject', async (c) => {
  const adminUser = c.get('user')!;
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const parsed = rejectRoomRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Rejection reason is required' }, 400);
  }

  const [req] = await db
    .select()
    .from(roomRequests)
    .where(eq(roomRequests.id, id))
    .limit(1);

  if (!req) {
    return c.json({ ok: false, error: 'Room request not found' }, 404);
  }

  await db
    .update(roomRequests)
    .set({
      status: 'rejected',
      decidedBy: adminUser.id,
      decisionNote: parsed.data.reason,
    })
    .where(eq(roomRequests.id, id));

  // Notify student
  await db.insert(notifications).values({
    userId: req.requesterId,
    type: 'room_request_rejected',
    payload: {
      roomName: req.name,
      reason: parsed.data.reason,
      message: `Your room request for #${req.name} could not be approved: ${parsed.data.reason}`,
    },
  });

  // Audit action
  await db.insert(modActions).values({
    actorId: adminUser.id,
    action: 'reject_room_request',
    targetType: 'room_request',
    targetId: id,
    note: `Rejected room request #${req.name}: ${parsed.data.reason}`,
  });

  return c.json({ ok: true, message: 'Room request rejected.' });
});

/**
 * POST /api/admin/rooms
 * Direct room creation by admin.
 */
adminRoomsRouter.post('/', async (c) => {
  const adminUser = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = createAdminRoomSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' }, 400);
  }

  const { name, slug, description, type, isLocked, iconName, category, pinnedMessage, rulesBlurb } =
    parsed.data;

  // Check unique slug
  const [existing] = await db.select().from(rooms).where(eq(rooms.slug, slug)).limit(1);
  if (existing) {
    return c.json({ ok: false, error: `A room with slug "${slug}" already exists.` }, 400);
  }

  const [created] = await db
    .insert(rooms)
    .values({
      slug,
      name,
      description,
      type,
      isLocked,
      isArchived: false,
      createdBy: adminUser.id,
    })
    .returning();

  // If pinned message provided, insert initial message
  if (pinnedMessage) {
    await db.insert(messages).values({
      roomId: created!.id,
      authorId: adminUser.id,
      body: pinnedMessage,
      status: 'visible',
    });
  }

  // Save room metadata (category, icon, rules, pinnedMessage)
  await db
    .insert(settings)
    .values({
      key: `room_meta:${created!.id}`,
      value: {
        category,
        iconName,
        rulesBlurb: rulesBlurb || 'Campus guidelines apply.',
        pinnedMessage: pinnedMessage || '',
      },
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: {
          category,
          iconName,
          rulesBlurb: rulesBlurb || 'Campus guidelines apply.',
          pinnedMessage: pinnedMessage || '',
        },
        updatedAt: new Date(),
      },
    });

  // Audit log
  await db.insert(modActions).values({
    actorId: adminUser.id,
    action: 'admin_create_room',
    targetType: 'room',
    targetId: created!.id,
    note: `Created room #${slug} (${name})`,
  });

  return c.json({ ok: true, room: created }, 201);
});

/**
 * PATCH /api/admin/rooms/:id
 * Updates room status (lock/unlock, archive/restore, pinned meta).
 */
adminRoomsRouter.patch('/:id', async (c) => {
  const adminUser = c.get('user')!;
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const parsed = updateAdminRoomSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid room update data' }, 400);
  }

  const [room] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
  if (!room) {
    return c.json({ ok: false, error: 'Room not found' }, 404);
  }

  const updateFields: Partial<typeof rooms.$inferInsert> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
  if (parsed.data.description !== undefined) updateFields.description = parsed.data.description;
  if (parsed.data.isLocked !== undefined) updateFields.isLocked = parsed.data.isLocked;
  if (parsed.data.isArchived !== undefined) updateFields.isArchived = parsed.data.isArchived;

  const [updated] = await db.update(rooms).set(updateFields).where(eq(rooms.id, id)).returning();

  // Audit log
  await db.insert(modActions).values({
    actorId: adminUser.id,
    action: 'admin_update_room',
    targetType: 'room',
    targetId: id,
    note: `Updated room #${room.slug}`,
  });

  return c.json({ ok: true, room: updated });
});

/**
 * POST /api/admin/rooms/run-archiver
 * Trigger the inactivity archiver job manually or via test (configurable threshold in days).
 */
adminRoomsRouter.post('/run-archiver', async (c) => {
  const adminUser = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const thresholdDays = Number(body.thresholdDays) || 30;

  const result = await archiveInactiveRooms(thresholdDays, adminUser.id);

  return c.json({
    ok: true,
    message: `Archiver job executed. Archived ${result.archivedCount} inactive room(s).`,
    archivedCount: result.archivedCount,
    roomSlugs: result.roomSlugs,
  });
});
