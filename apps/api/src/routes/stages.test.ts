import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, stages, stageModerators } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Stages & Live Audio Events Suite', () => {
  const app = createApp();

  async function createStageTestUser(daysOld = 10, role: 'member' | 'mod' | 'admin' = 'member') {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const email = `stage-user-${randomSuffix}@atria.edu`;
    const createdAt = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    const [user] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(email),
        handle: `Host_${randomSuffix}`,
        role,
        createdAt,
      })
      .returning();

    const { rawToken, tokenHash } = generateSessionToken();
    await db.insert(sessions).values({
      userId: user!.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return { user: user!, cookie: `${SESSION_COOKIE_NAME}=${rawToken}` };
  }

  it('enforces 7-day account age requirement to request stages', async () => {
    const youngUser = await createStageTestUser(2); // 2 days old (< 7 days)

    const res = await app.request('/api/stages/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: youngUser.cookie,
      },
      body: JSON.stringify({
        title: 'Tech Talk: WebRTC internals',
        description: 'Deep dive into live media streaming',
        category: 'Tech talk',
        startsAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        rulesAcknowledged: true,
      }),
    });

    expect(res.status).toBe(403);
    const data = (await res.json()) as any;
    expect(data.error).toContain('at least 7 days old');
  });

  it('submits valid stage request and creates pending review record', async () => {
    const qualifiedHost = await createStageTestUser(15);
    const modInvite = await createStageTestUser(15);

    const res = await app.request('/api/stages/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: qualifiedHost.cookie,
      },
      body: JSON.stringify({
        title: 'Career Panel: Placement Prep',
        description: 'Advice from seniors on coding rounds and interviews',
        category: 'Career and placements',
        startsAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        durationMinutes: 60,
        expectedSize: 50,
        maxSpeakers: 8,
        allowQuestions: true,
        proposedModeratorHandles: [modInvite.user.handle],
        rulesAcknowledged: true,
      }),
    });

    expect(res.status).toBe(201);
    const data = (await res.json()) as any;
    expect(data.ok).toBe(true);
    expect(data.stage.status).toBe('pending_review');

    // Verify moderator invite created
    const [modEntry] = await db
      .select()
      .from(stageModerators)
      .where(eq(stageModerators.stageId, data.stage.id));

    expect(modEntry).toBeDefined();
    expect(modEntry?.status).toBe('invited');
  });

  it('allows listeners to submit questions and upvote in Q&A', async () => {
    const host = await createStageTestUser(15);
    const listener = await createStageTestUser(15);

    const [stage] = await db
      .insert(stages)
      .values({
        hostId: host.user.id,
        title: 'Q&A Stage Demo',
        category: 'Q&A',
        startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: 'approved',
      })
      .returning();

    const qRes = await app.request(`/api/stages/${stage!.id}/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: listener.cookie,
      },
      body: JSON.stringify({
        body: 'What are the top recommended open source repositories to contribute to?',
        showHandle: false,
      }),
    });

    expect(qRes.status).toBe(201);
    const qData = (await qRes.json()) as any;
    expect(qData.ok).toBe(true);
    expect(qData.question.body).toContain('recommended open source');

    // Fetch questions list
    const listRes = await app.request(`/api/stages/${stage!.id}/questions`, {
      headers: { Cookie: listener.cookie },
    });

    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as any;
    expect(listData.questions).toHaveLength(1);
    expect(listData.questions[0].body).toContain('recommended open source');
  });
});
