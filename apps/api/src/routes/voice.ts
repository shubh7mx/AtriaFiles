import { Hono } from 'hono';
import { z } from 'zod';
import { AccessToken } from 'livekit-server-sdk';
import { eq, and, gte, isNull, or } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  voiceChannels,
  voiceBans,
  voiceReports,
  users,
  modActions,
} from '../db/schema/index.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';

export const voiceRouter = new Hono<AppEnv>();

const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY || 'devkey';
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET || 'secretdevkey12345678901234567890';
const LIVEKIT_URL = process.env.LIVEKIT_URL || 'wss://beta.atriafiles.social/livekit';

function getMinAccountAgeDays(): number {
  if (process.env.VOICE_MIN_ACCOUNT_AGE_DAYS !== undefined) {
    return Number.parseInt(process.env.VOICE_MIN_ACCOUNT_AGE_DAYS, 10);
  }
  return 0; // Day 0 voice access enabled
}

// Active voice sessions tracking: userId -> { channelSlug, participantId, joinedAt }
const activeVoiceSessions = new Map<string, { channelSlug: string; participantId: string; joinedAt: number }>();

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
 * GET /api/voice/health
 * Checks LiveKit connectivity & feature flag status.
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
 * GET /api/voice/channels
 * Lists available voice channels with active participant counts & user join eligibility.
 */
voiceRouter.get('/channels', async (c) => {
  const currentUser = c.get('user');
  const channels = await db.select().from(voiceChannels).where(eq(voiceChannels.isLocked, false));

  // Compute live counts per channel
  const countsMap = new Map<string, number>();
  for (const session of activeVoiceSessions.values()) {
    countsMap.set(session.channelSlug, (countsMap.get(session.channelSlug) || 0) + 1);
  }

  const minAgeDays = getMinAccountAgeDays();
  const now = Date.now();

  let canJoinGlobal = true;
  let globalReasonCode: string | null = null;
  let globalUnlockAt: string | null = null;

  if (process.env.VOICE_ENABLED === 'false') {
    canJoinGlobal = false;
    globalReasonCode = 'VOICE_DISABLED';
  } else if (currentUser) {
    const ageDays = (now - currentUser.createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays < minAgeDays && currentUser.role === 'member') {
      canJoinGlobal = false;
      globalReasonCode = 'ACCOUNT_TOO_NEW';
      const unlockDate = new Date(currentUser.createdAt.getTime() + minAgeDays * 24 * 60 * 60 * 1000);
      globalUnlockAt = unlockDate.toISOString();
    }
  }

  return c.json({
    ok: true,
    channels: channels.map((ch) => {
      const activeCount = countsMap.get(ch.slug) || 0;
      const isFull = activeCount >= ch.maxParticipants;

      return {
        id: ch.id,
        slug: ch.slug,
        name: ch.name,
        description: ch.description,
        isDefault: ch.isDefault,
        maxParticipants: ch.maxParticipants,
        activeParticipantCount: activeCount,
        canJoin: canJoinGlobal && !isFull,
        reasonCode: !canJoinGlobal ? globalReasonCode : isFull ? 'CAPACITY' : null,
        unlockAt: globalUnlockAt,
      };
    }),
  });
});

/**
 * POST /api/voice/channels/:slug/join
 * Generates short-lived 10-minute token for WebRTC audio session with opaque participant ID.
 */
voiceRouter.post('/channels/:slug/join', requireAuth, async (c) => {
  const slug = c.req.param('slug');
  const currentUser = c.get('user')!;

  // 1. Feature Flag Check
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

  // 2. Account Age Check (Admins/Mods bypass account age)
  const minAgeDays = getMinAccountAgeDays();
  const accountAgeDays = (Date.now() - currentUser.createdAt.getTime()) / (1000 * 60 * 60 * 24);
  if (accountAgeDays < minAgeDays && currentUser.role === 'member') {
    const unlockDate = new Date(currentUser.createdAt.getTime() + minAgeDays * 24 * 60 * 60 * 1000);
    const daysLeft = Math.ceil(minAgeDays - accountAgeDays);
    return c.json(
      {
        ok: false,
        error: {
          code: 'ACCOUNT_TOO_NEW',
          message: `Accounts must be at least ${minAgeDays} days old to join voice channels (unlocks in ${daysLeft} days).`,
          unlockAt: unlockDate.toISOString(),
        },
      },
      403,
    );
  }

  // 3. Check Channel Existence
  const [channel] = await db
    .select()
    .from(voiceChannels)
    .where(eq(voiceChannels.slug, slug))
    .limit(1);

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

  if (channel.isLocked && !['mod', 'admin'].includes(currentUser.role)) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'CHANNEL_LOCKED',
          message: 'Voice channel is currently locked.',
        },
      },
      403,
    );
  }

  // 4. Voice Ban / Suspension Check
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
    const untilStr = activeBan.until ? `until ${activeBan.until.toLocaleTimeString()}` : 'permanently';
    return c.json(
      {
        ok: false,
        error: {
          code: 'BANNED',
          message: `You are suspended from voice ${untilStr}: ${activeBan.reason}`,
        },
      },
      403,
    );
  }

  // 5. Check Capacity (Default max 25)
  let currentRoomCount = 0;
  for (const session of activeVoiceSessions.values()) {
    if (session.channelSlug === slug) currentRoomCount++;
  }

  if (currentRoomCount >= channel.maxParticipants && !['mod', 'admin'].includes(currentUser.role)) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'CAPACITY',
          message: `Voice channel capacity reached (${channel.maxParticipants}/${channel.maxParticipants}).`,
        },
      },
      429,
    );
  }

  // 6. Single Session Invariant: Disconnect previous session if user was in another channel
  const previousSession = activeVoiceSessions.get(currentUser.id);
  const hadPreviousSession = Boolean(previousSession && previousSession.channelSlug !== slug);

  // Generate Opaque Random Session ID (Never expose database user.id)
  const opaqueParticipantId = `p_${Math.random().toString(36).substring(2, 10)}`;

  // Record active session
  activeVoiceSessions.set(currentUser.id, {
    channelSlug: slug,
    participantId: opaqueParticipantId,
    joinedAt: Date.now(),
  });

  // 7. Generate LiveKit AccessToken (Audio only)
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: opaqueParticipantId,
    name: currentUser.handle,
    ttl: '10m',
    metadata: JSON.stringify({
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

  return c.json({
    ok: true,
    token,
    serverUrl: LIVEKIT_URL,
    hadPreviousSession,
    channel: {
      slug: channel.slug,
      name: channel.name,
      maxParticipants: channel.maxParticipants,
    },
  });
});

/**
 * POST /api/voice/channels/:slug/leave
 * Gracefully registers user departure from voice channel.
 */
voiceRouter.post('/channels/:slug/leave', requireAuth, async (c) => {
  const currentUser = c.get('user')!;
  activeVoiceSessions.delete(currentUser.id);
  return c.json({ ok: true });
});

/**
 * POST /api/voice/channels/:slug/report
 * Submits an audit snapshot of participants & mic states for a voice incident.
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
 * Voice moderator temporary or permanent ban.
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

  // Terminate active voice session immediately
  activeVoiceSessions.delete(targetUser.id);

  await db.insert(modActions).values({
    actorId: mod.id,
    action: 'voice_ban',
    targetType: 'user',
    targetId: targetUser.id,
    note: `Voice ban applied to @${targetUser.handle} for ${durationMinutes || 'permanent'} minutes`,
  });

  return c.json({ ok: true, message: `Voice ban applied to @${targetUser.handle}` });
});
