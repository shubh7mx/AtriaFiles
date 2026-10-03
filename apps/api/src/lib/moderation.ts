import { db } from '../db/connection.js';
import { protectedTerms } from '../db/schema/index.js';
import {
  evaluateTextModeration,
  type ModerationContext,
  type ModerationResult,
  type ProtectedTermEntry,
} from './moderation-engine.js';

let cachedTerms: ProtectedTermEntry[] | null = null;
let lastCacheFetch = 0;
const CACHE_TTL_MS = 60_000; // 1 minute

export async function getProtectedTerms(): Promise<ProtectedTermEntry[]> {
  const now = Date.now();
  if (cachedTerms && now - lastCacheFetch < CACHE_TTL_MS) {
    return cachedTerms;
  }

  try {
    const rows = await db.select({ term: protectedTerms.term, kind: protectedTerms.kind }).from(protectedTerms);
    cachedTerms = rows.map((r) => ({
      term: r.term,
      kind: r.kind,
    }));
    lastCacheFetch = now;
    return cachedTerms;
  } catch (err) {
    console.error('[moderateText] DB protected terms query error:', err);
    return cachedTerms || [];
  }
}

export function invalidateProtectedTermsCache(): void {
  cachedTerms = null;
  lastCacheFetch = 0;
}

/**
 * Moderates text using the full moderation engine and live protected terms from DB.
 */
export async function moderateText(
  text: string,
  context: ModerationContext = { targetType: 'message' },
): Promise<ModerationResult> {
  const terms = await getProtectedTerms();
  return evaluateTextModeration(text, context, terms);
}

export { evaluateTextModeration, type ModerationResult, type ModerationOutcome } from './moderation-engine.js';
