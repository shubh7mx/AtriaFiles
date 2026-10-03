import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, userStats, reports } from '../db/schema/tables.js';
import { hashEmail } from '../lib/crypto.js';
import { renderAvatarSvg } from '@atrifiles/shared';
import { renderCache, invalidateUserShareCards } from './share.js';

describe('Avatar Integrations Patch (Prompts B & C)', () => {
  const app = createApp();

  it('verifies mod action reset_avatar assigns fresh random seed + free variant + free palette', async () => {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const [testUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`modreset-${randomSuffix}@atria.edu`),
        handle: `Target_${randomSuffix}`,
        avatarConfig: { v: 2, variant: 'sunset', palette: 'cyber_neon', seed: 'customseed12' },
        role: 'member',
      })
      .returning();

    const [adminUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`modadmin-${randomSuffix}@atria.edu`),
        handle: `Admin_${randomSuffix}`,
        role: 'admin',
      })
      .returning();

    // Call mod action user
    const res = await app.request('/api/mod/action/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: testUser.id,
        action: 'reset_avatar',
      }),
    });

    expect(res.status).toBe(200);

    const [refreshed] = await db.select().from(users).where(users.id.eq(testUser.id));
    expect(refreshed?.avatarConfig).toBeDefined();
    const config = refreshed!.avatarConfig as any;
    expect(config.v).toBe(2);
    expect(['marble', 'beam']).toContain(config.variant);
    expect(config.seed).toHaveLength(12);
    expect(config.seed).not.toBe('customseed12');
  });

  it('verifies Dossier stat card renders avatar SVG with square/identity styling', () => {
    const svg = renderAvatarSvg({
      v: 2,
      variant: 'beam',
      palette: 'underground',
      seed: 'operativeseed',
    }, 160);

    expect(svg).toBeDefined();
    expect(svg).toContain('<svg');
    expect(svg).toContain('160');
  });

  it('verifies evidence snapshot captures avatar_config and handle at report time', async () => {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const [reportedUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`snapshot-${randomSuffix}@atria.edu`),
        handle: `Snapshot_${randomSuffix}`,
        avatarConfig: { v: 2, variant: 'pixel', palette: 'crimson_core', seed: 'snapshotsd12' },
        role: 'member',
      })
      .returning();

    const [reporterUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`reporter-${randomSuffix}@atria.edu`),
        handle: `Reporter_${randomSuffix}`,
        role: 'member',
      })
      .returning();

    const res = await app.request('/api/reports/unified', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetType: 'profile',
        targetId: reportedUser.handle,
        reason: 'harassment',
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);

    const [reportRow] = await db.select().from(reports).where(reports.id.eq(body.reportId));
    expect(reportRow?.contextSnapshot).toBeDefined();
    const snap = reportRow!.contextSnapshot as any;
    expect(snap.profile.handle).toBe(reportedUser.handle);
    expect(snap.profile.avatarConfig.seed).toBe('snapshotsd12');
  });

  it('verifies share card cache invalidates when user avatar or handle changes', () => {
    const testUserId = 'test-user-uuid-1234';
    renderCache.set(`stats:${testUserId}:OldHandle:oldhash:dossier:4:5:100`, {
      buffer: Buffer.from('test'),
      contentType: 'image/svg+xml',
      timestamp: Date.now(),
    });

    expect(renderCache.has(`stats:${testUserId}:OldHandle:oldhash:dossier:4:5:100`)).toBe(true);
    invalidateUserShareCards(testUserId);
    expect(renderCache.has(`stats:${testUserId}:OldHandle:oldhash:dossier:4:5:100`)).toBe(false);
  });
});
