import { Hono } from 'hono';
import { AccessToken } from 'livekit-server-sdk';
import { eq, and, desc, sql, gte, inArray } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  stages,
  stageModerators,
  stageReminders,
  stageQuestions,
  stageBans,
  users,
  notifications,
  userStrikes,
} from '../db/schema/index.js';
import {
  requestStageSchema,
  submitQuestionSchema,
  type StageDto,
} from '@atrifiles/shared';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { moderateText } from '../lib/hub.js';

export const stagesRouter = new Hono<AppEnv>();

const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY || 'devkey';
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET || 'secretdevkey12345678901234567890';
const LIVEKIT_URL = process.env.LIVEKIT_URL || 'ws://localhost:7880';

// In-memory speaking queue and reactions accumulator for active stages
interface HandRaiseEntry {
  userId: string;
  handle: string;
  avatarConfig?: any;
  raisedAt: number;
}
const stageHandQueues = new Map<string, Map<string, HandRaiseEntry>>(); // stageId -> (userId -> entry)
const stageActiveSpeakers = new Map<string, Set<string>>(); // stageId -> Set<userId>

/**
 * GET /api/stages
 * Lists upcoming & live approved stages.
 */
stagesRouter.get('/', async (c) => {
  const currentUser = c.get('user');

  const rows = await db
    .select({
      stage: stages,
      hostHandle: users.handle,
      hostAvatarConfig: users.avatarConfig,
    })
    .from(stages)
    .innerJoin(users, eq(stages.hostId, users.id))
    .where(inArray(stages.status, ['approved', 'live']))
    .orderBy(stages.startsAt)
    .limit(30);

  const stageIds = rows.map((r) => r.stage.id);

  // Check reminder subscriptions for current user
  const reminderSet = new Set<string>();
  if (currentUser && stageIds.length > 0) {
    const reminders = await db
      .select({ stageId: stageReminders.stageId })
      .from(stageReminders)
      .where(and(eq(stageReminders.userId, currentUser.id), inArray(stageReminders.stageId, stageIds)));
    reminders.forEach((r) => reminderSet.add(r.stageId));
  }

  const dtos: StageDto[] = rows.map(({ stage, hostHandle, hostAvatarConfig }) => ({
    id: stage.id,
    title: stage.title,
    description: stage.description,
    category: stage.category,
    startsAt: stage.startsAt.toISOString(),
    durationMinutes: stage.durationMinutes,
    expectedSize: stage.expectedSize,
    maxSpeakers: stage.maxSpeakers,
    allowQuestions: stage.allowQuestions,
    facultyAllowed: stage.facultyAllowed,
    status: stage.status as any,
    hostHandle,
    hostAvatarConfig,
    speakerCount: stage.speakerCount,
    peakListeners: stage.peakListeners,
    hasReminder: reminderSet.has(stage.id),
    userRole: currentUser?.id === stage.hostId ? 'host' : 'listener',
    handRaised: false,
    createdAt: stage.createdAt.toISOString(),
  }));

  return c.json({ ok: true, stages: dtos });
});

/**
 * POST /api/stages/request
 * Submits a new stage request (with 24h advance validation & moderator invitations).
 */
