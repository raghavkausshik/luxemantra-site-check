import { test, expect, go, CART, CHECKOUT, record, watch, newProblems, xmasSaleActive } from './helpers';

const euro = (s: string) => Number((s.match(/€\s?([\d,]+\.\d{2})/) || [])[1]?.replace(',', '') ?? NaN);

// Runs in a fresh browser every time, so the cart starts empty and nothing needs restoring.
// SAFETY: never clicks "Place order" and never enters personal or payment details.
test('cart and checkout: add, update, coupon, payment methods', async ({ page }) => {
  const problems = watch(page);
  const out: Record<string, unknown> = {};

  // 1. Add the Christmas Trio from its product page.
  await go(page, '/product/ultimate-skin-trio-ireland/');
  await page.locator('button.single_add_to_cart_button').first().click();
  await expect(page.locator('.woocommerce-message')).toContainText(/added to your (cart|basket)/i);
  out.addToCart = 'ok';

  // 2. Add Sun Protect+ too, via the product page.
  await go(page, '/product/spf-moisturiser-ireland/');
  await page.locator('button.single_add_to_cart_button').first().click();
  await expect(page.locator('.woocommerce-message')).toBeVisible();

  // 3. Cart: two lines, totals add up.
  await go(page, CART);
  // Only the main cart table (the header mini-cart also lists items, twice).
  const rows = page.locator('form.woocommerce-cart-form tr.cart_item');
  await expect(rows).toHaveCount(2);
  const lineTotals = await rows.locator('.product-subtotal').allInnerTexts();
  const subtotal = euro(await page.locator('.cart_totals .cart-subtotal td').first().innerText());
  const sumLines = lineTotals.map(euro).reduce((a, b) => a + b, 0);
  out.cart = { lineTotals, subtotal, sumLines };
  expect.soft(Math.abs(subtotal - sumLines), 'cart subtotal equals sum of lines').toBeLessThan(0.01);

  // 4. Change Sun Protect+ quantity to 2 and confirm totals update.
  const qty = rows.filter({ hasText: 'Sun Protect' }).locator('input.qty');
  await qty.fill('2');
  await qty.blur();
  const updateBtn = page.locator('button[name="update_cart"]');
  if (await updateBtn.isVisible().catch(() => false)) await updateBtn.click({ force: true });
  await expect(page.locator('.woocommerce-message, .woocommerce-info').filter({ hasText: /updated/i })).toBeVisible({ timeout: 15000 });
  await expect.poll(async () => euro(await page.locator('.cart_totals .cart-subtotal td').first().innerText()), { timeout: 15000 }).toBeGreaterThan(subtotal);
  const subtotalAfter = euro(await page.locator('.cart_totals .cart-subtotal td').first().innerText());
  out.quantityUpdate = { before: subtotal, after: subtotalAfter };
  expect.soft(subtotalAfter, 'subtotal increases after qty change').toBeGreaterThan(subtotal);

  // 5. Coupon XMAS20 (while the Christmas sale runs).
  if (xmasSaleActive()) {
    await page.locator('#coupon_code').fill('XMAS20');
    await page.locator('button[name="apply_coupon"]').click();
    await expect(page.locator('.woocommerce-message, .woocommerce-error').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.cart_totals .cart-discount td').first()).toBeVisible({ timeout: 15000 });
    const discountText = await page.locator('.cart_totals .cart-discount td').first().innerText().catch(() => '');
    const discount = euro(discountText);
    const expected = Math.round(subtotalAfter * 0.2 * 100) / 100;
    out.coupon = { code: 'XMAS20', discount, expected };
    expect.soft(Math.abs(discount - expected), 'XMAS20 takes 20% off').toBeLessThan(0.02);
  } else {
    out.coupon = 'skipped (Christmas sale over)';
  }

  // 6. Remove an item works.
  await rows.filter({ hasText: 'Sun Protect' }).locator('a.remove').click();
  await expect(rows).toHaveCount(1, { timeout: 15000 });
  out.removeItem = 'ok';

  // 7. Checkout loads with the form and payment methods. Do NOT place an order.
  await go(page, CHECKOUT);
  await expect(page.locator('#billing_email')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#billing_postcode')).toBeVisible();
  await page.waitForTimeout(6000); // let payment iframes load
  const methods = await page.$$eval('input[name="payment_method"]', (els) => els.map((e) => (e as HTMLInputElement).value));
  const cardFrame = await page.locator('iframe[src*="js.stripe.com"]').count();
  const expressVisible = await page.locator('#wcpay-express-checkout-element').isVisible().catch(() => false);
  const paypalVisible = await page.locator('#ppc-button-ppcp-gateway, [id^="ppc-button"]').first().isVisible().catch(() => false);
  const shippingRow = await page.locator('.woocommerce-shipping-totals').innerText().catch(() => 'none');
  const total = await page.locator('.order-total').innerText().catch(() => '');
  out.checkout = { methods, stripeFrames: cardFrame, expressCheckoutVisible: expressVisible, paypalVisible, shippingRow, total: total.replace(/\s+/g, ' ') };

  expect.soft(methods, 'card payments offered').toContain('woocommerce_payments');
  expect.soft(cardFrame, 'Stripe card form loaded').toBeGreaterThan(0);

  out.errors = newProblems(problems);
  out.knownIssues = problems.filter((p) => p.known).length ? ['PayPal client token still failing (known, left as-is)'] : [];
  record('cartCheckout', out);
  expect.soft(newProblems(problems).filter((p) => p.kind !== 'http-404'), 'no new console/JS errors on cart & checkout').toEqual([]);
});
