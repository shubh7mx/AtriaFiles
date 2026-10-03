/**
 * Device & environment capability detector.
 *
 * Checks:
 *  - Lite mode detection: deviceMemory <= 2 OR hardwareConcurrency <= 2, or user turns it on in settings.
 *    (Laptops with 4+ cores get full effects!)
 *  - Reduced motion / reduced transparency user preferences.
 *  - Dev-only override (?motion=on saved in sessionStorage) to force full motion for testing.
 *
 * Sets data attributes on document.documentElement for instant zero-JS CSS fallbacks:
 *  - data-perf="lite" | "full"
 *  - data-reduced-motion="true" | "false"
 *  - data-reduced-transparency="true" | "false"
 *  - data-motion-forced="true" | "false"
 */

export interface PerfCapabilities {
  isLite: boolean;
  prefersReducedMotion: boolean;
  prefersReducedTransparency: boolean;
  canHover: boolean;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  isMotionForced: boolean;
  osReducedMotion: boolean;
}

export const STORAGE_KEY_LITE = 'atria_pref_lite_mode';
export const STORAGE_KEY_REDUCED_MOTION = 'atria_pref_reduced_motion';
export const STORAGE_KEY_REDUCED_TRANSPARENCY = 'atria_pref_reduced_transparency';
export const STORAGE_KEY_FORCE_MOTION = 'atria_force_motion';

export function getStoredPreference(key: string): boolean | null {
  try {
    const val = sessionStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function setStoredPreference(key: string, value: boolean | null): void {
  try {
    if (value === null) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, String(value));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function detectHardwareLite(): boolean {
  if (typeof navigator === 'undefined') return false;

  const concurrency = navigator.hardwareConcurrency;
  const memory = (navigator as unknown as { deviceMemory?: number }).deviceMemory;

  // STRICT RULE: Do NOT enable lite mode on 4-core laptops!
  // Only enable lite if hardware is genuinely restricted (<= 2 cores or <= 2GB RAM)
  if (typeof concurrency === 'number' && concurrency <= 2) {
    return true;
  }
  if (typeof memory === 'number' && memory <= 2) {
    return true;
  }
  return false;
}

export function evaluateCapabilities(): PerfCapabilities {
  if (typeof window === 'undefined') {
    return {
      isLite: false,
      prefersReducedMotion: false,
      prefersReducedTransparency: false,
      canHover: false,
      isMotionForced: false,
      osReducedMotion: false,
    };
  }

  // Check URL param ?motion=on / ?motion=off
  try {
    const params = new URLSearchParams(window.location.search);
    const motionParam = params.get('motion');
    if (motionParam === 'on') {
      sessionStorage.setItem(STORAGE_KEY_FORCE_MOTION, 'true');
    } else if (motionParam === 'off') {
      sessionStorage.setItem(STORAGE_KEY_FORCE_MOTION, 'false');
    }
  } catch {
    // Ignore URL parse errors
  }

  const forceMotion = getStoredPreference(STORAGE_KEY_FORCE_MOTION);
  const isMotionForced = forceMotion === true;

  const storedLite = getStoredPreference(STORAGE_KEY_LITE);
  const storedMotion = getStoredPreference(STORAGE_KEY_REDUCED_MOTION);
  const storedTransparency = getStoredPreference(STORAGE_KEY_REDUCED_TRANSPARENCY);

  const hwLite = detectHardwareLite();
  const osReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const osReducedTransparency = window.matchMedia(
    '(prefers-reduced-transparency: reduce)',
  ).matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // If ?motion=on is set in sessionStorage, force reduced-motion to false
  let prefersReducedMotion = false;
  if (isMotionForced) {
    prefersReducedMotion = false;
  } else if (storedMotion !== null) {
    prefersReducedMotion = storedMotion;
  } else {
    prefersReducedMotion = osReducedMotion;
  }

  const isLite = storedLite !== null ? storedLite : hwLite;
  const prefersReducedTransparency =
    storedTransparency !== null ? storedTransparency : osReducedTransparency;

  // Apply attributes to documentElement so CSS rules take effect immediately
  const root = document.documentElement;
  if (isLite) {
    root.setAttribute('data-perf', 'lite');
  } else {
    root.setAttribute('data-perf', 'full');
  }

  if (prefersReducedMotion) {
    root.setAttribute('data-reduced-motion', 'true');
  } else {
    root.setAttribute('data-reduced-motion', 'false');
  }

  if (isMotionForced) {
    root.setAttribute('data-motion-forced', 'true');
  } else {
    root.removeAttribute('data-motion-forced');
  }

  if (prefersReducedTransparency) {
    root.setAttribute('data-reduced-transparency', 'true');
  } else {
    root.setAttribute('data-reduced-transparency', 'false');
  }

  return {
    isLite,
    prefersReducedMotion,
    prefersReducedTransparency,
    canHover,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: (navigator as unknown as { deviceMemory?: number }).deviceMemory,
    isMotionForced,
    osReducedMotion,
  };
}

export function initPerfObserver(onChange?: (caps: PerfCapabilities) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const transparencyQuery = window.matchMedia('(prefers-reduced-transparency: reduce)');

  const handler = () => {
    const caps = evaluateCapabilities();
    onChange?.(caps);
  };

  motionQuery.addEventListener('change', handler);
  transparencyQuery.addEventListener('change', handler);

  // Evaluate initial capabilities
  const initial = evaluateCapabilities();
  onChange?.(initial);

  return () => {
    motionQuery.removeEventListener('change', handler);
    transparencyQuery.removeEventListener('change', handler);
  };
}
