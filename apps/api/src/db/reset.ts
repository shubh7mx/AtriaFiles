import { pool } from './connection.js';
import { seedDatabase } from './seed.js';

/**
 * Wipes tables and re-seeds baseline system settings and rooms.
 */
export async function resetDatabase(options: { closePool?: boolean } = { closePool: true }) {
  console.log('[db:reset] Resetting database tables...');

  try {
    // Truncate all non-system tables with cascade
    await pool.query(`
      TRUNCATE TABLE 
        messages, 
        confessions, 
        comments, 
        reactions, 
        reports, 
        collab_posts, 
        collab_members, 
        room_members, 
        room_requests, 
        dm_requests, 
        blocks, 
        notifications, 
        room_reads, 
        protected_terms, 
        mod_actions, 
        sessions, 
        otp_codes, 
        users, 
        rooms, 
        settings
      CASCADE;
    `);

    console.log('[db:reset] Tables truncated. Re-seeding baseline system data...');
    await seedDatabase({ closePool: false });
    console.log('[db:reset] Database reset & baseline seed complete.');
  } catch (error) {
    console.error('[db:reset] Reset failed:', error);
  } finally {
    if (options.closePool !== false) {
      await pool.end();
    }
  }
}

if (process.argv[1]?.endsWith('reset.ts') || process.argv[1]?.endsWith('reset.js')) {
  resetDatabase();
}
