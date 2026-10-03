import { describe, it, expect } from 'vitest';
import {
  evaluateTextModeration,
  type ProtectedTermEntry,
} from './moderation-engine.js';

describe('Text Moderation Engine Unit Tests', () => {
  const protectedTerms: ProtectedTermEntry[] = [
    { term: 'hateword', kind: 'banned_word' },
    { term: 'Professor Sharma', kind: 'name' },
    { term: 'Dean Ramesh', kind: 'name' },
  ];

  it('Blocks Indian phone numbers in multiple formats', () => {
    const phones = [
      'Call me at 9876543210',
      'Ping +91 9876543210 for notes',
      'My number: 91-98765-43210',
      '+919876543210 is my whatsapp',
      'Contact: 98765 43210',
    ];

    for (const p of phones) {
      const res = evaluateTextModeration(p, { targetType: 'message' }, protectedTerms);
      expect(res.allowed).toBe(false);
      expect(res.outcome).toBe('blocked');
      expect(res.matchedKind).toBe('phone');
    }
  });

  it('Blocks email addresses and social handles', () => {
    const emails = ['Send to student@atria.edu', 'Email: test.user@gmail.com'];
    for (const e of emails) {
      const res = evaluateTextModeration(e, { targetType: 'message' }, protectedTerms);
      expect(res.allowed).toBe(false);
      expect(res.matchedKind).toBe('email');
    }

    const handles = [
      'Follow me @cool_student',
      'My insta: cool_guy99',
      'Add my snap: campus_vibe',
      'Check instagram.com/atria_secret',
    ];
    for (const h of handles) {
      const res = evaluateTextModeration(h, { targetType: 'message' }, protectedTerms);
      expect(res.allowed).toBe(false);
      expect(res.matchedKind).toBe('social');
    }
  });

  it('Blocks URLs for accounts younger than 24 hours', () => {
    const youngUser = { targetType: 'message' as const, userCreatedAt: new Date(Date.now() - 3600000) }; // 1 hr old
    const oldUser = { targetType: 'message' as const, userCreatedAt: new Date(Date.now() - 172800000) }; // 48 hrs old

    const resYoung = evaluateTextModeration('Check out https://github.com/project', youngUser, protectedTerms);
    expect(resYoung.allowed).toBe(false);
    expect(resYoung.matchedKind).toBe('url');

    const resOld = evaluateTextModeration('Check out https://github.com/project', oldUser, protectedTerms);
    expect(resOld.allowed).toBe(true);
  });

  it('Normalizes and blocks leetspeak and spaced banned words', () => {
    const tricks = [
      'This is hateword here',
      'This is h@t3w0rd here',
      'This is h.a.t.e.w.o.r.d here',
      'This is h a t e w o r d here',
      'This is haaaatewoooord here',
    ];

    for (const t of tricks) {
      const res = evaluateTextModeration(t, { targetType: 'message' }, protectedTerms);
      expect(res.allowed).toBe(false);
      expect(res.outcome).toBe('blocked');
      expect(res.matchedKind).toBe('banned_word');
    }
  });

  it('Distinguishes protected names in chat (blocked) vs confessions/collab (needs_review)', () => {
    const text = 'Did you attend Professor Sharma class today?';

    // In Chat -> Blocked
    const chatRes = evaluateTextModeration(text, { targetType: 'message' }, protectedTerms);
    expect(chatRes.outcome).toBe('blocked');
    expect(chatRes.allowed).toBe(false);

    // In Confessions -> Needs Review
    const confessRes = evaluateTextModeration(text, { targetType: 'confession' }, protectedTerms);
    expect(confessRes.outcome).toBe('needs_review');
    expect(confessRes.needsReview).toBe(true);
    expect(confessRes.allowed).toBe(false);
  });

  it('Checks false positives (normal student conversations should pass)', () => {
    const normal = [
      'The robotics workshop starts at 10 AM in Mech block.',
      'Anyone studying for the ISE 6th sem internals?',
      'Let us meet at the canteen stairs after 4pm.',
      'The code repository has 100 stars on github.',
    ];

    for (const n of normal) {
      const res = evaluateTextModeration(
        n,
        { targetType: 'message', userCreatedAt: new Date(Date.now() - 172800000) },
        protectedTerms,
      );
      expect(res.allowed).toBe(true);
      expect(res.outcome).toBe('allowed');
    }
  });
});
