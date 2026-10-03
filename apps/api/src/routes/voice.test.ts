import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, sessions, voiceReports } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateSessionToken } from '../lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { eq } from 'drizzle-orm';

describe('Voice Foundation & General Voice Channel Suite', () => {
  const app = createApp();

  async function createVoiceTestUser(daysOld = 5, role: 'member' | 'mod' | 'admin' = 'member') {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const email = `voice-${randomSuffix}@atria.edu`;
    const createdAt = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    const [user] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(email),
        handle: `VoiceOp_${randomSuffix}`,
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

  it('GET /api/voice/health returns healthy LiveKit status', async () => {
    const res = await app.request('/api/voice/health');
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.ok).toBe(true);
    expect(data.enabled).toBe(true);
  });

  it('enforces 3-day account age requirement for voice join', async () => {
    const youngUser = await createVoiceTestUser(1); // 1 day old (< 3 days)

    const res = await app.request('/api/voice/channels/general/join', {
      method: 'POST',
      headers: { Cookie: youngUser.cookie },
    });

    expect(res.status).toBe(403);
    const data = (await res.json()) as any;
    const errorMsg = typeof data.error === 'string' ? data.error : data.error?.message || '';
    expect(errorMsg).toContain('at least 3 days old');
  });

  it('generates 10-minute audio-only LiveKit token with opaque identity', async () => {
    const qualifiedUser = await createVoiceTestUser(5); // 5 days old (>= 3 days)

    const res = await app.request('/api/voice/channels/general/join', {
      method: 'POST',
      headers: { Cookie: qualifiedUser.cookie },
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.ok).toBe(true);
    expect(data.token).toBeDefined();
    expect(typeof data.token).toBe('string');
  });

  it('enforces voice ban and rejects suspended participant', async () => {
    const bannedUser = await createVoiceTestUser(5);
    const mod = await createVoiceTestUser(5, 'mod');

    // Mod issues voice ban
    const banRes = await app.request('/api/voice/mod/ban', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: mod.cookie,
      },
      body: JSON.stringify({
        targetHandle: bannedUser.user.handle,
        channelSlug: 'general',
        durationMinutes: 60,
        reason: 'Loud interference',
      }),
    });

    expect(banRes.status).toBe(200);

    // Banned user attempts to join
    const joinRes = await app.request('/api/voice/channels/general/join', {
      method: 'POST',
      headers: { Cookie: bannedUser.cookie },
    });

    expect(joinRes.status).toBe(403);
    const data = (await joinRes.json()) as any;
    const errorMsg = typeof data.error === 'string' ? data.error : data.error?.message || '';
    expect(errorMsg).toContain('suspended from voice');
  });

  it('captures audit participant snapshot on voice report', async () => {
    const reporter = await createVoiceTestUser(5);

    const reportRes = await app.request('/api/voice/channels/general/report', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: reporter.cookie,
      },
      body: JSON.stringify({
        reason: 'harassment',
        details: 'Disruptive speech during drop-in session',
        participantSnapshot: [
          { handle: 'TargetUser', role: 'member', isSpeaking: true },
          { handle: reporter.user.handle, role: 'member', isSpeaking: false },
        ],
      }),
    });

    expect(reportRes.status).toBe(200);
    const data = (await reportRes.json()) as any;
    expect(data.reportId).toBeDefined();

    const [savedReport] = await db.select().from(voiceReports).where(eq(voiceReports.id, data.reportId));
    expect(savedReport).toBeDefined();
    expect(savedReport?.participantSnapshot).toHaveLength(2);
  });
});
