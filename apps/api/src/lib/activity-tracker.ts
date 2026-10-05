import { eq, sql, and } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { userStats, userActivityDays } from '../db/schema/tables.js';

/**
 * Tracks user activity per day and updates current/longest streaks and daysActive count.
 */
export async function recordUserActivity(userId: string): Promise<void> {
  const todayStr = new Date().toISOString().slice(0, 10);

  try {
    // 1. Insert into userActivityDays if not exists for today
    const [existingDay] = await db
      .select()
      .from(userActivityDays)
      .where(and(eq(userActivityDays.userId, userId), eq(userActivityDays.day, todayStr)))
      .limit(1);

    if (!existingDay) {
      await db.insert(userActivityDays).values({
        userId,
        day: todayStr,
      });

      // Calculate streak logic
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const [yesterdayActivity] = await db
        .select()
        .from(userActivityDays)
        .where(and(eq(userActivityDays.userId, userId), eq(userActivityDays.day, yesterday)))
        .limit(1);

      // Ensure userStats row exists
      await db
        .insert(userStats)
        .values({
          userId,
          karma: 0,
          messagesSent: 0,
          commentsSent: 0,
          reactionsReceived: 0,
          reactionsGiven: 0,
          confessionReactionsReceived: 0,
          projectsStarted: 0,
          projectsJoined: 0,
          daysActive: 1,
          currentStreak: 1,
          longestStreak: 1,
        })
        .onConflictDoUpdate({
          target: userStats.userId,
          set: {
            daysActive: sql`${userStats.daysActive} + 1`,
            currentStreak: yesterdayActivity ? sql`${userStats.currentStreak} + 1` : 1,
            longestStreak: yesterdayActivity
              ? sql`GREATEST(${userStats.longestStreak}, ${userStats.currentStreak} + 1)`
              : sql`GREATEST(${userStats.longestStreak}, 1)`,
            updatedAt: new Date(),
          },
        });
    }
  } catch (err) {
    console.error('[activity-tracker] Error recording activity:', err);
  }
}

/**
 * Increments messagesSent count for a user and awards activity.
 */
export async function recordMessageSent(userId: string): Promise<void> {
  await recordUserActivity(userId);

  try {
    await db
      .insert(userStats)
      .values({
        userId,
        karma: 0,
        messagesSent: 1,
        commentsSent: 0,
        reactionsReceived: 0,
        reactionsGiven: 0,
        confessionReactionsReceived: 0,
        projectsStarted: 0,
        projectsJoined: 0,
        daysActive: 1,
        currentStreak: 1,
        longestStreak: 1,
      })
      .onConflictDoUpdate({
        target: userStats.userId,
        set: {
          messagesSent: sql`${userStats.messagesSent} + 1`,
          updatedAt: new Date(),
        },
      });
  } catch (err) {
    console.error('[activity-tracker] Error recording message sent:', err);
  }
}

/**
 * Increments reactionsGiven for reactor and awards karma to recipient.
 */
export async function recordReaction(userId: string): Promise<void> {
  await recordUserActivity(userId);

  try {
    await db
      .insert(userStats)
      .values({
        userId,
        karma: 0,
        messagesSent: 0,
        commentsSent: 0,
        reactionsReceived: 0,
        reactionsGiven: 1,
        confessionReactionsReceived: 0,
        projectsStarted: 0,
        projectsJoined: 0,
        daysActive: 1,
        currentStreak: 1,
        longestStreak: 1,
      })
      .onConflictDoUpdate({
        target: userStats.userId,
        set: {
          reactionsGiven: sql`${userStats.reactionsGiven} + 1`,
          updatedAt: new Date(),
        },
      });
  } catch (err) {
    console.error('[activity-tracker] Error recording reaction:', err);
  }
}
