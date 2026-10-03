import { describe, it, expect } from 'vitest';
import { createApp } from '../apps/api/src/app.js';
import { db } from '../apps/api/src/db/connection.js';
import { users, sessions } from '../apps/api/src/db/schema/index.js';
import { hashEmail } from '../apps/api/src/lib/crypto.js';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { SESSION_COOKIE_NAME } from '../apps/api/src/middlewares/auth.js';

describe('Media & GIF Proxy Security Suite', () => {
  const app = createApp();

  async function createTestUser() {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const email = `media-test-${randomSuffix}@atria.edu`;

    const [user] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(email),
        handle: `MediaUser_${randomSuffix}`,
        role: 'member',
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

  it('rejects unauthenticated requests to trending GIFs', async () => {
    const res = await app.request('/api/media/gifs/trending');
    expect(res.status).toBe(401);
  });

  it('allows authenticated users to query trending GIFs with family-safe rating', async () => {
    const user = await createTestUser();

    const res = await app.request('/api/media/gifs/trending?limit=5', {
      headers: { Cookie: user.cookie },
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.ok).toBe(true);
    expect(data.attribution).toContain('GIPHY');
  });

  it('allows authenticated users to search family-safe GIFs', async () => {
    const user = await createTestUser();

    const res = await app.request('/api/media/gifs/search?q=happy&limit=5', {
      headers: { Cookie: user.cookie },
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.ok).toBe(true);
    expect(data.attribution).toContain('GIPHY');
  });
});
