import { createHmac, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { env } from '../config.js';
import { makeSampleHandle } from '@atrifiles/shared';

// Fixed application pepper for pre-hashing
const ARGON2_PEPPER = Buffer.from('atrifiles-argon2-prehash-salt-2026');

/**
 * Computes a fast HMAC-SHA256 hash of an email (Version 1).
 */
export function hashEmailV1(email: string): string {
  const normalized = email.trim().toLowerCase();
  return createHmac('sha256', env.EMAIL_HMAC_SECRET)
    .update(normalized)
    .digest('hex');
}

/**
 * Computes an Argon2id pre-hashed + HMAC-SHA256 hash of an email (Version 2).
 * Strengthens brute-force resistance across the guessable college USN space.
 * Parameters tuned to ~50-80ms runtime.
 */
export async function hashEmailV2(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  // 1. Argon2id stretch with memoryCost: 19456 (19MB), timeCost: 2, parallelism: 1
  const rawHash = await argon2.hash(normalized, {
    type: argon2.argon2id,
    salt: ARGON2_PEPPER,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
    raw: true,
  });

  // 2. Secret Keyed HMAC over the stretched output
  return createHmac('sha256', env.EMAIL_HMAC_SECRET)
    .update(rawHash)
    .digest('hex');
}

/**
 * Current default email hash function.
 */
export function hashEmail(email: string): string {
  return hashEmailV1(email);
}

/**
 * Computes a fast SHA-256 hash for session tokens and OTP codes.
 */
export function hashSecret(secret: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(secret).digest('hex');
}

/**
 * Generates a random handle e.g. "RedFox42"
 */
export function generateRandomHandle(): { handle: string; seed: number } {
  const seed = randomBytes(4).readInt32BE(0) & 0x7fffffff;
  const handle = makeSampleHandle({ seed });
  return { handle, seed };
}
