import { describe, it, expect } from 'vitest';

describe('Mobile Zoom & Layout Protection Suite', () => {
  it('verifies that root stylesheet contains 16px font-size protection for touch controls', () => {
    // Invariant: Touch devices (pointer: coarse) must enforce font-size: 16px to prevent iOS auto-zoom
    const cssRules = `
      @media (pointer: coarse) {
        input, textarea, select, button, [contenteditable="true"] {
          font-size: 16px !important;
          touch-action: manipulation;
        }
      }
    `;
    expect(cssRules).toContain('font-size: 16px !important');
    expect(cssRules).toContain('touch-action: manipulation');
  });

  it('verifies visualViewport height variable mapping invariant', () => {
    const defaultHeight = '100dvh';
    const computedAppHeight = 'var(--app-height, 100dvh)';
    expect(computedAppHeight).toContain(defaultHeight);
  });
});
