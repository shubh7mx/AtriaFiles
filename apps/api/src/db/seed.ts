import { db, pool } from './connection.js';
import {
  users,
  rooms,
  messages,
  confessions,
  collabPosts,
  settings,
} from './schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateDefaultAvatarConfig } from '../lib/avatar-engine.js';
import { env } from '../config.js';
import { eq } from 'drizzle-orm';

export async function seedDatabase(options: { closePool?: boolean } = { closePool: true }) {
  console.log('[db:seed] Seeding database...');

  try {
    // -----------------------------------------------------------------------
    // 1. Mandatory Baseline Rooms
    // -----------------------------------------------------------------------
    const baselineRooms = [
      {
        slug: 'general',
        name: 'General Lounge',
        description:
          'Casual banter, campus vibes, and everyday student thoughts.',
        type: 'chat' as const,
      },
      {
        slug: 'brutal',
        name: 'Brutal Feedback',
        description:
          'Unfiltered, constructive critique on courses, cafeteria, and campus life.',
        type: 'feedback' as const,
      },
      {
        slug: 'confessions',
        name: 'Anonymous Confessions',
        description:
          'Moderator-reviewed anonymous thoughts and wholesome campus confessions.',
        type: 'cards_confession' as const,
      },
      {
        slug: 'collab',
        name: 'Project Collab',
        description:
          'Find co-founders, hackathon teammates, and study partners.',
        type: 'cards_collab' as const,
      },
    ];

    for (const r of baselineRooms) {
      const existing = await db
        .select({ id: rooms.id })
        .from(rooms)
        .where(eq(rooms.slug, r.slug))
        .limit(1);

      if (existing.length === 0) {
        await db.insert(rooms).values(r);
        console.log(`[db:seed] Created room: #${r.slug}`);
      }
    }

    // -----------------------------------------------------------------------
    // 2. Global System Settings
    // -----------------------------------------------------------------------
    const defaultSettings = [
      {
        key: 'dm_unlock_days',
        value: { daysRemaining: 3, unlocked: false },
      },
      {
        key: 'report_auto_hide_threshold',
        value: { threshold: 3 },
      },
      {
        key: 'daily_prompt',
        value: {
          prompt: 'What was the most surprising thing in today’s lab session?',
        },
      },
    ];

    for (const s of defaultSettings) {
      await db
        .insert(settings)
        .values(s)
        .onConflictDoUpdate({ target: settings.key, set: { value: s.value } });
    }
    console.log('[db:seed] Synced global settings.');

    // -----------------------------------------------------------------------
    // 3. Development-Only Mock Seed (Explicitly guarded by SEED_DEMO=true)
    // -----------------------------------------------------------------------
    if (env.NODE_ENV === 'development' && process.env.SEED_DEMO === 'true') {
      console.log('[db:seed] SEED_DEMO=true — seeding mock activity...');

      // Seed 2 sample users
      const email1 = 'student1@atria.edu';
      const email2 = 'student2@atria.edu';

      const emailHash1 = hashEmail(email1);
      const emailHash2 = hashEmail(email2);

      let user1 = (
        await db
          .select()
          .from(users)
          .where(eq(users.emailHash, emailHash1))
          .limit(1)
      )[0];
      if (!user1) {
        const [created] = await db
          .insert(users)
          .values({
            emailHash: emailHash1,
            handle: 'RedFox42',
            avatarConfig: generateDefaultAvatarConfig(),
            role: 'member',
            isDemo: true,
          })
          .returning();
        user1 = created;
      }

      let user2 = (
        await db
          .select()
          .from(users)
          .where(eq(users.emailHash, emailHash2))
          .limit(1)
      )[0];
      if (!user2) {
        const [created] = await db
          .insert(users)
          .values({
            emailHash: emailHash2,
            handle: 'SilentOtter19',
            avatarConfig: generateDefaultAvatarConfig(),
            role: 'member',
            isDemo: true,
          })
          .returning();
        user2 = created;
      }

      const genRoom = (
        await db
          .select()
          .from(rooms)
          .where(eq(rooms.slug, 'general'))
          .limit(1)
      )[0];

      if (genRoom && user1 && user2) {
        // Sample Messages
        await db.insert(messages).values([
          {
            roomId: genRoom.id,
            authorId: user1.id,
            body: 'Welcome to AtriaFiles anonymous college network!',
            status: 'visible',
          },
          {
            roomId: genRoom.id,
            authorId: user2.id,
            body: 'Is the 2nd floor library open late for internals?',
            status: 'visible',
          },
        ]);

        // Sample Confessions
        await db.insert(confessions).values([
          {
            authorId: user1.id,
            body: 'To the student in 5th sem ISE with the orange beanie: your Spotify playlist is awesome!',
            status: 'approved',
            score: 48,
            reactionCount: 48,
            commentCount: 14,
          },
          {
            authorId: user2.id,
            body: 'Attended the wrong engineering math lecture section for 3 weeks before noticing.',
            status: 'approved',
            score: 86,
            reactionCount: 86,
            commentCount: 22,
          },
        ]);

        // Sample Collab Post
        await db.insert(collabPosts).values({
          authorId: user1.id,
          title: 'Smart Campus Shuttle Live Tracker',
          description:
            'Building a real-time GPS tracker app for Atria college shuttles using WebSockets and React. Looking for 1 frontend dev and 1 IoT hardware dev.',
          tags: ['React', 'WebSockets', 'Hardware'],
          spotsTotal: 4,
          spotsTaken: 2,
          status: 'open',
        });

        console.log('[db:seed] Seeded mock messages, confessions, and collabs.');
      }
    }

    console.log('[db:seed] Database seeding complete.');
  } catch (error) {
    console.error('[db:seed] Seeding failed:', error);
    process.exit(1);
  } finally {
    if (options.closePool !== false) {
      await pool.end();
    }
  }
}

// CLI runner
if (
  process.argv[1] &&
  (process.argv[1].endsWith('seed.ts') || process.argv[1].endsWith('seed.js'))
) {
  seedDatabase();
}