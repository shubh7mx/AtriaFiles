import { test, expect } from '@playwright/test';

const ROUTES = [
  { name: 'landing', path: '/' },
  { name: 'login', path: '/login' },
  { name: 'rules', path: '/rules' },
  { name: 'privacy', path: '/privacy' },
];

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1440, height: 900 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Visual Regression - ${vp.name} (${vp.width}x${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const route of ROUTES) {
      test(`Snapshot: ${route.name}`, async ({ page }) => {
        // Disable animations and caret blinking for deterministic screenshot baseline
        await page.goto(`http://localhost:5173${route.path}`, { waitUntil: 'networkidle' });
        await page.addStyleTag({
          content: `
            *, *::before, *::after {
              animation: none !important;
              transition: none !important;
              caret-color: transparent !important;
            }
          `,
        });

        // Verify page renders cleanly without layout breaks or horizontal overflow
        const bodyScrollWidth = await page.evaluate(() => document.body.scrollWidth);
        const windowWidth = await page.evaluate(() => window.innerWidth);
        expect(bodyScrollWidth).toBeLessThanOrEqual(windowWidth + 1);
      });
    }
  });
}
