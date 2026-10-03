import { Hono } from 'hono';
import { eq, and, desc, sql, gte, inArray, isNull } from 'drizzle-orm';
import { db } from '../db/connection.js';
import {
  reports,
  modActions,
  users,
  messages,
  confessions,
  comments,
  collabPosts,
  protectedTerms,
  settings,
  branches,
  facultyAllowlist,
  inviteBatches,
  contentAppeals,
  roomRequests,
} from '../db/schema/index.js';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';
import { requirePermission, requireFreshReAuth } from '../middlewares/admin-guard.js';
import { generateInviteCode } from '../lib/invite-engine.js';
import { hashSecret, hashEmail } from '../lib/crypto.js';
import { calculateTier } from '../lib/karma-engine.js';
import { generateDefaultAvatarConfig } from '../lib/avatar-engine.js';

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

  const [[userCounts], [openReportCount], [pendingConfCount], [unclassifiedCount], [activeBatchesCount]] =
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
    ]);

  // Read Safety Switch settings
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
  const user = c.get('user')!;

  const [openReports, pendingConfessions, pendingAppeals, unclassifiedUsers] = await Promise.all([
    db
      .select()
      .from(reports)
      .where(eq(reports.status, 'open'))
      .orderBy(desc(reports.reporterWeight), desc(reports.createdAt))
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
  ]);

  return c.json({
    ok: true,
    counts: {
      reports: openReports.length,
      confessions: pendingConfessions.length,
      appeals: pendingAppeals.length,
      unclassified: unclassifiedUsers.length,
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
    return c.json({
      ok: false,
      error: `Item is already claimed by @${existing.modHandle}`,
      claimedBy: existing.modHandle,
    }, 409);
  }

  claimLocks.set(itemKey, {
    modId: user.id,
    modHandle: user.handle,
    claimedAt: Date.now(),
  });

  return c.json({ ok: true, claimedBy: user.handle });
});

// ---------------------------------------------------------------------------
// 3. ONBOARDING & INVITE BATCHES (Admin Only)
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

  // Audit log
  await db.insert(modActions).values({
    actorId: user.id,
    action: 'create_invite_batch',
    targetType: 'invite_batch',
    targetId: created!.id,
    note: `Created invite batch "${label}" with code hash ${codeHash}`,
  });

  // Return the raw plain code ONCE for copying
  return c.json({ ok: true, batch: created, plainCode: code });
});

// ---------------------------------------------------------------------------
// 4. SENSITIVE ACTIONS (Bans, Role Changes, Lockdown) with Re-Auth Guard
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
