import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'https://beta.atriafiles.social';

test.describe('Rooms Page & Voice Flags Consistency Suite', () => {
  test('Rooms Page copy and display names invariant', async ({ page }) => {
    // 1. Navigate to /rooms
    await page.goto(`${BASE_URL}/rooms`);
    await page.waitForLoadState('networkidle');

    // 2. Assert Header copy when voice_enabled is off
    const titleText = await page.locator('h1').textContent();
    expect(titleText?.trim()).toBe('Rooms');

    const descText = await page.locator('p[data-meta="true"], p.text-sm, p.text-xs').first().textContent();
    expect(descText).not.toContain('Stages');
    expect(descText).not.toContain('voice rooms');
    expect(descText).not.toContain('audio stages');

    // 3. Assert no tab control when voice is off
    const tabList = page.locator('[role="tablist"]');
    const tabCount = await tabList.count();
    expect(tabCount).toBe(0);

    // 4. Assert room labels: NEVER '#' or bare slug
    const roomHeadings = page.locator('text=General Lounge, text=Brutal Feedback');
    expect(await roomHeadings.count()).toBeGreaterThanOrEqual(1);

    const allRoomCards = await page.locator('a[href^="/rooms/"]').allTextContents();
    for (const cardText of allRoomCards) {
      expect(cardText).not.toContain('#general');
      expect(cardText).not.toContain('#brutal');
      expect(cardText).not.toContain('#freshers');
      expect(cardText).not.toContain('#placements');
    }

    // 5. Assert Board label on Brutal Feedback
    const boardBadge = page.locator('text=Board');
    expect(await boardBadge.count()).toBeGreaterThanOrEqual(1);

    // 6. Assert Eyebrow groupings
    const chatRoomsEyebrow = page.locator('text=Chat rooms');
    const boardsEyebrow = page.locator('text=Boards');
    expect(await chatRoomsEyebrow.count()).toBeGreaterThanOrEqual(1);
    expect(await boardsEyebrow.count()).toBeGreaterThanOrEqual(1);
  });
});
