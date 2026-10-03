import { db } from '../db/connection.js';
import { rooms } from '../db/schema/index.js';
import { DEFAULT_ROOM_CONFIGS } from '@atrifiles/shared';
import { eq, sql } from 'drizzle-orm';

export interface DefaultRoomDefinition {
  slug: string;
  name: string;
  description: string;
  rulesBlurb: string;
  pinnedMessage: string;
  type: 'chat' | 'cards_confession' | 'cards_collab' | 'feedback';
  config: any;
  showCohortTags: boolean;
}

export const DEFAULT_ROOM_DEFS: DefaultRoomDefinition[] = [
  {
    slug: 'general',
    name: 'General Lounge',
    description: 'Real-time open discussion for the Atria student community.',
    rulesBlurb: '1. No harassment or revealing real identities.\n2. Keep discourse civil and constructive.\n3. Content violating college safety is removed.',
    pinnedMessage: 'Welcome to General Lounge. Respect student anonymity and community boundaries.',
    type: 'chat',
    config: DEFAULT_ROOM_CONFIGS.general,
    showCohortTags: true,
  },
  {
    slug: 'brutal',
    name: 'Brutal Feedback',
    description: 'Constructive, direct feedback on college infrastructure, labs, and student life.',
    rulesBlurb: '1. Focus on systems and facilities, not individual faculty or students.\n2. Protected faculty names are strictly blocked.\n3. Vote on existing posts before creating duplicates.',
    pinnedMessage: 'Brutal Feedback board is strictly upvote-only. Focus feedback on courses and infrastructure.',
    type: 'feedback',
    config: DEFAULT_ROOM_CONFIGS.brutal,
    showCohortTags: false,
  },
  {
    slug: 'confessions',
    name: 'Confessions',
    description: 'Unfiltered anonymous campus thoughts, secrets, and stories.',
    rulesBlurb: '1. No names, phone numbers, or social handles.\n2. Submissions undergo random delayed publication.\n3. Self-harm mentions trigger counselor support.',
    pinnedMessage: 'All submissions are verified and published with a random delay to preserve anonymity.',
    type: 'cards_confession',
    config: DEFAULT_ROOM_CONFIGS.confessions,
    showCohortTags: false,
  },
  {
    slug: 'collab',
    name: 'Project Collab',
    description: 'Find team members for hackathons, study groups, and student projects.',
    rulesBlurb: '1. Clear project scope and required skills.\n2. Inactive projects expire after 30 days.\n3. Leaving opens spots for other students.',
    pinnedMessage: 'Connect with teammates, form squads, and collaborate on student projects.',
    type: 'cards_collab',
    config: DEFAULT_ROOM_CONFIGS.collab,
    showCohortTags: true,
  },
];

/**
 * Idempotently ensures all 4 default rooms exist in the database with their rules and configs.
 * Runs on every server startup in every environment.
 */
export async function ensureDefaultRooms(forceReset = false): Promise<{ ok: boolean; count: number }> {
  let count = 0;

  for (const def of DEFAULT_ROOM_DEFS) {
    const [existing] = await db
      .select({ id: rooms.id, config: rooms.config })
      .from(rooms)
      .where(eq(rooms.slug, def.slug))
      .limit(1);

    if (!existing) {
      await db.insert(rooms).values({
        slug: def.slug,
        name: def.name,
        description: def.description,
        rulesBlurb: def.rulesBlurb,
        pinnedMessage: def.pinnedMessage,
        type: def.type,
        config: def.config,
        showCohortTags: def.showCohortTags,
        isLocked: false,
        isArchived: false,
      });
      count++;
    } else if (forceReset) {
      await db
        .update(rooms)
        .set({
          name: def.name,
          description: def.description,
          rulesBlurb: def.rulesBlurb,
          pinnedMessage: def.pinnedMessage,
          config: def.config,
          showCohortTags: def.showCohortTags,
        })
        .where(eq(rooms.slug, def.slug));
      count++;
    }
  }

  // Backfill membership for all existing active users into default rooms
  try {
    await db.execute(sql`
      INSERT INTO "room_members" ("room_id", "user_id")
      SELECT r.id, u.id
      FROM "rooms" r
      CROSS JOIN (SELECT id FROM "users" WHERE status != 'banned') u
      WHERE r.slug IN ('general', 'brutal', 'confessions', 'collab')
      ON CONFLICT ("room_id", "user_id") DO NOTHING;
    `);
  } catch {
    // Non-blocking in concurrent testing scenarios
  }

  return { ok: true, count };
}

/**
 * Verifies that all 4 default rooms exist.
 */
export async function verifyDefaultRoomsHealth(): Promise<boolean> {
  const existing = await db
    .select({ slug: rooms.slug })
    .from(rooms);

  const existingSlugs = new Set(existing.map((r) => r.slug));
  return DEFAULT_ROOM_DEFS.every((def) => existingSlugs.has(def.slug));
}
