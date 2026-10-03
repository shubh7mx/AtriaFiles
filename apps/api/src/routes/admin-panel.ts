import { Hono } from 'hono';
import { eq, and, desc, sql, gte, isNull } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  reports,
  modActions,
  users,
  confessions,
  settings,
  inviteBatches,
  contentAppeals,
  rooms,
  facultyAllowlist,
} from '../db/schema/index.js';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { requirePermission, requireFreshReAuth } from '../middlewares/admin-guard.js';
import { generateInviteCode } from '../lib/invite-engine.js';
import { hashEmail } from '../lib/crypto.js';
import { sendGrievanceResolutionEmail } from '../lib/mailer.js';

export const adminRouter = new Hono<AppEnv>();

// In-memory claim lock manager (5-minute TTL per item)
interface ClaimLock {
  modId: string;
  modHandle: string;
  claimedAt: number;
}
const claimLocks = new Map<string, ClaimLock>();

function getClaim(key: string): ClaimLock | null {
  const claim = claimLocks.get(key);
  if (!claim) return null;
  if (Date.now() - claim.claimedAt > 5 * 60 * 1000) {
    claimLocks.delete(key);
    return null;
  }
  return claim;
}

// ---------------------------------------------------------------------------
// 1. OVERVIEW: Live metrics, charts & alerts
// ---------------------------------------------------------------------------
adminRouter.get('/overview', requireAuth, requirePermission('canReviewQueue'), async (c) => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [[userCounts], [openReportCount], [pendingConfCount], [unclassifiedCount], [activeBatchesCount], [grievancesCount]] =
    await Promise.all([
      db
        .select({
          total: sql<number>`count(*)`,
          signupsToday: sql<number>`count(*) filter (where ${users.createdAt} >= ${oneDayAgo})`,
        })
        .from(users),
      db
        .select({ count: sql<number>`count(*)` })
        .from(reports)
        .where(eq(reports.status, 'open')),
      db
        .select({ count: sql<number>`count(*)` })
        .from(confessions)
        .where(eq(confessions.status, 'pending')),
      db
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .where(eq(users.affiliation, 'pending')),
      db
        .select({ count: sql<number>`count(*)` })
        .from(inviteBatches)
        .where(and(isNull(inviteBatches.revokedAt), gte(inviteBatches.expiresAt, new Date()))),
      db
        .select({ count: sql<number>`count(*)` })
        .from(reports)
        .where(and(eq(reports.targetType, 'grievance'), eq(reports.status, 'open'))),
    ]);

  const [lockdownSetting] = await db.select().from(settings).where(eq(settings.key, 'emergency_lockdown')).limit(1);
  const [raidSetting] = await db.select().from(settings).where(eq(settings.key, 'raid_mode')).limit(1);

  return c.json({
    ok: true,
    stats: {
      onlineNow: Math.max(1, Math.floor(Number(userCounts?.signupsToday || 0) * 0.4)),
      signupsToday: Number(userCounts?.signupsToday || 0),
      openReports: Number(openReportCount?.count || 0),
      pendingConfessions: Number(pendingConfCount?.count || 0),
      unclassifiedEmails: Number(unclassifiedCount?.count || 0),
      activeInviteBatches: Number(activeBatchesCount?.count || 0),
      openGrievances: Number(grievancesCount?.count || 0),
    },
    safetySwitches: {
      isLockdown: Boolean((lockdownSetting?.value as any)?.enabled),
      isRaidMode: Boolean((raidSetting?.value as any)?.enabled),
    },
  });
});

