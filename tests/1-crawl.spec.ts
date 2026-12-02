import { test, expect } from '@playwright/test';
import { record } from './helpers';

// Every page, post and product the site publishes, plus every internal link on the homepage, must load.
test('crawl: every page returns 200', async ({ page, request, baseURL }) => {
  const urls = new Set<string>(['/']);

  for (const type of ['pages', 'posts', 'product']) {
    const res = await request.get(`/wp-json/wp/v2/${type}?per_page=100&_fields=link,status`);
    if (res.ok()) for (const item of await res.json()) urls.add(new URL(item.link).pathname);
  }

  await page.goto('/');
  const links = await page.$$eval('a[href]', (as) => as.map((a) => (a as HTMLAnchorElement).href));
  for (const l of links) {
    const u = new URL(l);
    if (u.origin === new URL(baseURL!).origin && !u.search.includes('add-to-cart') && !u.search.includes('remove_item')) urls.add(u.pathname);
  }

  const results: { url: string; status: number }[] = [];
  for (const u of urls) {
    const r = await request.get(u, { maxRedirects: 5 });
    results.push({ url: u, status: r.status() });
  }

  // External links in the footer (social) should resolve; social sites often block bots, so only 404/410 count.
  const social = links.filter((l) => /facebook|instagram|tiktok|pinterest/.test(l));
  const socialResults: { url: string; status: number }[] = [];
  for (const s of [...new Set(social)]) {
    const r = await request.get(s, { maxRedirects: 5 }).catch(() => null);
    socialResults.push({ url: s, status: r?.status() ?? 0 });
  }

  // Pages the owners should unpublish (flagged until removed).
  const leftovers: string[] = [];
  for (const u of ['/member-login-portal/', '/home-copy/']) {
    const r = await request.get(u);
    if (r.status() === 200) leftovers.push(u);
  }

  // Nothing should reference the broken luxemantra.eu domain.
  const home = await (await request.get('/')).text();
  const euRefs = home.split('luxemantra.eu').length - 1;

  const broken = results.filter((r) => r.status !== 200);
  record('crawl', { checked: results.length, broken, socialBroken: socialResults.filter((s) => [404, 410].includes(s.status)), leftovers, euRefs });

  expect.soft(broken, 'pages not returning 200').toEqual([]);
  expect.soft(euRefs, 'homepage references luxemantra.eu').toBe(0);
});
