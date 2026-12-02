import { test, expect } from '@playwright/test';
import { ACCOUNT, PRIVACY, record } from './helpers';

// Render-only: never logs in, registers or submits a reset.
test('account: login, register and lost-password forms render', async ({ page }) => {
  await page.goto(ACCOUNT);
  const login = await page.locator('form.woocommerce-form-login #username').isVisible();
  const register = await page.locator('form.woocommerce-form-register #reg_email').isVisible().catch(() => false);
  const privacyHref = await page.locator('.woocommerce-privacy-policy-text a, form.woocommerce-form-register a:has-text("privacy")').first().getAttribute('href').catch(() => null);

  await page.goto(`${ACCOUNT}lost-password/`);
  const reset = await page.locator('#user_login').isVisible();

  record('account', { login, register, privacyHref, reset });
  expect.soft(login, 'login form').toBeTruthy();
  expect.soft(register, 'register form').toBeTruthy();
  expect.soft(privacyHref ?? '', 'register privacy link').toContain(PRIVACY);
  expect.soft(reset, 'lost-password form').toBeTruthy();
});

test('homepage: video and key sections load', async ({ page }) => {
  await page.goto('/');
  const video = await page.request.head('/wp-content/uploads/2026/02/radiance-jar-rotation.mp4');
  const christmas = await page.getByText('XMAS20').first().isVisible().catch(() => false);
  record('homepage', { videoStatus: video.status(), christmasBannerVisible: christmas, today: new Date().toISOString().slice(0, 10) });
  expect.soft(video.status(), 'homepage video file').toBe(200);
});
