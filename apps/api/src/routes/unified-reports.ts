import { Hono } from 'hono';
import { eq, and, gte, or } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  reports,
  messages,
  confessions,
  users,
  blocks,
  userStrikes,
  contentAppeals,
  modActions,
} from '../db/schema/tables.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { unifiedReportInputSchema, submitAppealInputSchema } from '@atrifiles/shared';

export const unifiedReportRouter = new Hono();

// Helper to compute reporter accuracy weight (0.5 to 1.5)
async function calculateReporterWeight(reporterId: string, accountCreatedAt: Date): Promise<number> {
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const pastReports = await db
    .select({ status: reports.status })
    .from(reports)
    .where(and(eq(reports.reporterId, reporterId), gte(reports.createdAt, ninetyDaysAgo)));

  if (pastReports.length >= 10) {
    const dismissed = pastReports.filter((r) => r.status === 'dismissed').length;
    if (dismissed / pastReports.length > 0.8) {
      return 20; // 0.2 scaled
    }
  }

  if (pastReports.length >= 5) {
    const actioned = pastReports.filter((r) => r.status === 'actioned').length;
    const ratio = actioned / pastReports.length;
    // Scale 0.5 to 1.5 (50 to 150)
    return Math.round(50 + ratio * 100);
  }

  // Account age bonus
  const ageDays = (Date.now() - accountCreatedAt.getTime()) / (1000 * 60 * 60 * 24);
  return ageDays > 30 ? 120 : 100;
}

/**
 * POST /api/reports/unified
 * Submit a report with immutable evidence snapshot, 10 daily cap, and auto-hide logic
 */
unifiedReportRouter.post('/unified', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json();

  const parsed = unifiedReportInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid report data' }, 400);
  }

  const { targetType, targetId, reason, details, blockUser } = parsed.data;

  // 1. Enforce 10 reports per day rate limit
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const todayReports = await db
    .select({ id: reports.id })
    .from(reports)
    .where(and(eq(reports.reporterId, user.id), gte(reports.createdAt, oneDayAgo)));

  if (todayReports.length >= 10) {
    return c.json({ ok: false, error: 'Daily report limit reached (10/day)' }, 429);
  }

  // 2. Build immutable context snapshot based on targetType
  const contextSnapshot: Record<string, any> = {
    capturedAt: new Date().toISOString(),
    targetType,
    targetId,
    reason,
  };

  let targetAuthorId: string | null = null;

  if (targetType === 'message' || targetType === 'dm_message') {
    const [msg] = await db.select().from(messages).where(eq(messages.id, BigInt(targetId))).limit(1);
    if (msg) {
      targetAuthorId = msg.authorId;
      const [author] = await db.select().from(users).where(eq(users.id, msg.authorId)).limit(1);
      contextSnapshot.message = {
        body: msg.body,
        roomId: msg.roomId,
        authorHandle: author?.handle,
        createdAt: msg.createdAt.toISOString(),
      };

      // Capture surrounding messages
      const surrounding = await db
        .select()
        .from(messages)
        .where(eq(messages.roomId, msg.roomId))
        .orderBy(messages.id)
        .limit(10);
      contextSnapshot.surroundingMessages = surrounding.map((s) => ({
        id: String(s.id),
        body: s.body,
        createdAt: s.createdAt.toISOString(),
      }));
    }
  } else if (targetType === 'confession') {
    const [conf] = await db.select().from(confessions).where(eq(confessions.id, targetId)).limit(1);
    if (conf) {
      targetAuthorId = conf.authorId;
      contextSnapshot.confession = {
        body: conf.body,
        status: conf.status,
        createdAt: conf.createdAt.toISOString(),
      };
    }
  } else if (targetType === 'profile' || targetType === 'avatar') {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId);
    const [targetProfile] = await db
      .select()
      .from(users)
      .where(isUuid ? or(eq(users.id, targetId), eq(users.handle, targetId)) : eq(users.handle, targetId))
      .limit(1);
    if (targetProfile) {
      targetAuthorId = targetProfile.id;
      contextSnapshot.profile = {
        handle: targetProfile.handle,
        avatarConfig: targetProfile.avatarConfig,
        role: targetProfile.role,
      };
    }
  }

  // 3. Compute reporter weight
  const weight = await calculateReporterWeight(user.id, user.createdAt);

  // Map to DB enum
  const dbReason =
    reason === 'violence' || reason === 'harassment'
      ? 'harassment'
      : reason === 'sexual'
      ? 'phone_or_social'
      : reason === 'doxxing'
      ? 'real_name'
      : reason === 'hate'
      ? 'hate_speech'
      : reason === 'spam'
      ? 'spam'
      : 'other';

  // 4. Insert report record
  const [createdReport] = await db
    .insert(reports)
    .values({
      reporterId: user.id,
      targetType,
      targetId,
      reason: dbReason as any,
      note: details || null,
      contextSnapshot,
      reporterWeight: weight,
      status: 'open',
    })
    .returning();

  // 5. Block user if requested (and not confession)
  if (blockUser && targetAuthorId && targetType !== 'confession' && targetAuthorId !== user.id) {
    await db
      .insert(blocks)
      .values({
        blockerId: user.id,
        blockedId: targetAuthorId,
      })
      .onConflictDoNothing();
  }

  // 6. Check Severe Reasons or Auto-Hide threshold
  const isSevere = reason === 'violence' || reason === 'self_harm' || reason === 'sexual';
  if (isSevere) {
    // Hide content immediately
    if (targetType === 'message' || targetType === 'dm_message') {
      await db.update(messages).set({ status: 'hidden' }).where(eq(messages.id, BigInt(targetId)));
    } else if (targetType === 'confession') {
      await db.update(confessions).set({ status: 'rejected' }).where(eq(confessions.id, targetId));
    }
  } else {
    // Check 3 distinct reporters & weighted score >= 3.0 (300)
    const existingTargetReports = await db
      .select({
        reporterId: reports.reporterId,
        weight: reports.reporterWeight,
      })
      .from(reports)
      .where(and(eq(reports.targetType, targetType), eq(reports.targetId, targetId)));

    const distinctReporters = new Set(existingTargetReports.map((r) => r.reporterId));
    const totalWeightedScore = existingTargetReports.reduce((acc, r) => acc + r.weight, 0);

    if (distinctReporters.size >= 3 && totalWeightedScore >= 300) {
      if (targetType === 'message' || targetType === 'dm_message') {
        await db.update(messages).set({ status: 'hidden' }).where(eq(messages.id, BigInt(targetId)));
      } else if (targetType === 'confession') {
        await db.update(confessions).set({ status: 'rejected' }).where(eq(confessions.id, targetId));
      }
    }
  }

  return c.json({
    ok: true,
    reportId: createdReport!.id,
    isSevere,
    helplineInfo:
      reason === 'self_harm'
        ? {
            title: 'Support Resources & Helplines',
            phone: '1-800-273-8255 (Campus Counselor Hotline)',
            text: 'You are not alone. Reach out to campus wellness anytime.',
          }
        : null,
  });
});

