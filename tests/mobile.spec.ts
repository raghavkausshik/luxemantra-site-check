import { test, expect } from '@playwright/test';
import { CART, record } from './helpers';

test('mobile: menu opens and key pages fit the screen', async ({ page }) => {
  await page.goto('/');
  await page.locator('.elementor-menu-toggle').first().click();
  const menu = page.locator('nav.elementor-nav-menu--dropdown a', { hasText: 'Shop' }).first();
  await expect(menu).toBeVisible({ timeout: 5000 });

  const overflow: Record<string, boolean> = {};
  for (const u of ['/', '/product/ultimate-skin-trio-ireland/', CART]) {
    await page.goto(u);
    overflow[u] = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  }
  await page.screenshot({ path: 'results/mobile-home.png' });
  record('mobile', { menuOpens: true, horizontalOverflow: overflow });
  for (const [u, o] of Object.entries(overflow)) expect.soft(o, `no sideways scrolling on ${u}`).toBeFalsy();
});
