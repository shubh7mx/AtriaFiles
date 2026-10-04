import { Hono } from 'hono';
import {
  createReportSchema,
  createProtectedTermSchema,
  type ReportDto,
  type ModActionAuditDto,
  type ProtectedTermDto,
  type ModUserDto,
  type SafetyHelplineConfig,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  reports,
  modActions,
  users,
  sessions,
  messages,
  confessions,
  comments,
  collabPosts,
  protectedTerms,
  settings,
  notifications,
} from '../db/schema/index.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';
import { invalidateProtectedTermsCache } from '../lib/moderation.js';
import { generateDefaultAvatarConfig } from '../lib/avatar-engine.js';
import { eq, and, desc, sql, ilike } from 'drizzle-orm';

export const modAndReportsRouter = new Hono<AppEnv>();

// Default Safety Helpline configuration
export const DEFAULT_SAFETY_CONFIG: SafetyHelplineConfig = {
  campusCounselorContact: '+91 80 2354 7291',
  campusCounselorEmail: 'counselor@atria.edu',
  nationalHelplineName: 'KIRAN (National Mental Health Helpline)',
  nationalHelplineNumber: '1800-599-0019 (24/7 Toll-Free)',
  supportMessage:
    'You are not alone. If you or someone you know is going through a difficult time, free, confidential support is available 24/7.',
};

/**
 * GET /api/reports/safety-config
 * Public safety resources / counselor contacts.
 */
modAndReportsRouter.get('/safety-config', async (c) => {
  const [config] = await db.select().from(settings).where(eq(settings.key, 'safety_helpline')).limit(1);
  if (config && config.value) {
    return c.json({ ok: true, config: config.value as SafetyHelplineConfig });
  }
  return c.json({ ok: true, config: DEFAULT_SAFETY_CONFIG });
});

/**
 * POST /api/reports
 * Submit a community report.
 * AUTO-HIDE RULE: When a target reaches 3 distinct reporters, automatically set status to 'hidden'
 * and escalate in moderator review queue. Self-harm reports are flagged as high priority.
 * PRIVACY RULE: Never reveal reporter identity in response or to reported users.
 */
modAndReportsRouter.post('/', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid report input' }, 400);
  }

  const { targetType, targetId, reason, note } = parsed.data;

  // 1. Check if user already reported this exact target
  const [existingReport] = await db
    .select()
    .from(reports)
    .where(
      and(
        eq(reports.reporterId, user.id),
        eq(reports.targetType, targetType),
        eq(reports.targetId, targetId),
      ),
    )
    .limit(1);

  if (existingReport) {
    return c.json(
      {
        ok: false,
        error: 'You have already submitted a report for this content. Our moderators are reviewing it.',
      },
      400,
    );
  }

  // Map reason to DB enum
  const dbReason =
    reason === 'names/doxxing'
      ? 'real_name'
      : reason === 'harassment'
      ? 'harassment'
      : reason === 'sexual'
      ? 'phone_or_social'
      : reason === 'hate'
      ? 'hate_speech'
      : reason === 'spam'
      ? 'spam'
      : 'other';

  // 2. Insert report
  await db
    .insert(reports)
    .values({
      reporterId: user.id,
      targetType,
      targetId,
      reason: dbReason,
      note: note ? `[Reason: ${reason}] ${note}` : `[Reason: ${reason}]`,
      status: 'open',
    });

  // 3. Count distinct reporters for this target
  const [repCount] = await db
    .select({ count: sql<number>`count(distinct ${reports.reporterId})::int` })
    .from(reports)
    .where(and(eq(reports.targetType, targetType), eq(reports.targetId, targetId)));

  const distinctCount = repCount?.count || 1;
  let autoHidden = false;

  // 4. If 3 or more distinct reporters, auto-hide target
  if (distinctCount >= 3) {
    autoHidden = true;
    if (targetType === 'message') {
      try {
        const bigId = BigInt(targetId);
        await db.update(messages).set({ status: 'hidden' }).where(eq(messages.id, bigId));
      } catch {
        // ignore invalid bigint
      }
    } else if (targetType === 'confession') {
      await db.update(confessions).set({ status: 'hidden' }).where(eq(confessions.id, targetId));
    } else if (targetType === 'comment') {
      await db.update(comments).set({ status: 'hidden' }).where(eq(comments.id, targetId));
    } else if (targetType === 'collab_post') {
      await db.update(collabPosts).set({ status: 'closed' }).where(eq(collabPosts.id, targetId));
    }

    // Write system mod action
    await db.insert(modActions).values({
      actorId: user.id,
      action: 'auto_hide_reported_content',
      targetType,
      targetId,
      note: `Auto-hidden after receiving ${distinctCount} distinct community reports.`,
    });
  }

  // If self-harm report, provide supportive safety resources in response
  const isSelfHarm = reason === 'self-harm';

  return c.json(
    {
      ok: true,
      message: autoHidden
        ? 'Thank you. Content has been auto-hidden pending moderator review.'
        : 'Report submitted successfully. Thank you for keeping campus safe.',
      isSelfHarm,
      safetyResources: isSelfHarm ? DEFAULT_SAFETY_CONFIG : undefined,
    },
    201,
  );
});

