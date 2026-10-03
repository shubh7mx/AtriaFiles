import { db } from '../db/connection.js';
import { rooms, messages, modActions } from '../db/schema/index.js';
import { eq, and, sql, notInArray } from 'drizzle-orm';

export interface ArchiveResult {
  archivedCount: number;
  roomSlugs: string[];
}

/**
 * Checks all active rooms and archives those that have had no messages for `inactiveDaysThreshold` days.
 * System default: 30 days.
 * Preserves core default rooms: 'general', 'canteen', 'events', 'confessions', 'collab'.
 */
export async function archiveInactiveRooms(
  inactiveDaysThreshold = 30,
  systemActorId?: string,
): Promise<ArchiveResult> {
  const CORE_EXEMPT_SLUGS = ['general', 'canteen', 'events', 'confessions', 'collab'];

  // Select all non-archived chat/requested rooms not in CORE_EXEMPT_SLUGS
  const candidateRooms = await db
    .select({
      id: rooms.id,
      slug: rooms.slug,
      createdAt: rooms.createdAt,
    })
    .from(rooms)
    .where(
      and(
        eq(rooms.isArchived, false),
        notInArray(rooms.slug, CORE_EXEMPT_SLUGS),
      ),
    );

  const archivedSlugs: string[] = [];

  for (const room of candidateRooms) {
    // Get the latest message date or room creation date
    const [latestMsg] = await db
      .select({ createdAt: messages.createdAt })
      .from(messages)
      .where(eq(messages.roomId, room.id))
      .orderBy(sql`${messages.createdAt} DESC`)
      .limit(1);

    const lastActivity = latestMsg ? new Date(latestMsg.createdAt) : new Date(room.createdAt);
    const ageInDays = (Date.now() - lastActivity.getTime()) / (1000 * 60 * 60 * 24);

    if (ageInDays >= inactiveDaysThreshold) {
      // Archive room
      await db
        .update(rooms)
        .set({
          isArchived: true,
          updatedAt: new Date(),
        })
        .where(eq(rooms.id, room.id));

      archivedSlugs.push(room.slug);

      // Log system audit action if actorId is provided
      if (systemActorId) {
        await db.insert(modActions).values({
          actorId: systemActorId,
          action: 'archive_inactive_room',
          targetType: 'room',
          targetId: room.id,
          note: `Auto-archived room #${room.slug} after ${Math.floor(ageInDays)} days of inactivity (threshold: ${inactiveDaysThreshold} days).`,
        });
      }
    }
  }

  return {
    archivedCount: archivedSlugs.length,
    roomSlugs: archivedSlugs,
  };
}
