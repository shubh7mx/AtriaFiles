import { db } from './connection.js';
import { settings } from './schema/index.js';

export interface LaunchFeatureFlags {
  voice_enabled: boolean;
  voice_teaser_enabled: boolean;
  stages_enabled: boolean;
  messages_enabled: boolean;
  email_notifications_enabled: boolean;
  share_cards_enabled: boolean;
  gifs_enabled: boolean;
  signups_enabled: boolean;
  indexing_enabled: boolean;
}

export const DEFAULT_LAUNCH_FLAGS: LaunchFeatureFlags = {
  voice_enabled: false,
  voice_teaser_enabled: false,
  stages_enabled: false,
  messages_enabled: false,
  email_notifications_enabled: false,
  share_cards_enabled: false,
  gifs_enabled: true,
  signups_enabled: true,
  indexing_enabled: false,
};

let cachedFlags: LaunchFeatureFlags | null = null;
let lastFlagsFetch = 0;
const FLAGS_CACHE_TTL_MS = 30_000; // 30-second TTL cache

/**
 * Retrieves cached feature flags from database settings table
 */
export async function getLaunchFeatureFlags(): Promise<LaunchFeatureFlags> {
  const now = Date.now();
  if (cachedFlags && now - lastFlagsFetch < FLAGS_CACHE_TTL_MS) {
    return cachedFlags;
  }

  try {
    const rows = await db.select().from(settings);
    const flags: LaunchFeatureFlags = { ...DEFAULT_LAUNCH_FLAGS };

    for (const r of rows) {
      if (r.key in flags) {
        (flags as any)[r.key] = r.value === 'true' || r.value === true;
      }
    }

    cachedFlags = flags;
    lastFlagsFetch = now;
    return flags;
  } catch (err) {
    console.error('[getLaunchFeatureFlags] Failed to query settings, using defaults:', err);
    return cachedFlags || DEFAULT_LAUNCH_FLAGS;
  }
}

/**
 * Updates a feature flag in the settings table
 */
export async function updateLaunchFeatureFlag(key: keyof LaunchFeatureFlags, enabled: boolean): Promise<void> {
  await db
    .insert(settings)
    .values({
      key,
      value: enabled as any,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: enabled as any,
        updatedAt: new Date(),
      },
    });

  cachedFlags = null;
  lastFlagsFetch = 0;
}
