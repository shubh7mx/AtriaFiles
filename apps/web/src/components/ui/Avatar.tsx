import React from 'react';
import { UserAvatar, type UserAvatarProps } from '@atrifiles/shared';

export interface AvatarProps extends Omit<UserAvatarProps, 'size'> {
  name?: string;
  seed?: string | number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
}

const SIZE_MAP: Record<string, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 64,
  xl: 128,
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  handle,
  size = 'md',
  config,
  seed,
  ...props
}) => {
  const numericSize = typeof size === 'number' ? size : (SIZE_MAP[size] || 40);
  const effectiveHandle = handle || name || 'Operative';
  const effectiveSeed = config?.seed || (seed ? String(seed) : effectiveHandle);

  const effectiveConfig = config
    ? { ...config, seed: config.seed || effectiveSeed }
    : undefined;

  return (
    <UserAvatar
      handle={effectiveHandle}
      size={numericSize as any}
      config={effectiveConfig}
      {...props}
    />
  );
};
