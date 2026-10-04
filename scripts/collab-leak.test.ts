import { describe, it, expect } from 'vitest';
import { createApp } from '../apps/api/src/app';
import { db } from '../apps/api/src/db/connection';
import { users, sessions, collabProfiles, collabPosts } from '../apps/api/src/db/schema';
import { hashEmail } from '../apps/api/src/lib/crypto';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter';
import { eq } from 'drizzle-orm';

const SESSION_COOKIE_NAME = 'af_session';

async function createCollabTestUser(handlePrefix: string) {
  const email = `collab-${handlePrefix.toLowerCase()}-${Date.now()}@atria.edu`;
  const [user] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(email),
      handle: `${handlePrefix}_${Math.floor(Math.random() * 10000)}`,
      role: 'member',
      rulesAcceptedAt: new Date(),
    })
    .returning();

  const token = generateSessionToken();
  await db.insert(sessions).values({
    userId: user!.id,
    tokenHash: token.tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return { user: user!, cookie: `${SESSION_COOKIE_NAME}=${token.rawToken}` };
}

describe('Collab Identity & DTO Anti-Leak Invariant Suite', () => {
  it('creates a separate collab profile and confirms NO handle or user_id is returned', async () => {
    const app = createApp();
    const alice = await createCollabTestUser('Alice');

    // 1. Create Collab Profile
    const createRes = await app.request('/api/collab/profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({
        displayName: 'AliceDev',
        semester: 4,
        branch: 'CSE',
        skills: ['React', 'TypeScript'],
      }),
    });

    expect(createRes.status).toBe(200);
    const profileJson = (await createRes.json()) as any;
    expect(profileJson.ok).toBe(true);
    expect(profileJson.profile.displayName).toBe('AliceDev');

    // Anti-leak assertion: No main handle or user_id in payload
    expect(profileJson.profile.handle).toBeUndefined();
    expect(profileJson.profile.userId).toBeUndefined();
    expect(profileJson.profile.user_id).toBeUndefined();
  });

  it('posts a project and verifies public cards never leak author handle or user_id', async () => {
    const app = createApp();
    const bob = await createCollabTestUser('Bob');

    // Onboard Bob's collab profile
    await app.request('/api/collab/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ displayName: 'BobBuilder', semester: 6, branch: 'ISE', skills: ['Python'] }),
    });

    // Create post
    const postRes = await app.request('/api/collab/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({
        title: 'AI Smart Campus Assistant',
        description: 'Building an open-source campus AI model for course notes.',
        category: 'Hackathon',
        semester: 6,
        branch: 'ISE',
        tags: ['AI', 'Python'],
        spotsTotal: 3,
      }),
    });

    expect(postRes.status).toBe(200);

    // Fetch public posts list
    const listRes = await app.request('/api/collab/posts', {
      headers: { Cookie: bob.cookie },
    });

    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as any;
    expect(listJson.posts.length).toBeGreaterThanOrEqual(1);

    for (const post of listJson.posts) {
      expect(post.authorHandle).toBeUndefined();
      expect(post.authorId).toBeUndefined();
      expect(post.userId).toBeUndefined();
      expect(post.handle).toBeUndefined();
      expect(post.postedByLabel).toContain('Posted by a Sem');
    }
  });
});
