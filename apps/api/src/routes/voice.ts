import { Hono } from 'hono';
import { z } from 'zod';
import { AccessToken, WebhookReceiver } from 'livekit-server-sdk';
import { createHmac } from 'node:crypto';
import { eq, and, gte, isNull, or, sql } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  voiceChannels,
  voiceBans,
  voiceReports,
  voicePresence,
  users,
  modActions,
  rooms,
  roomMembers,
} from '../db/schema/index.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';
import { hub } from '../lib/hub.js';

export const voiceRouter = new Hono<AppEnv>();

const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY || 'devkey';
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET || 'secretdevkey12345678901234567890';
const LIVEKIT_URL = process.env.LIVEKIT_URL || 'wss://beta.atriafiles.social';
const VOICE_IDENTITY_SECRET = process.env.VOICE_IDENTITY_SECRET || 'voice-identity-secret-key-atria-2026';

const webhookReceiver = new WebhookReceiver(LIVEKIT_API_KEY, LIVEKIT_API_SECRET);

/**
 * Derives a stable, privacy-safe opaque LiveKit identity per user:
 * HMAC(VOICE_IDENTITY_SECRET, user_id + ":" + handle_epoch)
 */
export function deriveVoiceIdentity(userId: string, handleEpoch = 1): string {
  return createHmac('sha256', VOICE_IDENTITY_SECRET)
    .update(`${userId}:${handleEpoch}`)
    .digest('hex')
    .slice(0, 32);
}

// Voice report schema
const submitVoiceReportSchema = z.object({
  reason: z.string().trim().min(3).max(100),
  details: z.string().trim().max(1000).optional(),
  participantSnapshot: z
    .array(
      z.object({
        handle: z.string(),
        role: z.string(),
        isSpeaking: z.boolean().default(false),
      }),
    )
    .default([]),
});

/**
 * Prune stale voice sessions older than 60 seconds (called on /channels query & heartbeat)
 */
async function pruneStaleVoiceSessions(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - 60_000);
    const staleRows = await db
      .select({ userId: voicePresence.userId, channelSlug: voicePresence.channelSlug })
      .from(voicePresence)
      .where(sql`${voicePresence.lastSeenAt} < ${cutoff}`);

    if (staleRows.length > 0) {
      await db.delete(voicePresence).where(sql`${voicePresence.lastSeenAt} < ${cutoff}`);
      for (const r of staleRows) {
        broadcastVoicePresence(r.channelSlug);
      }
    }
  } catch (err) {
    console.error('[voice] Error pruning stale sessions:', err);
  }
}

/**
 * GET /api/voice/health
 */
voiceRouter.get('/health', async (c) => {
  const isEnabled = process.env.VOICE_ENABLED !== 'false';
  return c.json({
    ok: true,
    enabled: isEnabled,
    livekitUrl: isEnabled ? LIVEKIT_URL : null,
  });
});

/**
 * POST /api/voice/heartbeat
 * Periodic client ping to keep active presence alive and avoid disconnect pruning
 */
voiceRouter.post('/heartbeat', requireAuth, async (c) => {
  const user = c.get('user')!;
  await db
    .update(voicePresence)
    .set({ lastSeenAt: new Date() })
    .where(eq(voicePresence.userId, user.id));

  return c.json({ ok: true });
});

/**
 * GET /api/voice/me
 * Returns current user's active voice connection state from the database.
 */
voiceRouter.get('/me', requireAuth, async (c) => {
  const user = c.get('user')!;

  // Refresh user's lastSeenAt on active check
  await db
    .update(voicePresence)
    .set({ lastSeenAt: new Date() })
    .where(eq(voicePresence.userId, user.id));

  const [presence] = await db
    .select({
      channelSlug: voicePresence.channelSlug,
      identity: voicePresence.identity,
      isMuted: voicePresence.isMuted,
      isDeafened: voicePresence.isDeafened,
      joinedAt: voicePresence.joinedAt,
      channelName: voiceChannels.name,
    })
    .from(voicePresence)
    .leftJoin(voiceChannels, eq(voicePresence.channelSlug, voiceChannels.slug))
    .where(eq(voicePresence.userId, user.id))
    .limit(1);

  if (!presence) {
    return c.json({
      ok: true,
      connected: false,
      channelSlug: null,
      channelName: null,
      joinedAt: null,
      canResume: false,
    });
  }

  return c.json({
    ok: true,
    connected: true,
    channelSlug: presence.channelSlug,
    channelName: presence.channelName || 'General Lounge Voice',
    isMuted: presence.isMuted,
    isDeafened: presence.isDeafened,
    joinedAt: presence.joinedAt.toISOString(),
    canResume: true,
  });
});

/**
 * GET /api/voice/channels
 * Returns voice channels with authoritative, deduped presence data.
 */
