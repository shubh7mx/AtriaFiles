import React, { useMemo } from 'react';
import BoringAvatar from 'boring-avatars';

export interface UserAvatarProps {
  name: string;
  size?: number | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'beam' | 'marble' | 'pixel' | 'sunset' | 'ring' | 'bauhaus';
  palette?: string;
  className?: string;
  config?: {
    variant?: string;
    palette?: string;
    seed?: string | number;
    colors?: string[];
  } | null;
}

export const AVATAR_PALETTES: Record<string, string[]> = {
  underground: ['#07070A', '#E5202F', '#FF3B47', '#8E8E9A', '#ECECF1'],
  ember: ['#121218', '#FF5A66', '#FFD60A', '#30D158', '#5E9EFF'],
  neon: ['#0A0A10', '#E5202F', '#00F0FF', '#7000FF', '#FFFFFF'],
  darkness: ['#000000', '#1A1A24', '#333344', '#E5202F', '#E0E0E0'],
};

/**
 * Universal UserAvatar Component:
 * - Single source of truth for avatar generation across all views.
 * - Generates identical deterministic colors and face shapes.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  size = 'md',
  variant = 'beam',
  palette = 'underground',
  className = '',
  config,
}) => {
  const numericSize = useMemo(() => {
    if (typeof size === 'number') return size;
    switch (size) {
      case 'xs':
        return 20;
      case 'sm':
        return 28;
      case 'md':
        return 36;
      case 'lg':
        return 48;
      case 'xl':
        return 64;
      default:
        return 36;
    }
  }, [size]);

  const cleanSeed = useMemo(() => {
    if (config?.seed !== undefined && config?.seed !== null) return String(config.seed);
    if (!name) return 'atria';
    return name.replace(/^@/, '').toLowerCase().trim();
  }, [config, name]);

  const resolvedVariant = (config?.variant as any) || variant || 'beam';
  const resolvedColors = useMemo(() => {
    if (config?.colors && Array.isArray(config.colors) && config.colors.length > 0) {
      return config.colors;
    }
    const palKey = config?.palette || palette || 'underground';
    return AVATAR_PALETTES[palKey] || AVATAR_PALETTES.underground;
  }, [config, palette]);

  return (
    <div
      className={`inline-flex shrink-0 rounded-full overflow-hidden select-none bg-[#121218] ${className}`}
      style={{ width: numericSize, height: numericSize }}
      aria-hidden="true"
    >
      <BoringAvatar
        size={numericSize}
        name={cleanSeed}
        variant={resolvedVariant}
        colors={resolvedColors}
      />
    </div>
  );
};
