import crypto from 'node:crypto';
import { hashSecret } from './crypto.js';

// Unambiguous alphabet (no 0, O, 1, I, L)
const INVITE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/**
 * Generate an invite code in ATRIA-XXXX-XXXX format
 */
export function generateInviteCode(): { code: string; codeHash: string } {
  let part1 = '';
  let part2 = '';

  for (let i = 0; i < 4; i++) {
    part1 += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
    part2 += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
  }

  const code = `ATRIA-${part1}-${part2}`;
  const codeHash = hashSecret(code);

  return { code, codeHash };
}

/**
 * Disposable email domain blocklist check
 */
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'sharklasers.com',
  'throwawaymail.com',
  'yopmail.com',
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] || '';
  return DISPOSABLE_DOMAINS.has(domain);
}