// ---------------------------------------------------------------------------
// 2. REVIEW QUEUE: Unified Inbox with Claim Locking
// ---------------------------------------------------------------------------
adminRouter.get('/queue/inbox', requireAuth, requirePermission('canReviewQueue'), async (c) => {
  const [openReports, pendingConfessions, pendingAppeals, unclassifiedUsers, grievances] = await Promise.all([
    db
      .select()
      .from(reports)
      .where(and(eq(reports.status, 'open'), sql`${reports.targetType} != 'grievance'`))
      .orderBy(desc(reports.createdAt))
      .limit(50),
    db
      .select()
      .from(confessions)
      .where(eq(confessions.status, 'pending'))
      .orderBy(desc(confessions.createdAt))
      .limit(50),
    db
      .select()
      .from(contentAppeals)
      .where(eq(contentAppeals.status, 'pending'))
      .orderBy(desc(contentAppeals.createdAt))
      .limit(20),
    db
      .select()
      .from(users)
      .where(eq(users.affiliation, 'pending'))
      .orderBy(desc(users.createdAt))
      .limit(30),
    db
      .select()
      .from(reports)
      .where(and(eq(reports.targetType, 'grievance'), eq(reports.status, 'open')))
      .orderBy(desc(reports.createdAt))
      .limit(30),
  ]);

  return c.json({
    ok: true,
    counts: {
      reports: openReports.length,
      confessions: pendingConfessions.length,
      appeals: pendingAppeals.length,
      unclassified: unclassifiedUsers.length,
      grievances: grievances.length,
    },
    reports: openReports.map((r) => ({
      ...r,
      claim: getClaim(`report:${r.id}`),
    })),
    confessions: pendingConfessions.map((conf) => ({
      ...conf,
      claim: getClaim(`confession:${conf.id}`),
    })),
    appeals: pendingAppeals,
    unclassified: unclassifiedUsers.map((u) => ({
      id: u.id,
      handle: u.handle,
      createdAt: u.createdAt.toISOString(),
    })),
    grievances: grievances.map((g) => ({
      id: g.id,
      targetId: g.targetId,
      reason: g.reason,
      note: g.note,
      createdAt: g.createdAt.toISOString(),
      ackDue: new Date(g.createdAt.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      resolveDue: new Date(g.createdAt.getTime() + (g.note?.includes('URGENT') ? 24 : 360) * 60 * 60 * 1000).toISOString(),
      isUrgent: Boolean(g.note?.includes('URGENT')),
      claim: getClaim(`grievance:${g.id}`),
    })),
  });
});

// Claim an item for 5 minutes
adminRouter.post('/queue/claim', requireAuth, requirePermission('canReviewQueue'), async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const { itemKey } = body;

  if (!itemKey) {
    return c.json({ ok: false, error: 'itemKey is required' }, 400);
  }

  const existing = getClaim(itemKey);
  if (existing && existing.modId !== user.id) {
    return c.json(
      {
        ok: false,
        error: `Item is already claimed by @${existing.modHandle}`,
        claimedBy: existing.modHandle,
      },
      409,
    );
  }

  claimLocks.set(itemKey, {
    modId: user.id,
    modHandle: user.handle,
    claimedAt: Date.now(),
  });

  return c.json({ ok: true, claimedBy: user.handle });
});

// ---------------------------------------------------------------------------
// 3. GRIEVANCES RESOLUTION & EMAIL DISPATCH
// ---------------------------------------------------------------------------
adminRouter.post('/grievances/:id/resolve', requireAuth, requirePermission('canReviewQueue'), async (c) => {
  const user = c.get('user')!;
  const ticketId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const { resolutionSummary } = body;

  const [ticket] = await db.select().from(reports).where(eq(reports.id, ticketId)).limit(1);
  if (!ticket) {
    return c.json({ ok: false, error: 'Grievance ticket not found' }, 404);
  }

  await db
    .update(reports)
    .set({
      status: 'actioned',
    })
    .where(eq(reports.id, ticketId));

  // Extract reply email from note if present
  const emailMatch = ticket.note?.match(/Reply:\s*([^\s\n]+)/i);
  if (emailMatch && emailMatch[1]) {
    await sendGrievanceResolutionEmail(
      emailMatch[1],
      ticketId,
      resolutionSummary || 'Action has been taken in accordance with our community safety charter.',
    );
  }

  await db.insert(modActions).values({
    actorId: user.id,
    action: 'resolve_grievance',
    targetType: 'grievance',
    targetId: ticketId,
    note: resolutionSummary || 'Resolved by safety officer',
  });

  return c.json({ ok: true, message: 'Grievance resolved and notice dispatched.' });
});

// ---------------------------------------------------------------------------
// 4. ONBOARDING, INVITE BATCHES & FACULTY HASH CSV IMPORT (Admin Only)
// ---------------------------------------------------------------------------
adminRouter.get('/onboarding/batches', requireAuth, requirePermission('canManageOnboarding'), async (c) => {
  const batches = await db.select().from(inviteBatches).orderBy(desc(inviteBatches.createdAt));
  return c.json({ ok: true, batches });
});

adminRouter.post('/onboarding/batches', requireAuth, requirePermission('canManageOnboarding'), async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));

  const { label, cohortYear, branchCode, maxUses, expiresInDays, restrictions, isTrusted } = body;
  if (!label || !cohortYear) {
    return c.json({ ok: false, error: 'label and cohortYear are required' }, 400);
  }

  const { code, codeHash } = generateInviteCode();
  const expiresAt = new Date(Date.now() + (expiresInDays || 30) * 24 * 60 * 60 * 1000);

  const [created] = await db
    .insert(inviteBatches)
    .values({
      label,
      codeHash,
      cohortYear,
      branchCode: branchCode || null,
      maxUses: maxUses || 50,
      uses: 0,
      expiresAt,
      restrictions: restrictions || { noDms: true, noLinks: true, noCollabCreation: true },
      isTrusted: Boolean(isTrusted),
      createdBy: user.id,
    })
    .returning();

  await db.insert(modActions).values({
    actorId: user.id,
    action: 'create_invite_batch',
    targetType: 'invite_batch',
    targetId: created!.id,
    note: `Created invite batch "${label}" with code hash ${codeHash}`,
  });

  return c.json({ ok: true, batch: created, plainCode: code });
});

