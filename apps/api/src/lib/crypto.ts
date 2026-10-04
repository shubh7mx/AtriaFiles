import { createHmac, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import argon2 from 'argon2';
import { env } from '../config.js';
import { makeSampleHandle } from '@atrifiles/shared';

// Fixed application pepper for pre-hashing
const ARGON2_PEPPER = Buffer.from('atrifiles-argon2-prehash-salt-2026');

/**
 * Encrypts an email address for secure transactional notification delivery.
 */
export function encryptEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const key = Buffer.from(env.SESSION_SECRET.padEnd(32, '0').slice(0, 32), 'utf-8');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf-8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts an encrypted email payload for transactional notifications.
 */
export function decryptEmail(encryptedPayload?: string | null): string | null {
  if (!encryptedPayload || typeof encryptedPayload !== 'string') return null;
  try {
    const parts = encryptedPayload.split(':');
    if (parts.length !== 3) return null;
    const [ivHex, authTagHex, encryptedHex] = parts;
    if (!ivHex || !authTagHex || !encryptedHex) return null;
    const key = Buffer.from(env.SESSION_SECRET.padEnd(32, '0').slice(0, 32), 'utf-8');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    return decipher.update(Buffer.from(encryptedHex, 'hex')).toString('utf-8') + decipher.final('utf-8');
  } catch {
    return null;
  }
}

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