voiceRouter.get('/channels', async (c) => {
  await pruneStaleVoiceSessions();

  const channels = await db.select().from(voiceChannels).where(eq(voiceChannels.isLocked, false));

  // Compute live presence per channel from voice_presence table
  const presenceRows = await db
    .select({
      channelSlug: voicePresence.channelSlug,
      userId: voicePresence.userId,
      handle: users.handle,
      avatarConfig: users.avatarConfig,
    })
    .from(voicePresence)
    .innerJoin(users, eq(voicePresence.userId, users.id));

  const channelMap = new Map<string, Array<{ handle: string; avatarConfig: any }>>();
  for (const r of presenceRows) {
    if (!channelMap.has(r.channelSlug)) {
      channelMap.set(r.channelSlug, []);
    }
    const arr = channelMap.get(r.channelSlug)!;
    // Guarantee 0 duplicates invariant
    if (!arr.some((item) => item.handle === r.handle)) {
      arr.push({ handle: r.handle, avatarConfig: r.avatarConfig });
    }
  }

  return c.json({
    ok: true,
    channels: channels.map((ch) => {
      const participants = channelMap.get(ch.slug) || [];
      const activeCount = participants.length;
      const isFull = activeCount >= ch.maxParticipants;

      return {
        id: ch.id,
        slug: ch.slug,
        name: ch.name,
        description: ch.description,
        isDefault: ch.isDefault,
        maxParticipants: ch.maxParticipants,
        activeParticipantCount: activeCount,
        sampleParticipants: participants.slice(0, 3),
        canJoin: !isFull,
        reasonCode: isFull ? 'CAPACITY' : null,
        unlockAt: null,
      };
    }),
  });
});

/**
 * POST /api/voice/channels/:slug/join
 */
voiceRouter.post('/channels/:slug/join', requireAuth, async (c) => {
  const slug = c.req.param('slug');
  const currentUser = c.get('user')!;

  if (process.env.VOICE_ENABLED === 'false') {
    return c.json(
      {
        ok: false,
        error: {
          code: 'VOICE_DISABLED',
          message: 'Voice is unavailable right now.',
        },
      },
      503,
    );
  }

  let [channel] = await db
    .select()
    .from(voiceChannels)
    .where(eq(voiceChannels.slug, slug))
    .limit(1);

  if (!channel) {
    // Check if it's an active room (e.g. collab squad workspace or chat room)
    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.slug, slug))
      .limit(1);

    if (room) {
      // If private collab_thread or dm, ensure user is a member or admin
      if (room.type === 'collab_thread' || room.type === 'dm') {
        const [membership] = await db
          .select()
          .from(roomMembers)
          .where(and(eq(roomMembers.roomId, room.id), eq(roomMembers.userId, currentUser.id)))
          .limit(1);

        if (!membership && !['mod', 'admin'].includes(currentUser.role)) {
          return c.json({ ok: false, error: { code: 'FORBIDDEN', message: 'You are not a member of this squad workspace' } }, 403);
        }
      }

      // Auto-insert or resolve voiceChannel for this room
      const [insertedChannel] = await db
        .insert(voiceChannels)
        .values({
          slug: room.slug,
          name: `${room.name} Voice`,
          description: `Private voice channel for ${room.name}`,
          maxParticipants: 15,
          isLocked: false,
        })
        .onConflictDoNothing()
        .returning();

      channel = insertedChannel || (await db.select().from(voiceChannels).where(eq(voiceChannels.slug, slug)).limit(1).then(r => r[0]));
    }
  }

  if (!channel) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'CHANNEL_NOT_FOUND',
          message: 'Voice channel not found',
        },
      },
      404,
    );
  }

  // Check voice suspension
  const now = new Date();
  const [activeBan] = await db
    .select()
    .from(voiceBans)
    .where(
      and(
        eq(voiceBans.userId, currentUser.id),
        or(eq(voiceBans.channelSlug, 'global'), eq(voiceBans.channelSlug, slug)),
        or(isNull(voiceBans.until), gte(voiceBans.until, now)),
      ),
    )
    .limit(1);

  if (activeBan) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'BANNED',
          message: `You are suspended from voice: ${activeBan.reason}`,
        },
      },
      403,
    );
  }

  // Stable, opaque identity
  const stableIdentity = deriveVoiceIdentity(currentUser.id, 1);

  // Authoritative Upsert into voice_presence table
  await db
    .insert(voicePresence)
    .values({
      userId: currentUser.id,
      channelSlug: slug,
      identity: stableIdentity,
      isMuted: true,
      isDeafened: false,
      lastSeenAt: now,
    })
    .onConflictDoUpdate({
      target: voicePresence.userId,
      set: {
        channelSlug: slug,
        identity: stableIdentity,
        lastSeenAt: now,
      },
    });

  // Generate LiveKit token with stable identity
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: stableIdentity,
    name: currentUser.handle,
    ttl: '60m',
    metadata: JSON.stringify({
      handle: currentUser.handle,
      avatarConfig: currentUser.avatarConfig,
      role: currentUser.role,
    }),
  });

  at.addGrant({
    roomJoin: true,
    room: slug,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  const token = await at.toJwt();

  // Broadcast presence update via WebSocket
  broadcastVoicePresence(slug);

  return c.json({
    ok: true,
    token,
    serverUrl: LIVEKIT_URL,
    identity: stableIdentity,
    channel: {
      slug: channel.slug,
      name: channel.name,
      maxParticipants: channel.maxParticipants,
    },
  });
});

