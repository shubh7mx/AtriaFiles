import { test, expect } from '@playwright/test';

test.describe('AtriaFiles End-to-End Smoke & Security Suite', () => {
  const WEB_URL = process.env.WEB_ORIGIN || 'http://localhost:5173';

  test('E2E Smoke: Navigation, Feed Browsing, DM page & Mod Guards', async ({ page }) => {
    // 1. Visit Home Page
    await page.goto(WEB_URL);
    await expect(page).toHaveTitle(/AtriaFiles/i);

    // 2. Verify Home Page Elements
    const logo = page.locator('text=AtriaFiles').first();
    await expect(logo).toBeVisible();

    // 3. Navigate to Rooms Directory
    await page.goto(`${WEB_URL}/rooms`);
    await expect(page.locator('text=Campus Channels').first()).toBeVisible();

    // 4. Navigate to Confessions Feed
    await page.goto(`${WEB_URL}/confessions`);
    await expect(page.locator('text=Campus Confessions').first()).toBeVisible();

    // 5. Navigate to Collab Board
    await page.goto(`${WEB_URL}/collab`);
    await expect(page.locator('text=Collab Project Board').first()).toBeVisible();

    // 6. Navigate to Design Showcase
    await page.goto(`${WEB_URL}/design`);
    await expect(page.locator('text=Liquid Glass Design System').first()).toBeVisible();

    // 7. Mod Panel Authorization Guard for Unauthenticated user
    await page.goto(`${WEB_URL}/admin`);
    // Should be redirected to /login
    await expect(page).toHaveURL(/.*login/);
  });
});
