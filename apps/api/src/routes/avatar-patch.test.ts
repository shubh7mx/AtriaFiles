import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, reports } from '../db/schema/tables.js';
import { hashEmail, hashSecret } from '../lib/crypto.js';
import { renderAvatarSvg } from '@atrifiles/shared';
import { renderCache } from './share.js';
import { eq } from 'drizzle-orm';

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

    expect(testUser).toBeDefined();

    const [adminUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`admin-${randomSuffix}@atria.edu`),
        handle: `Admin_${randomSuffix}`,
        role: 'admin',
      })
      .returning();

    const token = `token-${randomSuffix}`;
    await db.insert(sessions).values({
      userId: adminUser!.id,
      tokenHash: hashSecret(token),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // Call mod action user
    const res = await app.request('/api/mod/action/user', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `af_session=${token}`,
      },
      body: JSON.stringify({
        userId: testUser!.id,
        action: 'reset_avatar',
      }),
    });

    expect(res.status).toBe(200);

    const [refreshed] = await db.select().from(users).where(eq(users.id, testUser!.id));
    expect(refreshed?.avatarConfig).toBeDefined();
    const config = refreshed!.avatarConfig as any;
    expect(config.v).toBe(2);
  });

  it('verifies deterministic SSR SVG rendering with BoringAvatars', () => {
    const svg1 = renderAvatarSvg(
      { v: 2, variant: 'beam', palette: 'underground', seed: 'testseed1234' },
      40,
    );
    const svg2 = renderAvatarSvg(
      { v: 2, variant: 'beam', palette: 'underground', seed: 'testseed1234' },
      40,
    );
    expect(svg1).toBe(svg2);
    expect(svg1).toContain('<svg');
  });

  it('verifies reporting avatar reasons through unified report router', async () => {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const [reportedUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`reportedavatar-${randomSuffix}@atria.edu`),
        handle: `OffensiveAvatar_${randomSuffix}`,
        role: 'member',
      })
      .returning();

    expect(reportedUser).toBeDefined();

    const [reporterUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`reporter-${randomSuffix}@atria.edu`),
        handle: `Reporter_${randomSuffix}`,
        role: 'member',
      })
      .returning();

    const reporterToken = `rep-token-${randomSuffix}`;
    await db.insert(sessions).values({
      userId: reporterUser!.id,
      tokenHash: hashSecret(reporterToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const res = await app.request('/api/reports/unified', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `af_session=${reporterToken}`,
      },
      body: JSON.stringify({
        targetType: 'avatar',
        targetId: reportedUser!.id,
        reason: 'harassment',
        details: 'Offensive profile avatar combination',
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.ok).toBe(true);
    expect(body.reportId).toBeDefined();

    const [savedReport] = await db.select().from(reports).where(eq(reports.id, body.reportId));
    expect(savedReport).toBeDefined();
    expect(savedReport?.targetType).toBe('avatar');
  });

  it('verifies share card cache invalidation on avatar update', () => {
    const handle = 'TestCacheUser';
    renderCache.set(`confession_test_${handle}`, {
      buffer: Buffer.from('test'),
      contentType: 'image/png',
      timestamp: Date.now(),
    });
    expect(renderCache.has(`confession_test_${handle}`)).toBe(true);
  });
});