/**
 * POST /api/voice/leave
 */
voiceRouter.post('/leave', requireAuth, async (c) => {
  const currentUser = c.get('user')!;

  const [presence] = await db
    .select()
    .from(voicePresence)
    .where(eq(voicePresence.userId, currentUser.id))
    .limit(1);

  if (presence) {
    await db.delete(voicePresence).where(eq(voicePresence.userId, currentUser.id));
    broadcastVoicePresence(presence.channelSlug);
  }

  return c.json({ ok: true });
});

/**
 * POST /api/voice/channels/:slug/leave
 */
voiceRouter.post('/channels/:slug/leave', requireAuth, async (c) => {
  const currentUser = c.get('user')!;
  const slug = c.req.param('slug');

  await db.delete(voicePresence).where(eq(voicePresence.userId, currentUser.id));
  broadcastVoicePresence(slug);

  return c.json({ ok: true });
});

/**
 * Helper to broadcast updated voice presence over WebSocket hub
 */
async function broadcastVoicePresence(channelSlug: string) {
  try {
    const presenceList = await db
      .select({
        handle: users.handle,
        avatarConfig: users.avatarConfig,
      })
      .from(voicePresence)
      .innerJoin(users, eq(voicePresence.userId, users.id))
      .where(eq(voicePresence.channelSlug, channelSlug));

    // Deduplicate
    const uniqueHandles = new Set<string>();
    const samples: Array<{ handle: string; avatarConfig: any }> = [];

    for (const p of presenceList) {
      if (!uniqueHandles.has(p.handle)) {
        uniqueHandles.add(p.handle);
        samples.push(p);
      }
    }

    hub.broadcast(`voice:${channelSlug}`, {
      type: 'voice_presence' as any,
      channelSlug,
      count: uniqueHandles.size,
      samples: samples.slice(0, 3),
    });
  } catch (err) {
    console.error('[voice:presence] Broadcast error:', err);
  }
}

/**
 * POST /api/voice/webhook
 */
voiceRouter.post('/webhook', async (c) => {
  const body = await c.req.text();
  const authHeader = c.req.header('Authorization');

  try {
    const event = await webhookReceiver.receive(body, authHeader);

    if (event.event === 'participant_left' && event.participant?.identity) {
      await db.delete(voicePresence).where(eq(voicePresence.identity, event.participant.identity));
      if (event.room?.name) {
        broadcastVoicePresence(event.room.name);
      }
    }

    return c.text('ok', 200);
  } catch {
    return c.text('Invalid webhook signature', 401);
  }
});

/**
 * POST /api/voice/channels/:slug/report
 */
voiceRouter.post('/channels/:slug/report', requireAuth, async (c) => {
  const slug = c.req.param('slug');
  const currentUser = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = submitVoiceReportSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid voice report data' }, 400);
  }

  const { reason, details, participantSnapshot } = parsed.data;

  const [report] = await db
    .insert(voiceReports)
    .values({
      reporterId: currentUser.id,
      channelSlug: slug,
      reason,
      details,
      participantSnapshot,
      status: 'open',
    })
    .returning();

  return c.json({
    ok: true,
    reportId: report!.id,
    message: 'Voice report registered with participant snapshot.',
  });
});

/**
 * POST /api/voice/mod/ban
 */
voiceRouter.post('/mod/ban', requireAuth, requireRole(['mod', 'admin']), async (c) => {
  const mod = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const { targetHandle, channelSlug = 'global', durationMinutes, reason } = body;

  const [targetUser] = await db.select().from(users).where(eq(users.handle, targetHandle)).limit(1);
  if (!targetUser) {
    return c.json({ ok: false, error: 'User handle not found' }, 404);
  }

  const until = durationMinutes ? new Date(Date.now() + durationMinutes * 60 * 1000) : null;

  await db.insert(voiceBans).values({
    userId: targetUser.id,
    channelSlug,
    until,
    reason: reason || 'Voice safety violation',
    actorId: mod.id,
  });

  // Remove presence immediately
  await db.delete(voicePresence).where(eq(voicePresence.userId, targetUser.id));

  await db.insert(modActions).values({
    actorId: mod.id,
    action: 'voice_ban',
    targetType: 'user',
    targetId: targetUser.id,
    note: `Voice ban applied to @${targetUser.handle} for ${durationMinutes || 'permanent'} minutes`,
  });

  return c.json({ ok: true, message: `Voice ban applied to @${targetUser.handle}` });
});
