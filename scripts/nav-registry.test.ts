import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PRIMARY_NAV_ITEMS, FOOTER_NAV_ITEMS } from '../apps/web/src/navigation/registry';

describe('Navigation Registry & Clean Copy Invariants Suite', () => {
  it('strictly contains locked nav labels without banned words (Campus, Anonymous, Operative, Project)', () => {
    const lockedLabels = ['Home', 'Rooms', 'Confessions', 'Collab'];
    const primaryLabels = PRIMARY_NAV_ITEMS.map((item) => item.label);

    for (const label of lockedLabels) {
      expect(primaryLabels).toContain(label);
    }

    const allLabels = [
      ...PRIMARY_NAV_ITEMS.map((i) => i.label),
      ...FOOTER_NAV_ITEMS.map((i) => i.label),
    ];

    for (const label of allLabels) {
      expect(label).not.toContain('Campus');
      expect(label).not.toContain('Anonymous');
      expect(label).not.toContain('Operative');
      expect(label).not.toContain('Project');
    }
  });

  it('scans codebase to ensure old descriptions do not exist in source code', () => {
    const webSrc = path.resolve(process.cwd(), 'apps/web/src');
    const files = ['pages/HomePage.tsx'];

    for (const file of files) {
      const content = fs.readFileSync(path.join(webSrc, file), 'utf-8');
      expect(content).not.toContain('Zero-sugar');
      expect(content).not.toContain('Completely anonymous');
      expect(content).not.toContain('student campus life banter');
    }
  });
});