stagesRouter.post('/request', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  // 1. Eligibility Check (Account age >= 7 days, no active strikes, verified)
  const accountAgeDays = (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24);
  if (accountAgeDays < 7 && user.role === 'member') {
    return c.json({ ok: false, error: 'Accounts must be at least 7 days old to request stages.' }, 403);
  }

  const [activeStrike] = await db
    .select()
    .from(userStrikes)
    .where(and(eq(userStrikes.userId, user.id), gte(userStrikes.expiresAt, new Date())))
    .limit(1);

  if (activeStrike && user.role === 'member') {
    return c.json({ ok: false, error: 'Cannot host stages with an active community strike.' }, 403);
  }

  // 2. Request limits: max 1 pending request per user
  const [pendingCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(stages)
    .where(and(eq(stages.hostId, user.id), eq(stages.status, 'pending_review')));

  if (Number(pendingCount?.count || 0) >= 1 && user.role === 'member') {
    return c.json({ ok: false, error: 'You already have 1 stage pending review.' }, 429);
  }

  const parsed = requestStageSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' }, 400);
  }

  const {
    title,
    description,
    category,
    startsAt: startsAtStr,
    durationMinutes,
    expectedSize,
    maxSpeakers,
    allowQuestions,
    proposedModeratorHandles,
  } = parsed.data;

  const startsAt = new Date(startsAtStr);
  const now = new Date();

  // 3. Validation: At least 24h ahead for members
  const diffHours = (startsAt.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (diffHours < 24 && user.role === 'member') {
    return c.json({ ok: false, error: 'Stages must be scheduled at least 24 hours in advance.' }, 400);
  }

  if (diffHours > 30 * 24) {
    return c.json({ ok: false, error: 'Stages cannot be scheduled more than 30 days ahead.' }, 400);
  }

  // 4. Content moderation check on title and description
  const modTitle = await moderateText(title);
  if (!modTitle.allowed) {
    return c.json({ ok: false, error: modTitle.reason || 'Title violates guidelines' }, 400);
  }

  const modDesc = await moderateText(description);
  if (!modDesc.allowed) {
    return c.json({ ok: false, error: modDesc.reason || 'Description violates guidelines' }, 400);
  }

  // 5. Create stage record
  const [createdStage] = await db
    .insert(stages)
    .values({
      hostId: user.id,
      title,
      description,
      category,
      startsAt,
      durationMinutes,
      expectedSize,
      maxSpeakers,
      allowQuestions,
      facultyAllowed: true,
      status: 'pending_review',
    })
    .returning();

  // 6. Invite proposed moderators
  if (proposedModeratorHandles.length > 0) {
    const modUsers = await db
      .select({ id: users.id, handle: users.handle })
      .from(users)
      .where(inArray(users.handle, proposedModeratorHandles));

    for (const mu of modUsers) {
      if (mu.id !== user.id) {
        await db
          .insert(stageModerators)
          .values({
            stageId: createdStage!.id,
            userId: mu.id,
            status: 'invited',
          })
          .onConflictDoNothing();

        // Send in-app notification to invited moderator
        await db.insert(notifications).values({
          userId: mu.id,
          type: 'stage_mod_invite',
          payload: {
            stageId: createdStage!.id,
            title: createdStage!.title,
            hostHandle: user.handle,
          },
        });
      }
    }
  }

  return c.json(
    {
      ok: true,
      stage: createdStage,
      message: 'Stage request submitted for review.',
    },
    201,
  );
});

/**
 * POST /api/stages/:id/remind
 * Toggle reminder for an upcoming stage.
 */
stagesRouter.post('/:id/remind', requireAuth, async (c) => {
  const stageId = c.req.param('id');
  const user = c.get('user')!;

  const [existing] = await db
    .select()
    .from(stageReminders)
    .where(and(eq(stageReminders.stageId, stageId), eq(stageReminders.userId, user.id)))
    .limit(1);

  if (existing) {
    await db
      .delete(stageReminders)
      .where(and(eq(stageReminders.stageId, stageId), eq(stageReminders.userId, user.id)));
    return c.json({ ok: true, hasReminder: false });
  } else {
    await db.insert(stageReminders).values({
      stageId,
      userId: user.id,
    });
    return c.json({ ok: true, hasReminder: true });
  }
});

/**
 * POST /api/stages/:id/join
 * Join a live stage as listener, speaker, moderator, or host.
 */
stagesRouter.post('/:id/join', requireAuth, async (c) => {
  const stageId = c.req.param('id');
  const user = c.get('user')!;

  const [stage] = await db.select().from(stages).where(eq(stages.id, stageId)).limit(1);
  if (!stage) {
    return c.json({ ok: false, error: 'Stage not found' }, 404);
  }

  // Check stage ban
  const [banned] = await db
    .select()
    .from(stageBans)
    .where(and(eq(stageBans.stageId, stageId), eq(stageBans.userId, user.id)))
    .limit(1);

  if (banned) {
    return c.json({ ok: false, error: 'You have been removed from this stage.' }, 403);
  }

  // Determine role
  let userRole: 'host' | 'moderator' | 'speaker' | 'listener' = 'listener';
  if (user.id === stage.hostId) {
    userRole = 'host';
  } else {
    const [modEntry] = await db
      .select()
      .from(stageModerators)
      .where(
        and(
          eq(stageModerators.stageId, stageId),
          eq(stageModerators.userId, user.id),
          eq(stageModerators.status, 'accepted'),
        ),
      )
      .limit(1);

    if (modEntry || user.role === 'admin' || user.role === 'mod') {
      userRole = 'moderator';
    } else {
      const activeSpeakers = stageActiveSpeakers.get(stageId);
      if (activeSpeakers && activeSpeakers.has(user.id)) {
        userRole = 'speaker';
      }
    }
  }

  const canPublish = userRole === 'host' || userRole === 'moderator' || userRole === 'speaker';

  // Generate LiveKit token
  const opaqueParticipantId = `p_stage_${Math.random().toString(36).substring(2, 10)}`;

  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: opaqueParticipantId,
    name: user.handle,
    ttl: '30m',
    metadata: JSON.stringify({
      avatarConfig: user.avatarConfig,
      role: userRole,
    }),
  });

  at.addGrant({
    roomJoin: true,
    room: `stage_${stage.id}`,
    canPublish,
    canSubscribe: true,
    canPublishData: true,
  });

  const token = await at.toJwt();

  return c.json({
    ok: true,
    token,
    serverUrl: LIVEKIT_URL,
    userRole,
    canPublish,
  });
});

