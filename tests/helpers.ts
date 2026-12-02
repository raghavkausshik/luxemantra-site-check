import { Page, test as base, expect } from '@playwright/test';
import * as fs from 'fs';

export const CART = '/luxe-mantra-cart/';
export const CHECKOUT = '/skincare-checkout-page/';
export const ACCOUNT = '/luxe-mantra-account/';
export const PRIVACY = '/skincare-privacy-ireland/';

// Known issues the owners have chosen to leave for now. Reported as "still open", not as failures.
export const KNOWN = [/ppc-sdk-v6-client-token/i, /PPCP SDK/i];

// Third-party noise that isn't the shop's fault.
const IGNORE = [/facebook|pinterest|pinimg|google-analytics|doubleclick|googletagmanager|tiktok|klaviyo|trustindex|youtube|ytimg|googlevideo|blocked-for-speed|ERR_ABORTED|ERR_FAILED/i];

// Tracking and video embeds make pages very slow to finish loading; the shop works without them.
const BLOCK = /facebook\.(com|net)|pinterest|pinimg|tiktok|klaviyo|google-analytics|googletagmanager|doubleclick|youtube\.com|ytimg|googlevideo|trustindex/i;

/** Open a page without waiting for every tracker and video to finish. */
export const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(BLOCK, (route) => route.abort('blockedbyclient'));
    // The "Sign up & get 15% off" Elementor popup covers the page for new visitors.
    // Close it the way a shopper would whenever it appears, then carry on.
    await page.addLocatorHandler(page.locator('.elementor-popup-modal .dialog-close-button').first(), async (close) => {
      await close.click({ timeout: 5_000 }).catch(() => {});
    });
    await use(page);
  },
});
export { expect };

export type Problem = { page: string; kind: string; detail: string; known?: boolean };

/** Collect console errors and failed requests while a page is used. */
export function watch(page: Page) {
  const problems: Problem[] = [];
  const add = (kind: string, detail: string) => {
    if (IGNORE.some((r) => r.test(detail))) return;
    problems.push({ page: page.url(), kind, detail: detail.slice(0, 300), known: KNOWN.some((r) => r.test(detail)) });
  };
  // "Failed to load resource" console lines repeat what the request/response listeners record (with the URL), so skip them.
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/i.test(m.text()) && add('console', m.text()));
  page.on('pageerror', (e) => add('js-exception', e.message));
  page.on('requestfailed', (r) => add('request-failed', `${r.url()} (${r.failure()?.errorText})`));
  page.on('response', (r) => r.status() >= 400 && add(`http-${r.status()}`, r.url()));
  return problems;
}

/** Append findings to results/findings.json so the Claude report step can read them. */
export function record(section: string, data: unknown) {
  fs.mkdirSync('results', { recursive: true });
  const file = 'results/findings.json';
  const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  all[section] = data;
  all.generatedAt = new Date().toISOString();
  fs.writeFileSync(file, JSON.stringify(all, null, 2));
}

export function newProblems(problems: Problem[]) {
  return problems.filter((p) => !p.known);
}

export const xmasSaleActive = () => new Date() <= new Date('2026-12-26T23:59:59Z');

