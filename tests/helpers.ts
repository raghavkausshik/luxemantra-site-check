import { Page, test } from '@playwright/test';
import * as fs from 'fs';

export const CART = '/luxe-mantra-cart/';
export const CHECKOUT = '/skincare-checkout-page/';
export const ACCOUNT = '/luxe-mantra-account/';
export const PRIVACY = '/skincare-privacy-ireland/';

// Known issues the owners have chosen to leave for now. Reported as "still open", not as failures.
export const KNOWN = [/ppc-sdk-v6-client-token/i, /PPCP SDK/i];

// Third-party noise that isn't the shop's fault.
const IGNORE = [/facebook|pinterest|pinimg|google-analytics|doubleclick|googletagmanager|tiktok|klaviyo|trustindex/i];

export type Problem = { page: string; kind: string; detail: string; known?: boolean };

/** Collect console errors and failed requests while a page is used. */
export function watch(page: Page) {
  const problems: Problem[] = [];
  const add = (kind: string, detail: string) => {
    if (IGNORE.some((r) => r.test(detail))) return;
    problems.push({ page: page.url(), kind, detail: detail.slice(0, 300), known: KNOWN.some((r) => r.test(detail)) });
  };
  page.on('console', (m) => m.type() === 'error' && add('console', m.text()));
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

export { test };