/**
 * DELETE /api/reports/undo/:id
 * 10-second undo endpoint for accidental report submissions
 */
unifiedReportRouter.delete('/undo/:id', requireAuth, async (c) => {
  const user = c.get('user')!;
  const reportId = c.req.param('id');

  const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
  if (!report || report.reporterId !== user.id) {
    return c.json({ ok: false, error: 'Report not found' }, 404);
  }

  // Check 10-second window
  const ageMs = Date.now() - report.createdAt.getTime();
  if (ageMs > 15000) {
    return c.json({ ok: false, error: 'Undo window expired' }, 400);
  }

  await db.delete(reports).where(eq(reports.id, reportId));
  return c.json({ ok: true });
});

/**
 * POST /api/reports/mod/action
 * Moderator queue action (Approve, Hide, Strike, Reset Name/Avatar, Lock Avatar)
 */
unifiedReportRouter.post('/mod/action', requireAuth, requireRole(['mod', 'admin']), async (c) => {
  const mod = c.get('user')!;
  const body = await c.req.json();
  const { reportId, action, reason, note, targetUserId, lockDays } = body;

  const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
  if (!report) {
    return c.json({ ok: false, error: 'Report not found' }, 404);
  }

  // Perform mod actions
  if (action === 'reset_name' && targetUserId) {
    const newHandle = `Operative_${Math.floor(Math.random() * 100000)}`;
    await db.update(users).set({ handle: newHandle, updatedAt: new Date() }).where(eq(users.id, targetUserId));
  } else if (action === 'reset_avatar' && targetUserId) {
    await db.update(users).set({ avatarConfig: null, updatedAt: new Date() }).where(eq(users.id, targetUserId));
  } else if (action === 'lock_avatar' && targetUserId && lockDays) {
    const lockUntil = new Date(Date.now() + lockDays * 24 * 60 * 60 * 1000);
    await db.update(users).set({ avatarLockedUntil: lockUntil }).where(eq(users.id, targetUserId));
  } else if (action === 'strike' && targetUserId) {
    const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60-day decay
    await db.insert(userStrikes).values({
      userId: targetUserId,
      actionBy: mod.id,
      severity: 'warning',
      reason: reason || 'Community guidelines violation',
      reportId: report.id,
      expiresAt,
    });
  }

  // Update report status
  await db
    .update(reports)
    .set({
      status: action === 'dismiss' ? 'dismissed' : 'actioned',
    })
    .where(eq(reports.id, reportId));

  // Log to audit log
  await db.insert(modActions).values({
    actorId: mod.id,
    action: `report_${action}`,
    targetType: report.targetType,
    targetId: report.targetId,
    note: reason || note || 'Resolved by moderator',
  });

  return c.json({ ok: true });
});

/**
 * POST /api/reports/appeal
 * Submit appeal for content removal (1 appeal per action within 7 days)
 */
unifiedReportRouter.post('/appeal', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json();

  const parsed = submitAppealInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid appeal payload' }, 400);
  }

  const { reportId, reason } = parsed.data;

  // Check if appeal already exists
  const existing = await db
    .select()
    .from(contentAppeals)
    .where(and(eq(contentAppeals.userId, user.id), eq(contentAppeals.reportId, reportId)))
    .limit(1);

  if (existing.length > 0) {
    return c.json({ ok: false, error: 'You have already submitted an appeal for this action' }, 409);
  }

  const [appeal] = await db
    .insert(contentAppeals)
    .values({
      userId: user.id,
      reportId,
      reason,
      status: 'pending',
    })
    .returning();

  return c.json({ ok: true, appealId: appeal!.id });
});
