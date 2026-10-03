import { z } from 'zod';

export type BoringAvatarVariant = 'marble' | 'beam' | 'pixel' | 'sunset' | 'ring' | 'bauhaus';

export interface PaletteDefinition {
  id: string;
  name: string;
  colors: [string, string, string, string, string];
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  unlock: {
    type: 'free' | 'tier' | 'karma' | 'streak' | 'badge' | 'event' | 'admin';
    tier?: string;
    karma?: number;
    streak?: number;
    badgeId?: string;
  };
}

export interface VariantDefinition {
  id: BoringAvatarVariant;
  name: string;
  description: string;
  unlock: {
    type: 'free' | 'tier' | 'karma';
    tier?: string;
    karma?: number;
  };
}

// ---------------------------------------------------------------------------
// 1. Curated 16 Palettes (5 hex colors each, tested on near-black #07070A)
// ---------------------------------------------------------------------------
export const AVATAR_PALETTES: PaletteDefinition[] = [
  // 6 Free Starter Palettes
  {
    id: 'underground',
    name: 'Underground',
    colors: ['#E5202F', '#1A1A24', '#ECECF1', '#8E8E9A', '#07070A'],
    rarity: 'common',
    unlock: { type: 'free' },
  },
  {
    id: 'crimson_core',
    name: 'Crimson Core',
    colors: ['#FF3B47', '#E5202F', '#A3001A', '#242432', '#ECECF1'],
    rarity: 'common',
    unlock: { type: 'free' },
  },
  {
    id: 'mono_slate',
    name: 'Mono Slate',
    colors: ['#ECECF1', '#8E8E9A', '#4E4E5A', '#1A1A24', '#E5202F'],
    rarity: 'common',
    unlock: { type: 'free' },
  },
  {
    id: 'ember',
    name: 'Ember',
    colors: ['#FF9500', '#FF3B30', '#E5202F', '#3A1418', '#07070A'],
    rarity: 'common',
    unlock: { type: 'free' },
  },
  {
    id: 'steel_matrix',
    name: 'Steel Matrix',
    colors: ['#64D2FF', '#0A84FF', '#1C1C1E', '#2C2C2E', '#E5202F'],
    rarity: 'common',
    unlock: { type: 'free' },
  },
  {
    id: 'midnight_dossier',
    name: 'Midnight Dossier',
    colors: ['#0A84FF', '#5E5CE6', '#0E0E1A', '#1A1A2E', '#ECECF1'],
    rarity: 'common',
    unlock: { type: 'free' },
  },

  // Tier-Unlocked Palettes
  {
    id: 'forest_operative',
    name: 'Forest Operative',
    colors: ['#30D158', '#34C759', '#1A3322', '#0A1A10', '#ECECF1'],
    rarity: 'rare',
    unlock: { type: 'tier', tier: 'Cleared', karma: 50 },
  },
  {
    id: 'gold_clearance',
    name: 'Gold Clearance',
    colors: ['#FFD60A', '#FF9F0A', '#805B00', '#261C00', '#ECECF1'],
    rarity: 'rare',
    unlock: { type: 'tier', tier: 'Cleared', karma: 50 },
  },
  {
    id: 'cyber_neon',
    name: 'Cyber Neon',
    colors: ['#FF2D55', '#AF52DE', '#5856D6', '#007AFF', '#ECECF1'],
    rarity: 'epic',
    unlock: { type: 'tier', tier: 'Insider', karma: 250 },
  },
  {
    id: 'ice_breach',
    name: 'Ice Breach',
    colors: ['#70D7FF', '#E0F7FF', '#004080', '#001F3F', '#E5202F'],
    rarity: 'epic',
    unlock: { type: 'tier', tier: 'Insider', karma: 250 },
  },
  {
    id: 'sunset_horizon',
    name: 'Sunset Horizon',
    colors: ['#FF375F', '#FF7A00', '#FFD60A', '#4A0E2E', '#07070A'],
    rarity: 'epic',
    unlock: { type: 'tier', tier: 'Keeper', karma: 1000 },
  },
  {
    id: 'deep_plasma',
    name: 'Deep Plasma',
    colors: ['#BF5AF2', '#5E5CE6', '#E5202F', '#1C0D2E', '#ECECF1'],
    rarity: 'epic',
    unlock: { type: 'tier', tier: 'Keeper', karma: 1000 },
  },
  {
    id: 'founders_vault',
    name: 'Founders Vault',
    colors: ['#E5202F', '#FFD60A', '#FF3B47', '#A3001A', '#FFFFFF'],
    rarity: 'legendary',
    unlock: { type: 'tier', tier: 'Archivist', karma: 5000 },
  },

  // Streak & Badge Palettes
  {
    id: 'streak_flame',
    name: 'Streak Flame',
    colors: ['#FF453A', '#FF9F0A', '#FFD60A', '#331100', '#FFFFFF'],
    rarity: 'rare',
    unlock: { type: 'streak', streak: 7 },
  },
  {
    id: 'collab_hero',
    name: 'Collab Hero',
    colors: ['#30D158', '#64D2FF', '#0A84FF', '#0A1C2A', '#ECECF1'],
    rarity: 'rare',
    unlock: { type: 'badge', badgeId: 'HELPER' },
  },
  {
    id: 'night_shift',
    name: 'Night Shift',
    colors: ['#5E5CE6', '#BF5AF2', '#140D2E', '#07070A', '#FF375F'],
    rarity: 'rare',
    unlock: { type: 'badge', badgeId: 'NIGHT_OWL' },
  },
];

