import { db, pool } from './connection.js';
import { rooms, voiceChannels, settings, protectedTerms } from './schema/index.js';
import { DEFAULT_ROOM_CONFIGS } from '@atrifiles/shared';
import { eq } from 'drizzle-orm';

export interface SeedOptions {
  closePool?: boolean;
  forceOverwrite?: boolean;
}

export async function seedDatabase(options: SeedOptions = { closePool: true, forceOverwrite: false }) {
  console.log('[db:seed] Seeding database structure...');

  try {
    // -----------------------------------------------------------------------
    // 1. Four Mandatory Default Rooms (Pure Structure & Rules, No Fake Content)
    // -----------------------------------------------------------------------
    const defaultRooms = [
      {
        slug: 'general',
        name: 'General Lounge',
        description: 'Casual chat about campus life, classes and everything else.',
        rulesBlurb: '1. Strict student privacy.\n2. Zero harassment or faculty doxxing.\n3. Respect space boundaries.',
        pinnedMessage: 'Welcome to General Lounge. Keep discussions respectful and follow campus safety rules.',
        type: 'chat' as const,
        config: DEFAULT_ROOM_CONFIGS.general,
        showCohortTags: true,
      },
      {
        slug: 'brutal',
        name: 'Brutal Feedback',
        description: 'Honest feedback about courses, facilities and processes. Not about people.',
        rulesBlurb: '1. Talk about the course or process, not the person.\n2. Protected names are strictly blocked.\n3. Upvote existing topics instead of posting duplicates.',
        pinnedMessage: 'Brutal Feedback is for improving campus processes and facilities. No attacks on individuals.',
        type: 'feedback' as const,
        config: DEFAULT_ROOM_CONFIGS.brutal,
        showCohortTags: false,
      },
      {
        slug: 'confessions',
        name: 'Confessions',
        description: 'Anonymous confessions, reviewed by moderators before they appear.',
        rulesBlurb: '1. No names, phone numbers, or social handles.\n2. Submissions undergo random delayed publication.\n3. Self-harm mentions trigger counselor support.',
        pinnedMessage: 'All submissions are verified and published with a random delay to preserve anonymity.',
        type: 'cards_confession' as const,
        config: DEFAULT_ROOM_CONFIGS.confessions,
        showCohortTags: false,
      },
      {
        slug: 'collab',
        name: 'Project Collab',
        description: 'Find teammates for hackathons, study groups and side projects.',
        rulesBlurb: '1. Clear project scope and required skills.\n2. Inactive projects expire after 30 days.\n3. Leaving opens spots for other students.',
        pinnedMessage: 'Connect with teammates, form squads, and collaborate on student projects.',
        type: 'cards_collab' as const,
        config: DEFAULT_ROOM_CONFIGS.collab,
        showCohortTags: true,
      },
    ];

    for (const r of defaultRooms) {
      const existing = await db
        .select({ id: rooms.id, config: rooms.config })
        .from(rooms)
        .where(eq(rooms.slug, r.slug))
        .limit(1);

      if (existing.length === 0) {
        await db.insert(rooms).values({
          slug: r.slug,
          name: r.name,
          description: r.description,
          rulesBlurb: r.rulesBlurb,
          pinnedMessage: r.pinnedMessage,
          type: r.type,
          config: r.config,
          showCohortTags: r.showCohortTags,
          isLocked: false,
          isArchived: false,
        });
        console.log(`[db:seed] Created room: #${r.slug} (${r.name})`);
      } else if (options.forceOverwrite) {
        await db
          .update(rooms)
          .set({
            name: r.name,
            description: r.description,
            rulesBlurb: r.rulesBlurb,
            pinnedMessage: r.pinnedMessage,
            type: r.type,
            config: r.config,
            showCohortTags: r.showCohortTags,
            updatedAt: new Date(),
          })
          .where(eq(rooms.slug, r.slug));
        console.log(`[db:seed] Updated room (forced): #${r.slug}`);
      } else if (!existing[0]?.config) {
        await db
          .update(rooms)
          .set({
            config: r.config,
            rulesBlurb: r.rulesBlurb,
            pinnedMessage: r.pinnedMessage,
          })
          .where(eq(rooms.slug, r.slug));
        console.log(`[db:seed] Synced missing config for: #${r.slug}`);
      }
    }

    // -----------------------------------------------------------------------
    // 2. Default Voice Channels (General Voice Drop-In)
    // -----------------------------------------------------------------------
    const defaultVoiceChannels = [
      {
        slug: 'general',
        name: 'General Lounge Voice',
        description: 'Drop-in voice channel for casual campus conversations and study banter.',
        isDefault: true,
        isLocked: false,
        maxParticipants: 25,
      },
    ];

    for (const vc of defaultVoiceChannels) {
      await db
        .insert(voiceChannels)
        .values(vc)
        .onConflictDoNothing();
      console.log(`[db:seed] Seeded voice channel: #${vc.slug}`);
    }

    // -----------------------------------------------------------------------
    // 3. Global Safety & Platform Settings
    // -----------------------------------------------------------------------
    const defaultSettings = [
      {
        key: 'terms_version',
        value: { version: '1.0.0', effectiveDate: '2026-10-01' },
      },
      {
        key: 'privacy_version',
        value: { version: '1.0.0', effectiveDate: '2026-10-01' },
      },
      {
        key: 'emergency_lockdown',
        value: { enabled: false },
      },
      {
        key: 'raid_mode',
        value: { enabled: false },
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
    // 4. Default Guardrails & Adult Content Blocklist
    // -----------------------------------------------------------------------
    const defaultAdultTerms = [
      'pornhub', 'xvideos', 'xnxx', 'xhamster', 'redtube',
      'youporn', 'stripchat', 'chaturbate', 'onlyfans', 'brazzers',
      'eporner', 'hqporner', 'beeg', 'daftsex', 'spankbang',
      'tube8', 'javhd', 'cam4', 'livejasmin', 'bongacams',
      'desipapa', 'desikahani', 'savita bhabhi', 'antrashna',
      'indianporn', 'desiporn', 'kamababa', 'sexbaba',
      'fsiblog', 'masaladesi', 'chutlund', 'desisex',
    ];

    for (const term of defaultAdultTerms) {
      const existingTerm = await db
        .select()
        .from(protectedTerms)
        .where(eq(protectedTerms.term, term))
        .limit(1);

      if (existingTerm.length === 0) {
        await db.insert(protectedTerms).values({
          term,
          kind: 'banned_word',
        });
      }
    }
    console.log('[db:seed] Synced default guardrails.');

    console.log('[db:seed] Database structure seed complete. Zero fake content created.');
  } catch (err) {
    console.error('❌ [db:seed] Failed to seed database:', err);
    throw err;
  } finally {
    if (options.closePool) {
      await pool.end();
    }
  }
}

if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  const force = process.argv.includes('--force');
  seedDatabase({ closePool: true, forceOverwrite: force }).then(() => process.exit(0));
}
