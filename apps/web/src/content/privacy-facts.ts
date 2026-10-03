/**
 * Single source of truth for all verified privacy facts, claim IDs,
 * public transparency stats, and honest boundaries.
 */

export interface PrivacyFact {
  id: string;
  category: 'storage' | 'identity' | 'network' | 'controls' | 'limits';
  statement: string;
  explanation: string;
  testId: string;
  verified: boolean;
}

export const PRIVACY_FACTS: PrivacyFact[] = [
  {
    id: 'fact-no-raw-email-stored',
    category: 'storage',
    statement: 'Your raw college email address is never stored in our database or logs.',
    explanation: 'We immediately compute a keyed hash made with a secret key and permanently discard the plaintext email address in memory.',
    testId: 'test-anonymity-guard',
    verified: true,
  },
  {
    id: 'fact-no-usn-stored',
    category: 'storage',
    statement: 'Sequential roll numbers from student USNs are never logged or stored.',
    explanation: 'USN roll number digits are parsed in memory strictly to extract graduation year and academic department, then immediately discarded.',
    testId: 'test-identity-classification',
    verified: true,
  },
  {
    id: 'fact-zero-confession-author-link',
    category: 'identity',
    statement: 'Published confessions carry no author ID, session token, or IP address.',
    explanation: 'Confessions are published as unlinked records with random time delays to defeat online presence correlation attacks.',
    testId: 'test-confession-authorless',
    verified: true,
  },
  {
    id: 'fact-unrecorded-voice',
    category: 'network',
    statement: 'Voice channels are real-time, audio-only, and strictly unrecorded.',
    explanation: 'Audio streams pass ephemerally through our WebRTC SFU without saving any audio packets to disk or long-term storage.',
    testId: 'test-voice-unrecorded',
    verified: true,
  },
  {
    id: 'fact-admin-cannot-see-identities',
    category: 'limits',
    statement: 'Admins and moderators cannot see who owns a pseudonym handle.',
    explanation: 'Administrative dashboards enforce data minimization and small-cell suppression (<10 count suppression).',
    testId: 'test-admin-privacy-suppression',
    verified: true,
  },
  {
    id: 'fact-self-serve-deletion',
    category: 'controls',
    statement: 'You can permanently delete your account and data at any time.',
    explanation: 'Account deletion removes your database records, sessions, and private messages with zero residual recovery.',
    testId: 'test-account-deletion',
    verified: true,
  },
];

export const PRIVACY_LIMITS = [
  'Writing style, personal stories, and timestamps can allow classmates to identify you.',
  'Small rooms or niche project threads have fewer participants, making guessing easier.',
  'Taking screenshots or screen recordings on your device is outside platform technical controls.',
  'Your local network or college Wi-Fi can see domain connections to atriafiles.social (though not your encrypted payload).',
  'A valid, binding court order or statutory legal warrant could compel the handover of the data we hold.',
] as const;

export const WHO_CAN_SEE_WHAT = [
  {
    entity: 'Other Students',
    sees: 'Your pseudonym handle, avatar, joined month, and optional department tag.',
    neverSees: 'Your real name, college email, USN roll number, or unshared private data.',
  },
  {
    entity: 'Campus Moderators',
    sees: 'Reported message snapshots, moderation queue items, and public handles.',
    neverSees: 'Your real identity, private messages, or unflagged content.',
  },
  {
    entity: 'Platform Admins',
    sees: 'Aggregate campus metrics (suppressed under 10), safety switches, and system health.',
    neverSees: 'Your plaintext email address or roll number.',
  },
  {
    entity: 'Email Provider (Gmail / SES)',
    sees: 'Your email address during the transient dispatch of single-use 6-digit access codes.',
    neverSees: 'Your pseudonym handle, messages, confessions, or platform activity.',
  },
  {
    entity: 'Cloudflare Edge Proxy',
    sees: 'Encrypted HTTPS traffic and client IP for DDoS and bot defense.',
    neverSees: 'Plaintext database storage or persistent unhashed student records.',
  },
] as const;
