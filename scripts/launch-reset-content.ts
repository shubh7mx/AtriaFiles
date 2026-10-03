import { db } from '../apps/api/src/db/connection.js';
import {
  messages,
  reactions,
  reports,
  confessions,
  collabPosts,
  collabMembers,
  notifications,
  pairRequests,
  pairs,
  blocks,
  users,
} from '../apps/api/src/db/schema/index.js';
import { notInArray, eq, sql } from 'drizzle-orm';

const isDryRun = process.argv.includes('--dry-run') || !process.argv.includes('--execute');

async function launchResetContent() {
  console.log(`\n======================================================`);
  console.log(`🧹 ATTRIAFILES LAUNCH CONTENT RESET (${isDryRun ? 'DRY-RUN MODE' : 'EXECUTE MODE'})`);
  console.log(`======================================================`);

  // 1. Identify Admin accounts to protect
  const adminUsers = await db.select({ id: users.id, handle: users.handle }).from(users).where(eq(users.role, 'admin'));
  const adminIds = adminUsers.map((a) => a.id);

  console.log(`🛡️ Preserving ${adminUsers.length} admin accounts: ${adminUsers.map((a) => `@${a.handle}`).join(', ')}`);

  // 2. Count content to purge
  const [[msgCount], [confCount], [collabCount], [notifCount], [repCount], [userCount]] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(messages),
    db.select({ count: sql<number>`count(*)` }).from(confessions),
    db.select({ count: sql<number>`count(*)` }).from(collabPosts),
    db.select({ count: sql<number>`count(*)` }).from(notifications),
    db.select({ count: sql<number>`count(*)` }).from(reports),
    db.select({ count: sql<number>`count(*)` }).from(users).where(adminIds.length > 0 ? notInArray(users.id, adminIds) : sql`true`),
  ]);

  console.log(`\nContent Inventory targeted for purge:`);
  console.log(`- Chat Messages: ${msgCount?.count || 0}`);
  console.log(`- Confessions: ${confCount?.count || 0}`);
  console.log(`- Project Collabs: ${collabCount?.count || 0}`);
  console.log(`- Notifications: ${notifCount?.count || 0}`);
  console.log(`- Safety Reports: ${repCount?.count || 0}`);
  console.log(`- Non-Admin Test Accounts: ${userCount?.count || 0}`);

  if (isDryRun) {
    console.log(`\n⚠️ DRY RUN COMPLETED. No database records were modified.`);
    console.log(`To execute real deletion, run: npm run launch:reset-content -- --execute\n`);
  } else {
    console.log(`\n🗑️ Executing irreversible launch reset...`);
    await db.delete(reactions);
    await db.delete(messages);
    await db.delete(confessions);
    await db.delete(collabMembers);
    await db.delete(collabPosts);
    await db.delete(pairRequests);
    await db.delete(pairs);
    await db.delete(blocks);
    await db.delete(reports);
    await db.delete(notifications);
    if (adminIds.length > 0) {
      await db.delete(users).where(notInArray(users.id, adminIds));
    }
    console.log(`✅ Irreversible launch reset complete. Clean database ready for Monday launch!\n`);
  }
}

launchResetContent().catch(console.error);
