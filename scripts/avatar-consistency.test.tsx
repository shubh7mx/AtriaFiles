import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UserAvatar } from '../apps/web/src/components/ui/UserAvatar';

describe('UserAvatar Consistency Suite', () => {
  it('produces identical deterministic avatar output across different calls for the same handle', () => {
    const handle = 'GlacialPenguin46';

    const s1 = renderToStaticMarkup(<UserAvatar name={handle} size="md" />);
    const s2 = renderToStaticMarkup(<UserAvatar name={handle} size="md" />);

    expect(s1).toBe(s2);
    expect(s1).toContain('<svg');
  });

  it('respects custom avatarConfig palette and seed over raw name', () => {
    const config = {
      variant: 'beam',
      palette: 'ember',
      seed: 'seed12345',
    };

    const s1 = renderToStaticMarkup(<UserAvatar name="UserA" config={config} size="lg" />);
    const s2 = renderToStaticMarkup(<UserAvatar name="UserB" config={config} size="lg" />);

    expect(s1).toBe(s2);
  });
});