// ---------------------------------------------------------------------------
// 2. 6 Boring-Avatar Variants & Progression Tiers
// ---------------------------------------------------------------------------
export const AVATAR_VARIANTS: VariantDefinition[] = [
  {
    id: 'marble',
    name: 'Marble',
    description: 'Smooth fluid flow gradients.',
    unlock: { type: 'free' },
  },
  {
    id: 'beam',
    name: 'Beam',
    description: 'Expressive anonymous operative avatar.',
    unlock: { type: 'free' },
  },
  {
    id: 'pixel',
    name: 'Pixel',
    description: '8-bit retro cryptographic grid.',
    unlock: { type: 'tier', tier: 'Cleared', karma: 50 },
  },
  {
    id: 'bauhaus',
    name: 'Bauhaus',
    description: 'Constructivist geometric layout.',
    unlock: { type: 'tier', tier: 'Cleared', karma: 50 },
  },
  {
    id: 'sunset',
    name: 'Sunset',
    description: 'Atmospheric twilight cyber bloom.',
    unlock: { type: 'tier', tier: 'Insider', karma: 250 },
  },
  {
    id: 'ring',
    name: 'Ring',
    description: 'Concentric security clearance rings.',
    unlock: { type: 'tier', tier: 'Insider', karma: 250 },
  },
];

export const BORING_VARIANTS: BoringAvatarVariant[] = [
  'marble',
  'beam',
  'pixel',
  'bauhaus',
  'sunset',
  'ring',
];

// ---------------------------------------------------------------------------
// 3. Avatar Config Zod Schema (v: 2)
// ---------------------------------------------------------------------------
export const avatarConfigSchema = z.object({
  v: z.literal(2).default(2),
  variant: z.enum(['marble', 'beam', 'pixel', 'sunset', 'ring', 'bauhaus']),
  palette: z.string().refine((id) => AVATAR_PALETTES.some((p) => p.id === id), {
    message: 'Palette ID not found in catalog',
  }),
  seed: z.string().regex(/^[a-z0-9]{12}$/, {
    message: 'Seed must be exactly 12 lowercase alphanumeric characters',
  }),
});

export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

// ---------------------------------------------------------------------------
// 4. Helper: Find palette by ID with fallback
// ---------------------------------------------------------------------------
export function getPaletteById(id: string): PaletteDefinition {
  const found = AVATAR_PALETTES.find((p) => p.id === id);
  return found || AVATAR_PALETTES[0]!;
}

// ---------------------------------------------------------------------------
// 5. Helper: Check if user has unlocked palette / variant
// ---------------------------------------------------------------------------
export interface UserUnlockContext {
  karma: number;
  currentStreak: number;
  badges: string[];
}

export function isPaletteUnlocked(palette: PaletteDefinition, ctx: UserUnlockContext): boolean {
  if (palette.unlock.type === 'free') return true;
  if (palette.unlock.type === 'tier' || palette.unlock.type === 'karma') {
    return ctx.karma >= (palette.unlock.karma || 0);
  }
  if (palette.unlock.type === 'streak') {
    return ctx.currentStreak >= (palette.unlock.streak || 0);
  }
  if (palette.unlock.type === 'badge') {
    return ctx.badges.includes(palette.unlock.badgeId || '');
  }
  return false;
}

export function isVariantUnlocked(variant: VariantDefinition, ctx: UserUnlockContext): boolean {
  if (variant.unlock.type === 'free') return true;
  if (variant.unlock.type === 'tier' || variant.unlock.type === 'karma') {
    return ctx.karma >= (variant.unlock.karma || 0);
  }
  return false;
}
