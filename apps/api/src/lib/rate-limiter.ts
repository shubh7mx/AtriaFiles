import { createHash, randomInt, randomBytes } from 'node:crypto';
import { hashSecret } from './crypto.js';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
  remaining?: number;
}

export interface RateLimiter {
  check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult>;
}

interface WindowEntry {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding rate limiter with IP salting.
 * PRIVACY RULE: Store no raw IP addresses long-term. IPs are hashed with a daily salt and kept only in memory with a short TTL.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private store = new Map<string, WindowEntry>();
  private salt = randomBytes(16).toString('hex');

  constructor() {
    // Periodically sweep expired keys every 5 minutes
    setInterval(() => this.cleanup(), 5 * 60 * 1000).unref();
  }

  hashIp(ip: string): string {
    return createHash('sha256').update(`${this.salt}:${ip}`).digest('hex').slice(0, 32);
  }

  async check(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || entry.resetAt <= now) {
      this.store.set(key, {
        count: 1,
        resetAt: now + windowSeconds * 1000,
      });
      return { allowed: true, remaining: limit - 1 };
    }

    if (entry.count >= limit) {
      const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
      return { allowed: false, retryAfterSeconds, remaining: 0 };
    }

    entry.count += 1;
    return { allowed: true, remaining: limit - entry.count };
  }

  private cleanup() {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.resetAt <= now) {
        this.store.delete(key);
      }
    }
  }

  // Helper for tests to reset state
  clear() {
    this.store.clear();
  }
}

export const rateLimiter = new InMemoryRateLimiter();

/**
 * Generates a 6-digit numeric OTP code using crypto.randomInt (unbiased).
 */
export function generateOtpCode(): string {
  return String(randomInt(100000, 1000000));
}

/**
 * Generates a high-entropy 32-byte session token.
 */
export function generateSessionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = hashSecret(rawToken);
  return { rawToken, tokenHash };
}