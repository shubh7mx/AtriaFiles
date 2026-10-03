import crypto from 'node:crypto';
import {
  type AvatarConfig,
  AVATAR_PALETTES,
  isPaletteUnlocked,
  isVariantUnlocked,
  AVATAR_VARIANTS,
  getPaletteById,
} from '@atrifiles/shared';

/**
 * Generate a cryptographically random, meaningless 12-character seed.
 * ANONYMITY RULE: Must NEVER be derived from handle, email, ID, or IP.
 */
export function generateAvatarSeed(): string {
  return crypto.randomBytes(6).toString('hex').toLowerCase();
}

/**
 * Generate a randomized default AvatarConfig (v: 2) using free variants & palettes.
 */
export function generateDefaultAvatarConfig(): AvatarConfig {
  const freeVariants = AVATAR_VARIANTS.filter((v) => v.unlock.type === 'free');
  const freePalettes = AVATAR_PALETTES.filter((p) => p.unlock.type === 'free');

  const randomVariant = freeVariants[Math.floor(Math.random() * freeVariants.length)]!.id;
  const randomPalette = freePalettes[Math.floor(Math.random() * freePalettes.length)]!.id;

  return {
    v: 2,
    variant: randomVariant,
    palette: randomPalette,
    seed: generateAvatarSeed(),
  };
}

/**
 * Validate that an avatar config's variant and palette are genuinely unlocked by user
 */
export function validateAvatarUnlock(
  config: AvatarConfig,
  ctx: { karma: number; currentStreak: number; badges: string[] },
): { ok: boolean; error?: string } {
  const paletteDef = getPaletteById(config.palette);
  if (!isPaletteUnlocked(paletteDef, ctx)) {
    return { ok: false, error: `Palette "${paletteDef.name}" is locked.` };
  }

  const variantDef = AVATAR_VARIANTS.find((v) => v.id === config.variant);
  if (!variantDef || !isVariantUnlocked(variantDef, ctx)) {
    return { ok: false, error: `Variant "${config.variant}" is locked.` };
  }

  return { ok: true };
}
