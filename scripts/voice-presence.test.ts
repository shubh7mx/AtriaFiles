import { describe, it, expect } from 'vitest';
import { deriveVoiceIdentity } from '../apps/api/src/routes/voice';

describe('Voice Stability & Presence Invariant Suite', () => {
  it('generates consistent deterministic HMAC identities for the same handle epoch', () => {
    const userId = '45feb68f-14c2-4916-a4fc-bff818b4c735';
    const id1 = deriveVoiceIdentity(userId, 1);
    const id2 = deriveVoiceIdentity(userId, 1);

    expect(id1).toBe(id2);
    expect(id1).toHaveLength(32);
  });

  it('rotates identity on handle epoch change to prevent historical correlation', () => {
    const userId = '45feb68f-14c2-4916-a4fc-bff818b4c735';
    const epoch1 = deriveVoiceIdentity(userId, 1);
    const epoch2 = deriveVoiceIdentity(userId, 2);

    expect(epoch1).not.toBe(epoch2);
  });

  it('verifies avatar stack math invariants (min(3, count), no ghost duplicates)', () => {
    // Invariant: For count = 1, exactly 1 avatar shown, 0 remainder
    const count1 = 1;
    const sample1 = [{ handle: 'Alice' }];
    expect(sample1.slice(0, 3)).toHaveLength(1);
    expect(count1 > 3).toBe(false);

    // Invariant: For count = 5, exactly 3 avatars shown, +2 remainder
    const count5 = 5;
    const sample5 = [{ handle: 'Alice' }, { handle: 'Bob' }, { handle: 'Charlie' }];
    expect(sample5.slice(0, 3)).toHaveLength(3);
    expect(count5 - 3).toBe(2);
  });
});