/**
 * POST /api/stages/:id/raise-hand
 * Listener requests permission to speak.
 */
stagesRouter.post('/:id/raise-hand', requireAuth, async (c) => {
  const stageId = c.req.param('id');
  const user = c.get('user')!;

  if (!stageHandQueues.has(stageId)) {
    stageHandQueues.set(stageId, new Map());
  }
  const queue = stageHandQueues.get(stageId)!;

  queue.set(user.id, {
    userId: user.id,
    handle: user.handle,
    avatarConfig: user.avatarConfig,
    raisedAt: Date.now(),
  });

  return c.json({ ok: true, handRaised: true, position: queue.size });
});

/**
 * POST /api/stages/:id/lower-hand
 * Listener lowers their hand.
 */
stagesRouter.post('/:id/lower-hand', requireAuth, async (c) => {
  const stageId = c.req.param('id');
  const user = c.get('user')!;

  const queue = stageHandQueues.get(stageId);
  if (queue) {
    queue.delete(user.id);
  }

  return c.json({ ok: true, handRaised: false });
});

/**
 * POST /api/stages/:id/promote-speaker
 * Host or moderator invites a listener to speak.
 */
stagesRouter.post('/:id/promote-speaker', requireAuth, async (c) => {
  const stageId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const { targetUserId } = body;

  const [stage] = await db.select().from(stages).where(eq(stages.id, stageId)).limit(1);
  if (!stage) return c.json({ ok: false, error: 'Stage not found' }, 404);

  const isHost = stage.hostId === user.id;
  const isMod = ['mod', 'admin'].includes(user.role);
  if (!isHost && !isMod) {
    return c.json({ ok: false, error: 'Forbidden' }, 403);
  }

  if (!stageActiveSpeakers.has(stageId)) {
    stageActiveSpeakers.set(stageId, new Set());
  }
  const speakers = stageActiveSpeakers.get(stageId)!;

  if (speakers.size >= stage.maxSpeakers) {
    return c.json({ ok: false, error: `Speaker limit reached (${stage.maxSpeakers} max).` }, 400);
  }

  speakers.add(targetUserId);

  // Remove from hand queue
  const queue = stageHandQueues.get(stageId);
  if (queue) queue.delete(targetUserId);

  return c.json({ ok: true, message: 'User invited to speak.' });
});

/**
 * POST /api/stages/:id/questions
 * Submit a Q&A question during the stage.
 */
stagesRouter.post('/:id/questions', requireAuth, async (c) => {
  const stageId = c.req.param('id');
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = submitQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid question' }, 400);
  }

  const { body: questionBody, showHandle } = parsed.data;

  // Rate limit: max 3 questions per stage per user
  const [qCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(stageQuestions)
    .where(and(eq(stageQuestions.stageId, stageId), eq(stageQuestions.authorId, user.id)));

  if (Number(qCount?.count || 0) >= 3) {
    return c.json({ ok: false, error: 'Maximum 3 questions allowed per stage.' }, 429);
  }

  const modResult = await moderateText(questionBody);
  if (!modResult.allowed) {
    return c.json({ ok: false, error: modResult.reason || 'Question violates guidelines' }, 400);
  }

  const [createdQ] = await db
    .insert(stageQuestions)
    .values({
      stageId,
      authorId: user.id,
      body: questionBody,
      showHandle,
      upvotes: 1,
      status: 'open',
    })
    .returning();

  return c.json({ ok: true, question: createdQ }, 201);
});

/**
 * GET /api/stages/:id/questions
 * Lists Q&A questions for a stage.
 */
stagesRouter.get('/:id/questions', async (c) => {
  const stageId = c.req.param('id');
  const currentUser = c.get('user');

  const questions = await db
    .select({
      id: stageQuestions.id,
      body: stageQuestions.body,
      upvotes: stageQuestions.upvotes,
      pinned: stageQuestions.pinned,
      status: stageQuestions.status,
      showHandle: stageQuestions.showHandle,
      authorHandle: users.handle,
      authorId: stageQuestions.authorId,
      createdAt: stageQuestions.createdAt,
    })
    .from(stageQuestions)
    .innerJoin(users, eq(stageQuestions.authorId, users.id))
    .where(and(eq(stageQuestions.stageId, stageId), sql`${stageQuestions.status} != 'hidden'`))
    .orderBy(desc(stageQuestions.pinned), desc(stageQuestions.upvotes));

  const isMod = currentUser && ['mod', 'admin'].includes(currentUser.role);

  const formatted = questions.map((q) => ({
    id: q.id,
    body: q.body,
    upvotes: q.upvotes,
    pinned: q.pinned,
    status: q.status,
    authorHandle: isMod || q.showHandle || currentUser?.id === q.authorId ? q.authorHandle : 'Listener',
    isMine: currentUser?.id === q.authorId,
    createdAt: q.createdAt.toISOString(),
  }));

  return c.json({ ok: true, questions: formatted });
});
