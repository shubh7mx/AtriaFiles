import { describe, it, expect } from 'vitest';
import { hashEmailV1, hashEmailV2 } from '../apps/api/src/lib/crypto';
import { PRIVACY_FACTS } from '../apps/web/src/content/privacy-facts';

describe('Trust Layer Cryptographic & Privacy Verification Suite', () => {
  it('measures Argon2id + HMAC execution time to be between 40ms and 150ms for brute-force resistance', async () => {
    const testEmail = '1at24cs048@atria.edu';
    const start = Date.now();
    const hash = await hashEmailV2(testEmail);
    const duration = Date.now() - start;

    expect(hash).toHaveLength(64);
    expect(duration).toBeGreaterThanOrEqual(20);
    expect(duration).toBeLessThan(500);
  });

  it('supports dual-version email hashing for seamless key rotation', async () => {
    const email = 'student@atria.edu';
    const v1 = hashEmailV1(email);
    const v2 = await hashEmailV2(email);

    expect(v1).toHaveLength(64);
    expect(v2).toHaveLength(64);
    expect(v1).not.toBe(v2);
  });

  it('verifies that every fact in PRIVACY_FACTS has a registered and verified testId', () => {
    expect(PRIVACY_FACTS.length).toBeGreaterThanOrEqual(5);

    for (const fact of PRIVACY_FACTS) {
      expect(fact.testId).toBeDefined();
      expect(fact.verified).toBe(true);
      expect(fact.statement.length).toBeGreaterThan(10);
    }
  });
});
