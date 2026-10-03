import { createHmac, randomBytes } from 'node:crypto';
import { env } from '../config.js';
import { makeSampleHandle } from '@atrifiles/shared';

/**
 * Computes an HMAC-SHA256 hash of a normalized college email address.
 * NON-NEGOTIABLE RULE 1: Real email is NEVER written to the database.
 */
export function hashEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  return createHmac('sha256', env.EMAIL_HMAC_SECRET)
    .update(normalized)
    .digest('hex');
}

/**
 * Computes a fast SHA-256 hash for session tokens and OTP codes.
 */
export function hashSecret(secret: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(secret).digest('hex');
}

/**
 * Generates a random cryptographic handle e.g. "RedFox42"
 */
export function generateRandomHandle(): { handle: string; seed: number } {
  // PostgreSQL 32-bit signed integer max is 2147483647
  const seed = randomBytes(4).readInt32BE(0) & 0x7fffffff;
  const handle = makeSampleHandle({ seed });
  return { handle, seed };
}