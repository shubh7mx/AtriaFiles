export type ModerationOutcome = 'allowed' | 'needs_review' | 'blocked';

export interface ModerationResult {
  outcome: ModerationOutcome;
  allowed: boolean;
  needsReview?: boolean;
  reason?: string;
  flaggedTerms?: string[];
  matchedKind?: 'phone' | 'email' | 'url' | 'social' | 'banned_word' | 'protected_name';
}

export interface ModerationContext {
  targetType: 'message' | 'confession' | 'comment' | 'collab_post';
  userCreatedAt?: Date | string;
}

export interface ProtectedTermEntry {
  term: string;
  kind: 'name' | 'banned_word';
}

/**
 * Normalizes text for leetspeak, repeated characters, and spacing tricks.
 * E.g., "b@nned", "f.u.c.k", "b a n n e d", "fuuuuuck"
 */
export function normalizeText(raw: string): string {
  if (!raw) return '';

  let text = raw.toLowerCase();

  // Leetspeak character substitutions
  const leetMap: Record<string, string> = {
    '@': 'a',
    '4': 'a',
    '8': 'b',
    '3': 'e',
    '1': 'i',
    '!': 'i',
    '|': 'i',
    '0': 'o',
    '5': 's',
    '$': 's',
    '7': 't',
    '+': 't',
    '2': 'z',
    'vv': 'w',
  };

  for (const [char, replacement] of Object.entries(leetMap)) {
    text = text.split(char).join(replacement);
  }

  // Remove interior punctuation/separators that break words (e.g., "f_u_c_k" -> "fuck")
  const collapsed = text.replace(/[\s._\-*~`#^|/\\,]+/g, '');

  // Collapse consecutive repeated characters (2 or more down to 1, e.g. "shiiiit" -> "shit", "haaaate" -> "hate")
  const deduped = text.replace(/(.)\1+/g, '$1');
  const collapsedDeduped = collapsed.replace(/(.)\1+/g, '$1');

  return `${text} ${collapsed} ${deduped} ${collapsedDeduped}`;
}

/**
 * Simple fuzzy matching for protected names (Levenshtein distance <= 1 for short names, <= 2 for long names)
 */
export function fuzzyMatchName(text: string, targetName: string): boolean {
  const normText = text.toLowerCase();
  const normName = targetName.toLowerCase().trim();
  if (normName.length < 3) return false;

  // 1. Direct whole-word or substring match
  const wordRegex = new RegExp(`\\b${normName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  if (wordRegex.test(normText) || normText.includes(normName)) {
    return true;
  }

  // 2. Tokenized word fuzzy check
  const words = normText.split(/[\s,._\-!?:;]+/);
  for (const word of words) {
    if (Math.abs(word.length - normName.length) > 1) continue;
    if (levenshteinDistance(word, normName) <= (normName.length > 5 ? 2 : 1)) {
      return true;
    }
  }

  return false;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost,
      );
    }
  }
  return dp[m]![n]!;
}

/**
 * Comprehensive Content Moderation Engine:
 * 1. Checks banned words & slurs from DB (with leetspeak / de-spaced normalization) FIRST
 * 2. Checks Indian phone numbers (10 digits, +91 patterns, dashes, spaces)
 * 3. Checks email addresses
 * 4. Checks social handles (@name, insta: / snap:)
 * 5. Checks URLs (only allowed for accounts older than 24 hours)
 * 6. Checks protected names (faculty & staff names):
 *    - In chat: blocked
 *    - In Confessions & Collab: needs_review
 */