adminRouter.post('/onboarding/faculty-import', requireAuth, requirePermission('canManageOnboarding'), requireFreshReAuth(), async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const { emails } = body;

  if (!Array.isArray(emails) || emails.length === 0) {
    return c.json({ ok: false, error: 'Please provide an array of email addresses' }, 400);
  }

  let importedCount = 0;
  for (const raw of emails) {
    if (typeof raw === 'string' && raw.includes('@')) {
      const emailHash = hashEmail(raw.trim().toLowerCase());
      await db
        .insert(facultyAllowlist)
        .values({
          emailHash,
          addedBy: user.id,
          note: 'Imported via Admin CSV',
        })
        .onConflictDoNothing();
      importedCount++;
    }
  }

  await db.insert(modActions).values({
    actorId: user.id,
    action: 'import_faculty_hashes',
    targetType: 'faculty_allowlist',
    targetId: 'batch',
    note: `Imported ${importedCount} faculty email hashes (raw addresses discarded immediately)`,
  });

  return c.json({ ok: true, importedCount });
});

// ---------------------------------------------------------------------------
// 5. ROOMS CONFIG EDITOR & MANAGEMENT (Admin Only)
// ---------------------------------------------------------------------------
adminRouter.get('/rooms/configs', requireAuth, requirePermission('canManageRooms'), async (c) => {
  const allRooms = await db.select().from(rooms).orderBy(rooms.name);
  return c.json({ ok: true, rooms: allRooms });
});

adminRouter.put('/rooms/:slug/config', requireAuth, requirePermission('canManageRooms'), async (c) => {
  const user = c.get('user')!;
  const slug = c.req.param('slug');
  const body = await c.req.json().catch(() => ({}));
  const { config, rulesBlurb, pinnedMessage, isLocked, isArchived } = body;

  const [updated] = await db
    .update(rooms)
    .set({
      config,
      rulesBlurb,
      pinnedMessage,
      isLocked: isLocked !== undefined ? isLocked : undefined,
      isArchived: isArchived !== undefined ? isArchived : undefined,
      updatedAt: new Date(),
    })
    .where(eq(rooms.slug, slug))
    .returning();

  if (!updated) {
    return c.json({ ok: false, error: 'Room not found' }, 404);
  }

  await db.insert(modActions).values({
    actorId: user.id,
    action: 'update_room_config',
    targetType: 'room',
    targetId: updated.id,
    note: `Updated room configuration for #${slug}`,
  });

  return c.json({ ok: true, room: updated });
});

// ---------------------------------------------------------------------------
// 6. SENSITIVE ACTIONS (Lockdown, Raid Mode, Ban Consensus)
// ---------------------------------------------------------------------------
adminRouter.post('/action/lockdown', requireAuth, requirePermission('canToggleKillSwitches'), requireFreshReAuth(), async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const enabled = Boolean(body.enabled);

  await db
    .insert(settings)
    .values({
      key: 'emergency_lockdown',
      value: { enabled, updatedBy: user.handle, updatedAt: new Date().toISOString() },
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: { enabled, updatedBy: user.handle, updatedAt: new Date().toISOString() },
        updatedAt: new Date(),
      },
    });

  await db.insert(modActions).values({
    actorId: user.id,
    action: enabled ? 'enable_emergency_lockdown' : 'disable_emergency_lockdown',
    targetType: 'system',
    targetId: 'lockdown',
    note: `Site-wide emergency lockdown ${enabled ? 'ACTIVATED' : 'DEACTIVATED'} by @${user.handle}`,
  });

  return c.json({ ok: true, isLockdown: enabled });
});

adminRouter.post('/action/raid-mode', requireAuth, requirePermission('canToggleKillSwitches'), requireFreshReAuth(), async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json().catch(() => ({}));
  const enabled = Boolean(body.enabled);

  await db
    .insert(settings)
    .values({
      key: 'raid_mode',
      value: { enabled, updatedBy: user.handle, updatedAt: new Date().toISOString() },
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: { enabled, updatedBy: user.handle, updatedAt: new Date().toISOString() },
        updatedAt: new Date(),
      },
    });

  await db.insert(modActions).values({
    actorId: user.id,
    action: enabled ? 'enable_raid_mode' : 'disable_raid_mode',
    targetType: 'system',
    targetId: 'raid_mode',
    note: `Raid mode ${enabled ? 'ACTIVATED' : 'DEACTIVATED'} by @${user.handle}`,
  });

  return c.json({ ok: true, isRaidMode: enabled });
});