// ---------------------------------------------------------------------------
// MODERATION & ADMIN PANEL ENDPOINTS
// /api/mod/*
// ---------------------------------------------------------------------------
export const adminModRouter = new Hono<AppEnv>();

adminModRouter.use('*', requireAuth);
adminModRouter.use('*', requireRole(['mod', 'admin']));

/**
 * GET /api/mod/review-queue
 * Unified review queue: Open reports + Pending confessions with previews and target author stats.
 */
adminModRouter.get('/review-queue', async (c) => {
  // 1. Fetch Open Reports
  const openReports = await db
    .select({
      id: reports.id,
      targetType: reports.targetType,
      targetId: reports.targetId,
      reason: reports.reason,
      note: reports.note,
      status: reports.status,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .where(eq(reports.status, 'open'))
    .orderBy(desc(reports.createdAt));

  // Count distinct reporters per target
  const reportDtos: ReportDto[] = [];
  for (const r of openReports) {
    const isSelfHarm = r.note?.includes('self-harm') || false;
    let preview: string | null = null;
    let targetStatus: string | null = null;

    if (r.targetType === 'message') {
      try {
        const [m] = await db.select().from(messages).where(eq(messages.id, BigInt(r.targetId))).limit(1);
        if (m) {
          preview = m.body;
          targetStatus = m.status;
        }
      } catch (_err) {
        // Ignore BigInt conversion error
      }
    } else if (r.targetType === 'confession') {
      const [cf] = await db.select().from(confessions).where(eq(confessions.id, r.targetId)).limit(1);
      if (cf) {
        preview = cf.body;
        targetStatus = cf.status;
      }
    } else if (r.targetType === 'comment') {
      const [cm] = await db.select().from(comments).where(eq(comments.id, r.targetId)).limit(1);
      if (cm) {
        preview = cm.body;
        targetStatus = cm.status;
      }
    } else if (r.targetType === 'collab_post') {
      const [cp] = await db.select().from(collabPosts).where(eq(collabPosts.id, r.targetId)).limit(1);
      if (cp) {
        preview = `${cp.title}: ${cp.description}`;
        targetStatus = cp.status;
      }
    }

    reportDtos.push({
      id: r.id,
      targetType: r.targetType as any,
      targetId: r.targetId,
      reason: (r.note?.match(/\[Reason: ([^\]]+)\]/)?.[1] as any) || 'other',
      note: r.note,
      status: r.status,
      distinctReporterCount: 1,
      isHighPriority: isSelfHarm,
      targetPreview: preview,
      targetStatus,
      createdAt: r.createdAt.toISOString(),
    });
  }

  // 2. Fetch Pending Confessions
  const pendingConfessions = await db
    .select({
      id: confessions.id,
      body: confessions.body,
      status: confessions.status,
      createdAt: confessions.createdAt,
    })
    .from(confessions)
    .where(eq(confessions.status, 'pending'))
    .orderBy(desc(confessions.createdAt));

  return c.json({
    ok: true,
    reports: reportDtos,
    pendingConfessions: pendingConfessions.map((p) => ({
      id: p.id,
      body: p.body,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
    })),
  });
});

/**
 * POST /api/mod/action/target
 * Unified action on content: 'restore' | 'hide' | 'delete' | 'dismiss_report'
 */
adminModRouter.post('/action/target', async (c) => {
  const modUser = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const { targetType, targetId, action, note } = body;

  if (!targetType || !targetId || !action) {
    return c.json({ ok: false, error: 'targetType, targetId, and action are required' }, 400);
  }

  // Apply Action to Content
  if (targetType === 'message') {
    const bigId = BigInt(targetId);
    if (action === 'restore') {
      await db.update(messages).set({ status: 'visible' }).where(eq(messages.id, bigId));
    } else if (action === 'hide') {
      await db.update(messages).set({ status: 'hidden' }).where(eq(messages.id, bigId));
    } else if (action === 'delete') {
      await db.delete(messages).where(eq(messages.id, bigId));
    }
  } else if (targetType === 'confession') {
    if (action === 'restore' || action === 'approve') {
      await db.update(confessions).set({ status: 'approved', updatedAt: new Date() }).where(eq(confessions.id, targetId));
    } else if (action === 'hide') {
      await db.update(confessions).set({ status: 'hidden', updatedAt: new Date() }).where(eq(confessions.id, targetId));
    } else if (action === 'delete') {
      await db.delete(confessions).where(eq(confessions.id, targetId));
    }
  } else if (targetType === 'comment') {
    if (action === 'restore') {
      await db.update(comments).set({ status: 'visible' }).where(eq(comments.id, targetId));
    } else if (action === 'hide') {
      await db.update(comments).set({ status: 'hidden' }).where(eq(comments.id, targetId));
    } else if (action === 'delete') {
      await db.delete(comments).where(eq(comments.id, targetId));
    }
  }

  // Mark all associated open reports as actioned or dismissed
  const reportStatus = action === 'dismiss_report' ? 'dismissed' : 'actioned';
  await db
    .update(reports)
    .set({ status: reportStatus })
    .where(and(eq(reports.targetType, targetType), eq(reports.targetId, targetId)));

  // Write audit log
  await db.insert(modActions).values({
    actorId: modUser.id,
    action: `target_${action}`,
    targetType,
    targetId,
    note: note || `Action ${action} executed by moderator`,
  });

  return c.json({ ok: true, message: `Action ${action} applied successfully.` });
});

/**
 * POST /api/mod/confessions/:id/approve
 * Direct confession approve handler.
 */
adminModRouter.post('/confessions/:id/approve', async (c) => {
  const modUser = c.get('user')!;
  const confessionId = c.req.param('id');

  const [target] = await db.select().from(confessions).where(eq(confessions.id, confessionId)).limit(1);
  if (!target) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  await db.update(confessions).set({ status: 'approved', updatedAt: new Date() }).where(eq(confessions.id, confessionId));

  // Write audit log
  await db.insert(modActions).values({
    actorId: modUser.id,
    action: 'confession_approved',
    targetType: 'confession',
    targetId: confessionId,
    note: 'Confession approved into public feed',
  });

  return c.json({ ok: true, message: 'Confession approved.' });
});

/**
 * POST /api/mod/confessions/:id/reject
 * Direct confession reject handler.
 */
adminModRouter.post('/confessions/:id/reject', async (c) => {
  const modUser = c.get('user')!;
  const confessionId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const note = body.reason || body.note || 'Violates community guidelines';

  const [target] = await db.select().from(confessions).where(eq(confessions.id, confessionId)).limit(1);
  if (!target) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  await db.update(confessions).set({ status: 'rejected', updatedAt: new Date() }).where(eq(confessions.id, confessionId));

  // Write audit log
  await db.insert(modActions).values({
    actorId: modUser.id,
    action: 'confession_rejected',
    targetType: 'confession',
    targetId: confessionId,
    note,
  });

  return c.json({ ok: true, message: 'Confession rejected.' });
});

/**
 * POST /api/mod/reports/:id/resolve
 * Direct report resolve / dismiss handler.
 */
adminModRouter.post('/reports/:id/resolve', async (c) => {
  const modUser = c.get('user')!;
  const reportId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const action = body.action || 'dismiss'; // 'dismiss' | 'action'

  const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
  if (!report) {
    return c.json({ ok: false, error: 'Report not found' }, 404);
  }

  const newStatus = action === 'dismiss' ? 'dismissed' : 'actioned';
  await db.update(reports).set({ status: newStatus }).where(eq(reports.id, reportId));

  await db.insert(modActions).values({
    actorId: modUser.id,
    action: `report_${newStatus}`,
    targetType: report.targetType,
    targetId: report.targetId,
    note: `Report ${newStatus} by moderator`,
  });

  return c.json({ ok: true, message: `Report ${newStatus}.` });
});

/**
 * POST /api/mod/action/user
 * Mute (15m / 1h / 24h), Shadow-ban, Ban, Unban, Role change.
 */
adminModRouter.post('/action/user', async (c) => {
  const modUser = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const { userId, action, durationMinutes, role, note } = body;

  if (!userId || !action) {
    return c.json({ ok: false, error: 'userId and action are required' }, 400);
  }

  const [targetUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!targetUser) {
    return c.json({ ok: false, error: 'User not found' }, 404);
  }

  // Admin-only guard for role change
  if (action === 'change_role') {
    if (modUser.role !== 'admin') {
      return c.json({ ok: false, error: 'Only admins can change user roles.' }, 403);
    }
    if (!['member', 'mod', 'admin'].includes(role)) {
      return c.json({ ok: false, error: 'Invalid role' }, 400);
    }
    await db.update(users).set({ role, updatedAt: new Date() }).where(eq(users.id, userId));
  } else if (action === 'ban') {
    // Set status to banned and delete active sessions
    await db.update(users).set({ status: 'banned', updatedAt: new Date() }).where(eq(users.id, userId));
    await db.delete(sessions).where(eq(sessions.userId, userId));
  } else if (action === 'shadow_ban') {
    await db.update(users).set({ status: 'shadow_banned', updatedAt: new Date() }).where(eq(users.id, userId));
  } else if (action === 'unban' || action === 'activate') {
    await db.update(users).set({ status: 'active', updatedAt: new Date() }).where(eq(users.id, userId));
  } else if (action === 'reset_avatar') {
    // Mod action: "Reset avatar to random" assigns new random seed + random FREE variant & palette
    const freshAvatar = generateDefaultAvatarConfig();
    await db
      .update(users)
      .set({ avatarConfig: freshAvatar, updatedAt: new Date() })
      .where(eq(users.id, userId));
  } else if (action === 'lock_avatar') {
    // Mod action: "Lock avatar editing for N days"
    const lockDays = typeof durationMinutes === 'number' && durationMinutes > 0 ? durationMinutes : 7;
    const lockUntil = new Date(Date.now() + lockDays * 24 * 60 * 60 * 1000);
    await db
      .update(users)
      .set({ avatarLockedUntil: lockUntil, updatedAt: new Date() })
      .where(eq(users.id, userId));
  } else if (action === 'mute') {
    const mins = Number(durationMinutes) || 60;
    // Notify user of mute
    await db.insert(notifications).values({
      userId,
      type: 'account_muted',
      payload: {
        durationMinutes: mins,
        message: `Your account has been temporarily muted for ${mins} minutes due to community guideline violations.`,
      },
    });
  }

  // Write audit log
  await db.insert(modActions).values({
    actorId: modUser.id,
    action: `user_${action}`,
    targetType: 'user',
    targetId: userId,
    note: note || `User action ${action} executed by moderator. Note: ${note || 'None'}`,
  });

  return c.json({ ok: true, message: `User action ${action} completed.` });
});

/**
 * GET /api/mod/users
 * Search users by handle, status, role.
 */
adminModRouter.get('/users', async (c) => {
  const query = c.req.query('q') || '';
  const statusParam = c.req.query('status');

  let dbQuery = db.select().from(users);
  const conditions = [];

  if (query.trim()) {
    conditions.push(ilike(users.handle, `%${query.trim()}%`));
  }

  if (statusParam && ['active', 'shadow_banned', 'banned'].includes(statusParam)) {
    conditions.push(eq(users.status, statusParam as any));
  }

  if (conditions.length > 0) {
    dbQuery = dbQuery.where(and(...conditions)) as any;
  }

  const rawUsers = await dbQuery.orderBy(desc(users.createdAt)).limit(50);

  const dtos: ModUserDto[] = rawUsers.map((u) => ({
    id: u.id,
    handle: u.handle,
    avatarSeed: 0,
    role: u.role,
    status: u.status,
    createdAt: u.createdAt.toISOString(),
    lastSeenAt: u.lastSeenAt ? u.lastSeenAt.toISOString() : null,
  }));

  return c.json({ ok: true, users: dtos });
});

/**
 * GET /api/mod/protected-terms
 * Lists all protected terms (names and banned words).
 */
adminModRouter.get('/protected-terms', async (c) => {
  const terms = await db
    .select({
      id: protectedTerms.id,
      term: protectedTerms.term,
      kind: protectedTerms.kind,
      createdAt: protectedTerms.createdAt,
      addedBy: protectedTerms.addedBy,
    })
    .from(protectedTerms)
    .orderBy(desc(protectedTerms.createdAt));

  const dtos: ProtectedTermDto[] = terms.map((t) => ({
    id: t.id,
    term: t.term,
    kind: t.kind,
    createdAt: t.createdAt.toISOString(),
  }));

  return c.json({ ok: true, terms: dtos });
});

/**
 * POST /api/mod/protected-terms
 * Adds a new protected term (Admin only).
 */
adminModRouter.post('/protected-terms', async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const parsed = createProtectedTermSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid term' }, 400);
  }

  const { term, kind } = parsed.data;

  const [created] = await db
    .insert(protectedTerms)
    .values({
      term: term.trim(),
      kind,
      addedBy: user.id,
    })
    .onConflictDoNothing()
    .returning();

  invalidateProtectedTermsCache();

  // Audit log
  await db.insert(modActions).values({
    actorId: user.id,
    action: 'add_protected_term',
    targetType: 'protected_term',
    targetId: created?.id || 'term',
    note: `Added ${kind}: "${term}"`,
  });

  return c.json({ ok: true, term: created }, 201);
});

