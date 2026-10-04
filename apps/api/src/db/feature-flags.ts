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
  landing_theme: string;
  landing_censor_name: boolean;
}

export const DEFAULT_LAUNCH_FLAGS: LaunchFeatureFlags = {
  voice_enabled: true,
  voice_teaser_enabled: false,
  stages_enabled: true,
  messages_enabled: true,
  email_notifications_enabled: false,
  share_cards_enabled: false,
  gifs_enabled: true,
  signups_enabled: true,
  indexing_enabled: false,
  landing_theme: 'glass',
  landing_censor_name: true,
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
        if (r.key === 'landing_theme') {
          flags.landing_theme = typeof r.value === 'string' ? r.value : 'glass';
        } else {
          (flags as any)[r.key] = r.value === 'true' || r.value === true;
        }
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
export async function updateLaunchFeatureFlag(key: keyof LaunchFeatureFlags, value: any): Promise<void> {
  await db
    .insert(settings)
    .values({
      key,
      value: typeof value === 'string' ? value : String(value),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: typeof value === 'string' ? value : String(value),
        updatedAt: new Date(),
      },
    });

  cachedFlags = null;
  lastFlagsFetch = 0;
}