export function evaluateTextModeration(
  text: string,
  context: ModerationContext,
  protectedTermsList: ProtectedTermEntry[] = [],
): ModerationResult {
  if (!text || text.trim().length === 0) {
    return { outcome: 'blocked', allowed: false, reason: 'Content cannot be empty.' };
  }

  const raw = text.trim();

  // -------------------------------------------------------------------------
  // 1. Banned Words & Slurs from DB (with leetspeak / de-spaced normalization)
  // -------------------------------------------------------------------------
  const normalizedText = normalizeText(raw);
  const bannedWords = protectedTermsList.filter((p) => p.kind === 'banned_word');

  for (const b of bannedWords) {
    const termLower = b.term.toLowerCase().trim();
    if (!termLower) continue;

    const termDeduped = termLower.replace(/(.)\1+/g, '$1');

    // Direct check & normalized check
    const wordRegex = new RegExp(`\\b${termLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (
      wordRegex.test(raw) ||
      normalizedText.includes(termLower) ||
      normalizedText.includes(termDeduped)
    ) {
      return {
        outcome: 'blocked',
        allowed: false,
        reason: `Contains restricted word or prohibited phrase "${b.term}". Community rule 1.`,
        flaggedTerms: [b.term],
        matchedKind: 'banned_word',
      };
    }
  }

  // -------------------------------------------------------------------------
  // 2. Phone Numbers (Indian format: 10 digits, +91, 91-, spaces, parens)
  // -------------------------------------------------------------------------
  const phonePattern = /(?:(?:\+91|91|0)[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}|\b\d{10}\b/;
  if (phonePattern.test(raw)) {
    return {
      outcome: 'blocked',
      allowed: false,
      reason: 'No phone numbers or contact details allowed. Community rule 2.',
      matchedKind: 'phone',
    };
  }

  // -------------------------------------------------------------------------
  // 3. Email addresses
  // -------------------------------------------------------------------------
  const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
  if (emailPattern.test(raw)) {
    return {
      outcome: 'blocked',
      allowed: false,
      reason: 'No email addresses allowed. Keep campus posts strictly anonymous.',
      matchedKind: 'email',
    };
  }

  // -------------------------------------------------------------------------
  // 4. Social media handles (insta / snap / discord followed by handle or profile links)
  // -------------------------------------------------------------------------
  const socialHandlePattern = /(?:(?:follow\s+me|my\s+handle|find\s+me)\s+@[\w._]{3,}|(?:insta(?:gram)?|snap(?:chat)?|tele(?:gram)?|ig|discord)[\s:=-]+[\w._]{3,}|(?:instagram\.com|snapchat\.com|wa\.me|t\.me|linkedin\.com)\/[\w._]+)/i;
  if (socialHandlePattern.test(raw)) {
    return {
      outcome: 'blocked',
      allowed: false,
      reason: 'No social media handles or profile links allowed.',
      matchedKind: 'social',
    };
  }

  // -------------------------------------------------------------------------
  // 5. URLs & External Links (Allow family-safe media/GIF links unconditionally)
  // -------------------------------------------------------------------------
  const isMediaOrGifLink = /(giphy\.com|media\.giphy\.com|\.(gif|png|jpe?g|webp))/i.test(raw);
  const urlPattern = /(?:https?:\/\/|www\.)[^\s/$.?#].[^\s]*/i;
  if (urlPattern.test(raw) && !isMediaOrGifLink) {
    let accountAgeHours = 0;
    if (context.userCreatedAt) {
      const createdDate = new Date(context.userCreatedAt).getTime();
      accountAgeHours = (Date.now() - createdDate) / (1000 * 60 * 60);
    }

    if (accountAgeHours < 24) {
      return {
        outcome: 'blocked',
        allowed: false,
        reason: 'New student accounts (under 24 hours old) cannot post external URLs.',
        matchedKind: 'url',
      };
    }
  }

  // -------------------------------------------------------------------------
  // 6. Protected Names (Faculty & Staff names added by admins)
  // -------------------------------------------------------------------------
  const protectedNames = protectedTermsList.filter((p) => p.kind === 'name');

  for (const nameEntry of protectedNames) {
    const isMatched = fuzzyMatchName(raw, nameEntry.term);
    if (isMatched) {
      if (context.targetType === 'message') {
        return {
          outcome: 'blocked',
          allowed: false,
          reason: `Chat messages cannot mention faculty/staff name "${nameEntry.term}". Please speak generally.`,
          flaggedTerms: [nameEntry.term],
          matchedKind: 'protected_name',
        };
      } else {
        // Confessions and Collab posts go to needs_review (held in queue)
        return {
          outcome: 'needs_review',
          allowed: false,
          needsReview: true,
          reason: `Mention of protected name "${nameEntry.term}" requires moderator review.`,
          flaggedTerms: [nameEntry.term],
          matchedKind: 'protected_name',
        };
      }
    }
  }

  return {
    outcome: 'allowed',
    allowed: true,
  };
}