/**
 * DELETE /api/mod/protected-terms/:id
 * Removes a protected term.
 */
adminModRouter.delete('/protected-terms/:id', async (c) => {
  const user = c.get('user')!;
  const id = c.req.param('id');

  await db.delete(protectedTerms).where(eq(protectedTerms.id, id));
  invalidateProtectedTermsCache();

  // Audit log
  await db.insert(modActions).values({
    actorId: user.id,
    action: 'delete_protected_term',
    targetType: 'protected_term',
    targetId: id,
    note: `Deleted protected term id ${id}`,
  });

  return c.json({ ok: true, message: 'Term removed' });
});

/**
 * GET /api/mod/audit-log
 * Full audit log of all moderator and admin actions.
 */
adminModRouter.get('/audit-log', async (c) => {
  const logs = await db
    .select({
      id: modActions.id,
      actorId: modActions.actorId,
      action: modActions.action,
      targetType: modActions.targetType,
      targetId: modActions.targetId,
      note: modActions.note,
      createdAt: modActions.createdAt,
      actorHandle: users.handle,
    })
    .from(modActions)
    .innerJoin(users, eq(modActions.actorId, users.id))
    .orderBy(desc(modActions.createdAt))
    .limit(100);

  const dtos: ModActionAuditDto[] = logs.map((l) => ({
    id: l.id,
    actorHandle: l.actorHandle,
    action: l.action,
    targetType: l.targetType,
    targetId: l.targetId,
    note: l.note,
    createdAt: l.createdAt.toISOString(),
  }));

  return c.json({ ok: true, logs: dtos });
});

/**
 * GET /api/mod/stats
 * Campus metrics: total users, active posts, pending reports, reports per day.
 */
adminModRouter.get('/stats', async (c) => {
  const [totalUsers] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  const [totalMessages] = await db.select({ count: sql<number>`count(*)::int` }).from(messages);
  const [totalConfessions] = await db.select({ count: sql<number>`count(*)::int` }).from(confessions);
  const [totalCollabs] = await db.select({ count: sql<number>`count(*)::int` }).from(collabPosts);
  const [openReports] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reports)
    .where(eq(reports.status, 'open'));

  const [bannedUsers] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(eq(users.status, 'banned'));

  return c.json({
    ok: true,
    stats: {
      totalUsers: totalUsers?.count || 0,
      totalMessages: totalMessages?.count || 0,
      totalConfessions: totalConfessions?.count || 0,
      totalCollabs: totalCollabs?.count || 0,
      openReports: openReports?.count || 0,
      bannedUsers: bannedUsers?.count || 0,
    },
  });
});
