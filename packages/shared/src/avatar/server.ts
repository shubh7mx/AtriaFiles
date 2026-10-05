import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import BoringAvatars from 'boring-avatars';
import {
  type AvatarConfig,
  type BoringAvatarVariant,
  getPaletteById,
} from './types.js';

const AvatarComponent = (BoringAvatars as any).default || BoringAvatars;

export function renderAvatarSvg(config?: AvatarConfig | null, size: number = 64): string {
  const variant: BoringAvatarVariant = config?.variant || 'beam';
  const paletteDef = getPaletteById(config?.palette || 'underground');
  const seed = config?.seed || '000000000000';

  return renderToStaticMarkup(
    React.createElement(AvatarComponent, {
      size,
      name: seed,
      variant,
      colors: paletteDef.colors,
      square: false,
      title: false,
    })
  );
}
