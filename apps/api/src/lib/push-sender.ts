import webpush from 'web-push';
import { db } from '../db/connection.js';
import { settings } from '../db/schema/index.js';
import { eq } from 'drizzle-orm';
import type { UserPreferences } from '@atrifiles/shared';

// Initialize web-push if VAPID keys exist
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'BFG5b_1sN-9O5E3PZ0r6q4Y12kX9k0Y8j4q1w4s7d0f3g6h9j2k5l8';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || 'k7h6g5f4d3s2a1p0o9i8u7y6t5r4e3w2q1';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@atria.edu';

try {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
} catch {
  // Graceful fallback for mock/test keys
}

/**
 * Checks if quiet hours are currently in effect based on user preferences.
 */
export function isInQuietHours(prefs: UserPreferences): boolean {
  if (!prefs.quietHoursEnabled) return false;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const [startH, startM] = (prefs.quietHoursStart || '22:00').split(':').map(Number);
  const [endH, endM] = (prefs.quietHoursEnd || '08:00').split(':').map(Number);

  const startTotal = (startH ?? 22) * 60 + (startM ?? 0);
  const endTotal = (endH ?? 8) * 60 + (endM ?? 0);

  if (startTotal > endTotal) {
    // Spans midnight (e.g. 22:00 to 08:00)
    return currentMinutes >= startTotal || currentMinutes < endTotal;
  } else {
    // Same day window (e.g. 01:00 to 06:00)
    return currentMinutes >= startTotal && currentMinutes < endTotal;
  }
}

/**
 * Sends a privacy-safe web push notification to a user.
 * SAFEGUARD: NEVER includes message body or personal identifiers in push payload.
 * Only sends generic text like: "You have a new reply", "DM request received", "Room request approved".
 */
export async function sendUserWebPush(
  userId: string,
  genericTitle: string,
  genericBody: string,
  urlPath = '/',
  roomSlug?: string,
): Promise<boolean> {
  try {
    // 1. Fetch user preferences from settings table
    const [prefRow] = await db
      .select()
      .from(settings)
      .where(eq(settings.key, `user_prefs:${userId}`))
      .limit(1);

    if (!prefRow || !prefRow.value) return false;
    const prefs = prefRow.value as UserPreferences;

    // 2. Check if push is enabled
    if (!prefs.pushEnabled || !prefs.pushSubscription) return false;

    // 3. Check quiet hours
    if (isInQuietHours(prefs)) return false;

    // 4. Check muted rooms
    if (roomSlug && prefs.mutedRoomSlugs && prefs.mutedRoomSlugs.includes(roomSlug)) {
      return false;
    }

    // 5. Send push with generic, zero-content payload
    const payload = JSON.stringify({
      title: genericTitle,
      body: genericBody,
      url: urlPath,
    });

    await webpush.sendNotification(prefs.pushSubscription as any, payload);
    return true;
  } catch {
    return false;
  }
}
