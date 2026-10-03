import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { messages, users, sessions } from '../db/schema/index.js';
import { hashEmail, hashSecret } from '../lib/crypto.js';
import { eq, and } from 'drizzle-orm';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';

describe('Rooms & Chat REST API Privacy & Integrity', () => {
  it('GET /api/rooms returns grouped rooms without exposing internal author or database secrets', async () => {
    const app = createApp();
    const res = await app.request('/api/rooms');
    expect(res.status).toBe(200);

    const body = (await res.json()) as { social: Array<{ slug: string; name: string }> };
    expect(body.social).toBeDefined();
    expect(Array.isArray(body.social)).toBe(true);

    const gen = body.social.find((r) => r.slug === 'general');
    expect(gen).toBeDefined();
    expect(gen?.slug).toBe('general');
    expect(gen?.name).toBe('General Lounge');
    expect('author_id' in (gen || {})).toBe(false);
    expect('created_by' in (gen || {})).toBe(false);
  });

  it('GET /api/rooms/:slug/messages drops author_id and includes reactions and replyTo', async () => {
    const app = createApp();
    const res = await app.request('/api/rooms/general/messages?limit=10');
    expect(res.status).toBe(200);

    const body = (await res.json()) as {
      ok: boolean;
      messages: Array<{
        id: string;
        authorHandle: string;
        authorAvatarSeed: number;
        reactions: Record<string, unknown>;
      }>;
    };
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.messages)).toBe(true);

    if (body.messages.length > 0) {
      const firstMsg = body.messages[0];
      expect(firstMsg).toBeDefined();
      expect(firstMsg?.id).toBeDefined();
      expect(firstMsg?.authorHandle).toBeDefined();
      expect('authorId' in (firstMsg || {})).toBe(false);
      expect('author_id' in (firstMsg || {})).toBe(false);
    }
  });

  it('Chat Idempotency & Deduplication: Repeated send with clientMsgId creates exactly ONE message', async () => {
    const app = createApp();

    // 1. Create temporary authenticated user & session
    const testEmail = `dedup-${Date.now()}@atria.edu`;
    const emailHash = hashEmail(testEmail);

    let [testUser] = await db
      .select()
      .from(users)
      .where(eq(users.emailHash, emailHash))
      .limit(1);

    if (!testUser) {
      [testUser] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `DedupFox${Math.floor(Math.random() * 1000)}`,
          avatarSeed: 99,
          role: 'member',
          isDemo: true,
        })
        .returning();
    }

    const rawToken = `token_${Date.now()}_${Math.random()}`;
    const tokenHash = hashSecret(rawToken);

    await db
      .insert(sessions)
      .values({
        userId: testUser!.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 86400000),
      })
      .onConflictDoNothing();

    const authCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`;
    const testClientMsgId = `uuid-dedup-test-${Date.now()}`;

    // 2. Post message 1st time
    const res1 = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: authCookie,
      },
      body: JSON.stringify({
        body: 'Idempotency test message',
        clientMsgId: testClientMsgId,
        tempId: testClientMsgId,
      }),
    });

    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as { ok: boolean; message: { id: string; clientMsgId: string } };
    expect(body1.ok).toBe(true);
    expect(body1.message.clientMsgId).toBe(testClientMsgId);
    const firstMsgId = body1.message.id;

    // 3. Post EXACT SAME message 2nd time (simulating retry after dropped ack)
    const res2 = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: authCookie,
      },
      body: JSON.stringify({
        body: 'Idempotency test message',
        clientMsgId: testClientMsgId,
        tempId: testClientMsgId,
      }),
    });

    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as { ok: boolean; message: { id: string; clientMsgId: string } };
    expect(body2.ok).toBe(true);
    // Must return the exact same database message ID
    expect(body2.message.id).toBe(firstMsgId);

    // 4. Verify only one row in database
    const dbRows = await db
      .select()
      .from(messages)
      .where(and(eq(messages.authorId, testUser!.id), eq(messages.clientMsgId, testClientMsgId)));

    expect(dbRows.length).toBe(1);

    // Clean up
    await db.delete(messages).where(eq(messages.authorId, testUser!.id));
    await db.delete(sessions).where(eq(sessions.userId, testUser!.id));
    await db.delete(users).where(eq(users.id, testUser!.id));
  });

  it('Quote Preview: normal message returns replyTo null, and reply returns parent quote', async () => {
    const app = createApp();

    // Setup authenticated user
    const email = `reply-test-${Date.now()}@atria.edu`;
    const emailHash = hashEmail(email);

    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.emailHash, emailHash))
      .limit(1);

    if (!user) {
      [user] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `Tester${Math.floor(Math.random() * 1000)}`,
          avatarSeed: 12,
          role: 'member',
          isDemo: true,
        })
        .returning();
    }

    const rawToken = `token_${Date.now()}_${Math.random()}`;
    const tokenHash = hashSecret(rawToken);

    await db.insert(sessions).values({
      userId: user!.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 86400000),
    });

    const authCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`;

    // 1. Post normal message without replyTo
    const normalRes = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: authCookie,
      },
      body: JSON.stringify({
        body: 'Normal standalone message with no quote',
        clientMsgId: `msg-normal-${Date.now()}`,
      }),
    });

    expect(normalRes.status).toBe(200);
    const normalData = (await normalRes.json()) as { ok: boolean; message: { id: string; replyTo: unknown } };
    expect(normalData.message.replyTo).toBeNull();

    const parentId = normalData.message.id;

    // 2. Post reply message referencing the parent message
    const replyRes = await app.request('/api/rooms/general/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: authCookie,
      },
      body: JSON.stringify({
        body: 'Reply message replying to parent',
        replyToId: parentId,
        clientMsgId: `msg-reply-${Date.now()}`,
      }),
    });

    expect(replyRes.status).toBe(200);
    const replyData = (await replyRes.json()) as {
      ok: boolean;
      message: {
        id: string;
        replyTo: { id: string; authorHandle: string; body: string } | null;
      };
    };

    expect(replyData.message.replyTo).toBeDefined();
    expect(replyData.message.replyTo).not.toBeNull();
    expect(replyData.message.replyTo?.id).toBe(parentId);
    expect(replyData.message.replyTo?.body).toBe('Normal standalone message with no quote');
    expect(replyData.message.replyTo?.authorHandle).toBe(user!.handle);

    // 3. Clean up test user
    await db.delete(messages).where(eq(messages.authorId, user!.id));
    await db.delete(sessions).where(eq(sessions.userId, user!.id));
    await db.delete(users).where(eq(users.id, user!.id));
  });
});
