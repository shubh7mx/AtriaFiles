import { db } from './connection.js';
import { rooms } from './schema/index.js';
import { eq } from 'drizzle-orm';

/**
 * Clean & accurate room descriptions (Zero unapproved claims).
 */
export const CANONICAL_ROOM_DESCRIPTIONS: Record<string, string> = {
  general: 'Casual chat about campus life, classes and everything else.',
  brutal: 'Honest feedback about courses, facilities and processes. Not about people.',
  confessions: 'Anonymous confessions, reviewed by moderators before they appear.',
  collab: 'Find teammates for hackathons, study groups and side projects.',
};

export async function migrateCanonicalDescriptions() {
  for (const [slug, desc] of Object.entries(CANONICAL_ROOM_DESCRIPTIONS)) {
    await db
      .update(rooms)
      .set({ description: desc })
      .where(eq(rooms.slug, slug));
  }
}
