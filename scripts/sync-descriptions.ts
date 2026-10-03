import { db } from '../apps/api/src/db/connection.js';
import { rooms } from '../apps/api/src/db/schema/index.js';
import { eq } from 'drizzle-orm';

async function syncDescriptions() {
  await db.update(rooms).set({ description: 'Casual chat about campus life, classes and everything else.' }).where(eq(rooms.slug, 'general'));
  await db.update(rooms).set({ description: 'Honest feedback about courses, facilities and processes. Not about people.' }).where(eq(rooms.slug, 'brutal'));
  await db.update(rooms).set({ description: 'Anonymous confessions, reviewed by moderators before they appear.' }).where(eq(rooms.slug, 'confessions'));
  await db.update(rooms).set({ description: 'Find teammates for hackathons, study groups and side projects.' }).where(eq(rooms.slug, 'collab'));
  console.log('✅ Synchronized canonical room descriptions locally.');
}

syncDescriptions().catch(console.error);
