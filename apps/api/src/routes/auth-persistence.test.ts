import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, otpCodes } from '../db/schema/index.js';
import { hashEmail, hashSecret } from '../lib/crypto.js';
import { eq } from 'drizzle-orm';

describe('Auth Persistence & Rules Acceptance Lifecycle', () => {
  const app = createApp();

  it('keeps existing handle and rulesAccepted status across multiple OTP logins of the same email', async () => {
    const testEmail = `returning-user-${Date.now()}@atria.edu`;
    const emailHash = hashEmail(testEmail);

    // 1. Initial Login & User Creation
    const code1 = '112233';
    await db.insert(otpCodes).values({
      emailHash,
      codeHash: hashSecret(code1),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      attempts: 0,
    });

    const res1 = await app.request('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, code: code1 }),
    });

    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as any;
    expect(body1.ok).toBe(true);
    expect(body1.isFirstLogin).toBe(true);
    expect(body1.user.rulesAccepted).toBe(false);

    const initialHandle = body1.user.handle;

    // 2. Accept Rules on the Account
    const [dbUser] = await db.select().from(users).where(eq(users.emailHash, emailHash)).limit(1);
    await db.update(users).set({ rulesAcceptedAt: new Date() }).where(eq(users.id, dbUser!.id));

    // 3. Second Login with Same Email
    const code2 = '445566';
    await db.insert(otpCodes).values({
      emailHash,
      codeHash: hashSecret(code2),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      attempts: 0,
    });

    const res2 = await app.request('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, code: code2 }),
    });

    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as any;
    expect(body2.ok).toBe(true);
    // Must NOT be first login
    expect(body2.isFirstLogin).toBe(false);
    // Must retain identical handle and rulesAccepted: true
    expect(body2.user.handle).toBe(initialHandle);
    expect(body2.user.rulesAccepted).toBe(true);
    expect(body2.user.canRerollHandle).toBe(false);
  });
});
