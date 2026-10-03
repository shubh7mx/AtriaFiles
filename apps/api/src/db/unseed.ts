import { db, pool } from './connection.js';
import { users, messages, confessions, collabPosts } from './schema/index.js';
import { eq, or, like } from 'drizzle-orm';

/**
 * Removes all demo/seeded messages and demo users from the database.
 */
export async function unseedDatabase() {
  console.log('[db:unseed] Cleaning up demo users and test messages...');

  try {
    await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;');

    // 1. Delete test messages containing test phrases
    await db
      .delete(messages)
      .where(
        or(
          like(messages.body, '%Seeded public message%'),
          like(messages.body, '%Idempotency test message%'),
          like(messages.body, '%Dedup%'),
          like(messages.body, '%test%'),
        ),
      );

    // 2. Delete test confessions/collab
    await db
      .delete(confessions)
      .where(like(confessions.body, '%Seeded confession%'));

    // 3. Delete demo users (flagged with isDemo: true or demo handles)
    const demoUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(
        or(
          eq(users.isDemo, true),
          eq(users.handle, 'DmUser'),
          eq(users.handle, 'DedupFox'),
          like(users.handle, '%Test%'),
        ),
      );

    if (demoUsers.length > 0) {
      for (const du of demoUsers) {
        await db.delete(messages).where(eq(messages.authorId, du.id));
        await db.delete(confessions).where(eq(confessions.authorId, du.id));
        await db.delete(collabPosts).where(eq(collabPosts.authorId, du.id));
        await db.delete(users).where(eq(users.id, du.id));
      }
      console.log(`[db:unseed] Removed ${demoUsers.length} demo users and their content.`);
    } else {
      console.log('[db:unseed] No demo users found.');
    }

    console.log('[db:unseed] Database unseed complete.');
  } catch (error) {
    console.error('[db:unseed] Unseed error:', error);
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith('unseed.ts') || process.argv[1]?.endsWith('unseed.js')) {
  unseedDatabase();
}
