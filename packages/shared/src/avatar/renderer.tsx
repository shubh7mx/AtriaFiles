import React, { memo } from 'react';
import Avatar from 'boring-avatars';
import {
  type AvatarConfig,
  type BoringAvatarVariant,
  getPaletteById,
} from './types.js';

export interface UserAvatarProps {
  config?: AvatarConfig | null;
  size?: 24 | 32 | 40 | 64 | 128;
  square?: boolean;
  tier?: 'Unlisted' | 'Cleared' | 'Insider' | 'Keeper' | 'Archivist' | string;
  className?: string;
  handle?: string;
}

/**
 * Tier frame ring styles (CSS-driven for performance)
 */
function getTierFrameClass(tier?: string): string {
  switch (tier) {
    case 'Cleared':
      return 'ring-1 ring-white/30';
    case 'Insider':
      return 'ring-2 ring-[#E5202F]/60 shadow-[0_0_8px_rgba(229,32,47,0.3)]';
    case 'Keeper':
      return 'ring-2 ring-[#E5202F] shadow-[0_0_14px_rgba(229,32,47,0.5)]';
    case 'Archivist':
      return 'ring-2 ring-[#FFD60A] shadow-[0_0_18px_rgba(255,214,10,0.4)]';
    case 'Unlisted':
    default:
      return '';
  }
}

/**
 * Deterministically computes palette and seed from a handle string
 */
const STARTER_PALETTES = ['underground', 'crimson_core', 'mono_slate', 'ember', 'subzero', 'cyberpunk'];

function hashStringToNumber(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * <UserAvatar> component using official boring-avatars library:
 * - Deterministic SVG render based on handle name or explicit seed
 * - Default variant locked to 'beam' for cohesive character face aesthetic
 * - Size-adjusted wrapper with zero layout shift
 * - Static CSS tier frame rings
 */
export const UserAvatar: React.FC<UserAvatarProps> = memo(({
  config,
  size = 40,
  square = false,
  tier = 'Unlisted',
  className = '',
  handle = 'Operative',
}) => {
  const handleHash = hashStringToNumber(handle || 'Operative');

  // Lock default variant to 'beam'
  const variant: BoringAvatarVariant = config?.variant || 'beam';

  const paletteId =
    config?.palette || STARTER_PALETTES[handleHash % STARTER_PALETTES.length] || 'underground';
  const paletteDef = getPaletteById(paletteId);

  // Use the handle itself as the BoringAvatar seed so distinct handles always render distinct faces
  const seed = config?.seed && config.seed !== '000000000000' ? config.seed : handle || 'Operative';

  const tierFrameClass = getTierFrameClass(tier);
  const roundedClass = square ? 'rounded-xl' : 'rounded-full';

  return (
    <div
      role="img"
      aria-label={`Avatar of ${handle}`}
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden ${roundedClass} ${tierFrameClass} ${className}`}
      style={{ width: size, height: size }}
    >
      <Avatar
        size={size}
        name={seed}
        variant={variant}
        colors={paletteDef.colors}
      />
    </div>
  );
});

UserAvatar.displayName = 'UserAvatar';
