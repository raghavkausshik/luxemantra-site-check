// Writes a plain-English results table to the GitHub run page (Job summary).
// Display only: it reads the test results and never changes what is tested.
import fs from 'fs';

const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const f = read('results/findings.json') || {};
const r = read('results/results.json');
const ok = (b) => (b ? '✅' : '❌');
const out = [];

// Overall test status from the Playwright report.
const tests = [];
const walk = (s) => {
  for (const sp of s.specs || []) for (const t of sp.tests) {
    const last = t.results[t.results.length - 1] || {};
    tests.push({ title: sp.title, status: last.status, error: (last.errors?.[0]?.message || '').replace(/\u001b\[[0-9;]*m/g, '').split('\n')[0].slice(0, 200) });
  }
  for (const c of s.suites || []) walk(c);
};
if (r) for (const s of r.suites) walk(s);
const failed = tests.filter((t) => t.status !== 'passed');

out.push(`# Luxe Mantra website check – ${new Date().toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Dublin' })}`);
out.push(failed.length ? `## ❌ ${failed.length} check(s) need attention` : '## ✅ All good');
out.push('');

if (failed.length) {
  out.push('### Needs fixing');
  for (const t of failed) out.push(`- **${t.title}** – ${t.error || t.status}`);
  out.push('');
}

out.push('### Results');
out.push('| Area | Result | Details |');
out.push('|---|---|---|');
const c = f.crawl;
if (c) out.push(`| Pages | ${ok(!c.broken?.length)} | ${c.checked} pages checked${c.broken?.length ? `; broken: ${c.broken.map((b) => `${b.url} (${b.status})`).join(', ')}` : ', none broken'} |`);
for (const p of f.products || []) {
  const good = p.addToCartButton && p.imageLoads && p.inStock;
  const name = String(p.name).replace(/&#8211;/g, '–');
  out.push(`| ${name} | ${ok(good)} | €${p.price}${p.onSale ? ` (was €${p.regular})` : ''}; ${p.inStock ? 'in stock' : '**out of stock**'}; image ${p.imageLoads ? 'OK' : '**missing**'}; Add to cart ${p.addToCartButton ? 'OK' : '**missing**'} |`);
}
const cc = f.cartCheckout;
if (cc) {
  if (cc.cart) out.push(`| Cart totals | ${ok(Math.abs(cc.cart.subtotal - cc.cart.sumLines) < 0.01)} | Subtotal €${cc.cart.subtotal} |`);
  if (cc.quantityUpdate) out.push(`| Change quantity | ${ok(cc.quantityUpdate.after > cc.quantityUpdate.before)} | €${cc.quantityUpdate.before} → €${cc.quantityUpdate.after} |`);
  if (typeof cc.coupon === 'object') out.push(`| Coupon ${cc.coupon.code} | ${ok(Math.abs(cc.coupon.discount - cc.coupon.expected) < 0.02)} | −€${cc.coupon.discount} (expected −€${cc.coupon.expected}) |`);
  else if (cc.coupon) out.push(`| Coupon | ➖ | ${cc.coupon} |`);
  if (cc.removeItem) out.push(`| Remove item | ✅ | Works |`);
  const co = cc.checkout;
  if (co) {
    const card = co.methods?.includes('woocommerce_payments');
    const klarna = co.methods?.includes('woocommerce_payments_klarna');
    out.push(`| Checkout | ${ok(card && co.stripeFrames > 0)} | Card ${card ? '✅' : '❌'} · Klarna ${klarna ? '✅' : '❌'} · Google/Apple Pay ${co.expressCheckoutVisible ? '✅' : '❌'} · PayPal ${co.paypalVisible ? '✅' : '❌'} · ${co.total} |`);
  }
  if (cc.errors?.length) out.push(`| Page errors | ❌ | ${cc.errors.length} new error(s) on cart/checkout |`);
}
const a = f.account;
if (a) out.push(`| Login & register | ${ok(a.login && a.register && a.reset)} | Login ${a.login ? '✅' : '❌'} · Register ${a.register ? '✅' : '❌'} · Lost password ${a.reset ? '✅' : '❌'} · Privacy link ${String(a.privacyHref || '').includes('skincare-privacy-ireland') ? '✅' : '❌'} |`);
const h = f.homepage;
if (h) out.push(`| Homepage | ${ok(h.videoStatus === 200)} | Video ${h.videoStatus === 200 ? 'loads' : `**broken (${h.videoStatus})**`}; Christmas banner ${h.christmasBannerVisible ? 'showing' : 'not showing'} |`);
const m = f.mobile;
if (m) out.push(`| Mobile | ${ok(m.menuOpens && !Object.values(m.horizontalOverflow || {}).some(Boolean))} | Menu opens; ${Object.values(m.horizontalOverflow || {}).some(Boolean) ? '**sideways scrolling on some pages**' : 'no sideways scrolling'} |`);
out.push('');

const notes = [];
if (c?.leftovers?.length) notes.push(`Pages still published that should be removed: ${c.leftovers.join(', ')}`);
if (cc?.checkout && !cc.checkout.paypalVisible) notes.push('PayPal still not showing at checkout (known – left as-is)');
if (notes.length) { out.push('### Still open'); for (const n of notes) out.push(`- ${n}`); out.push(''); }

out.push('_Read-only check: it never places orders or logs in._');

const md = out.join('\n');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
fs.mkdirSync('results', { recursive: true });
fs.writeFileSync('results/summary.md', md + '\n');
console.log(md);
