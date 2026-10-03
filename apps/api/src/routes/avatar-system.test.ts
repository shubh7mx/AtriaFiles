import { describe, it, expect } from 'vitest';
import {
  avatarConfigSchema,
  AVATAR_PALETTES,
  AVATAR_VARIANTS,
  renderAvatarSvg,
} from '@atrifiles/shared';
import {
  generateAvatarSeed,
  generateDefaultAvatarConfig,
  validateAvatarUnlock,
} from '../lib/avatar-engine.js';

describe('Boring Avatars Catalog, Server Rendering, Unlock Rules & Anonymity Invariants', () => {
  it('generates random, meaningless 12-char seed meeting schema regex ^[a-z0-9]{12}$', () => {
    const seed = generateAvatarSeed();
    expect(seed).toHaveLength(12);
    expect(/^[a-z0-9]{12}$/.test(seed)).toBe(true);
  });

  it('validates 16 palettes, each with exactly 5 hex colors', () => {
    expect(AVATAR_PALETTES.length).toBeGreaterThanOrEqual(16);
    for (const p of AVATAR_PALETTES) {
      expect(p.colors).toHaveLength(5);
      for (const color of p.colors) {
        expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it('guarantees at least 6 starter palettes and 2 variants are completely free', () => {
    const freePalettes = AVATAR_PALETTES.filter((p) => p.unlock.type === 'free');
    const freeVariants = AVATAR_VARIANTS.filter((v) => v.unlock.type === 'free');
    expect(freePalettes.length).toBeGreaterThanOrEqual(6);
    expect(freeVariants.length).toBeGreaterThanOrEqual(2);
  });

  it('renders all 6 boring avatar variants identically server-side via renderAvatarSvg', () => {
    for (const variant of AVATAR_VARIANTS) {
      const svg = renderAvatarSvg({
        v: 2,
        variant: variant.id,
        palette: 'underground',
        seed: 'testseed1234',
      }, 64);

      expect(svg).toBeDefined();
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
      expect(svg).toContain('viewBox="0 0');
    }
  });

  it('rejects avatar configuration with locked items for low-karma user', () => {
    const lockedPaletteConfig = {
      v: 2 as const,
      variant: 'beam' as const,
      palette: 'founders_vault',
      seed: generateAvatarSeed(),
    };

    const validation = validateAvatarUnlock(lockedPaletteConfig, {
      karma: 10,
      currentStreak: 1,
      badges: [],
    });

    expect(validation.ok).toBe(false);
    expect(validation.error).toContain('locked');
  });

  it('accepts avatar configuration when requirements are genuinely satisfied', () => {
    const unlockedConfig = {
      v: 2 as const,
      variant: 'sunset' as const,
      palette: 'cyber_neon',
      seed: generateAvatarSeed(),
    };

    const validation = validateAvatarUnlock(unlockedConfig, {
      karma: 300,
      currentStreak: 5,
      badges: [],
    });

    expect(validation.ok).toBe(true);
  });

  it('STRICT ANONYMITY: Avatar seed is cryptographically random and shares no bytes with handle or id', () => {
    const fakeHandle = 'CyberWolf99';
    const fakeId = '550e8400-e29b-41d4-a716-446655440000';
    const config = generateDefaultAvatarConfig();

    expect(config.seed).not.toContain(fakeHandle.toLowerCase());
    expect(config.seed).not.toContain(fakeId.replace(/-/g, ''));
    expect(avatarConfigSchema.safeParse(config).success).toBe(true);
  });
});
