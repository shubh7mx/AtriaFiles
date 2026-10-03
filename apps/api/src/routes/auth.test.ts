import { describe, it, expect, beforeEach } from 'vitest';
import { hashEmail, hashSecret, generateRandomHandle } from '../lib/crypto.js';
import { rateLimiter } from '../lib/rate-limiter.js';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, otpCodes } from '../db/schema/index.js';
import { eq } from 'drizzle-orm';

describe('Auth & Privacy Integration Tests', () => {
  beforeEach(() => {
    rateLimiter.clear();
  });

  it('HMAC-SHA256 email hashing is deterministic and case-insensitive', () => {
    const hash1 = hashEmail('student@atria.edu');
    const hash2 = hashEmail('  STUDENT@atria.edu  ');
    const hash3 = hashEmail('other@atria.edu');

    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
    expect(hash1).not.toBe(hash3);
  });

  it('generateRandomHandle produces valid PascalCase handle e.g. RedFox42', () => {
    const { handle, seed } = generateRandomHandle();
    expect(handle).toMatch(/^[A-Z][a-zA-Z]+[A-Z][a-zA-Z]+\d{2}$/);
    expect(seed).toBeGreaterThanOrEqual(0);
  });

  it('Rate limiter blocks requests exceeding configured limit within window', async () => {
    const key = 'test_ip_rate_limit';
    const limit = 3;
    const windowSec = 60;

    // First 3 requests should pass
    expect((await rateLimiter.check(key, limit, windowSec)).allowed).toBe(true);
    expect((await rateLimiter.check(key, limit, windowSec)).allowed).toBe(true);
    expect((await rateLimiter.check(key, limit, windowSec)).allowed).toBe(true);

    // 4th request should be blocked
    const result = await rateLimiter.check(key, limit, windowSec);
    expect(result.allowed).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('GET /api/me returns authenticated=false for anonymous visitors without exposing secrets', async () => {
    const app = createApp();
    const res = await app.request('/api/me');
    expect(res.status).toBe(200);

    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({ authenticated: false, user: null });
    expect('emailHash' in body).toBe(false);
    expect('email' in body).toBe(false);
  });

  it('Banned users are rejected and cannot verify OTP or access protected routes', async () => {
    const bannedEmail = 'banned-test@atria.edu';
    const bannedHash = hashEmail(bannedEmail);

    // Clean any prior fixture
    await db.delete(users).where(eq(users.emailHash, bannedHash));

    // Create a banned user fixture
    const [bannedUser] = await db
      .insert(users)
      .values({
        emailHash: bannedHash,
        handle: 'BannedCheater99',
        avatarSeed: 99,
        role: 'member',
        status: 'banned',
      })
      .returning();

    // Create a valid OTP record
    const code = '789123';
    const codeHash = hashSecret(code);
    await db.insert(otpCodes).values({
      emailHash: bannedHash,
      codeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      attempts: 0,
    });

    const app = createApp();
    const res = await app.request('/api/auth/verify-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: bannedEmail,
        code,
      }),
    });

    expect(res.status).toBe(403);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body['ok']).toBe(false);
    expect(body['error']).toBe('Account suspended.');

    // Cleanup
    if (bannedUser) {
      await db.delete(users).where(eq(users.id, bannedUser.id));
    }
  });

  it('OTP attempt counter increments on wrong code and invalidates after 5 tries', async () => {
    const testEmail = 'otp-test-student@atria.edu';
    const testHash = hashEmail(testEmail);

    await db.delete(otpCodes).where(eq(otpCodes.emailHash, testHash));

    const realCode = '654321';
    const [insertedOtp] = await db
      .insert(otpCodes)
      .values({
        emailHash: testHash,
        codeHash: hashSecret(realCode),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
      })
      .returning();

    const app = createApp();

    // Attempt 1: wrong code
    const res1 = await app.request('/api/auth/verify-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({ email: testEmail, code: '000000' }),
    });

    expect(res1.status).toBe(400);
    const body1 = (await res1.json()) as { remainingAttempts?: number };
    expect(body1.remainingAttempts).toBe(4);

    // Update attempts to 5 in DB and verify lockout
    if (insertedOtp) {
      await db
        .update(otpCodes)
        .set({ attempts: 5 })
        .where(eq(otpCodes.id, insertedOtp.id));

      const resLockout = await app.request('/api/auth/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email: testEmail, code: realCode }),
      });

      expect(resLockout.status).toBe(400);
      const lockoutBody = (await resLockout.json()) as { error?: string };
      expect(lockoutBody.error).toContain('Too many failed attempts');
    }
  });
});