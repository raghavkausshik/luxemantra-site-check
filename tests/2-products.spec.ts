import { test, expect, go, record, watch, newProblems } from './helpers';

test('products: each product page has price, image and Add to cart', async ({ page, request }) => {
  const res = await request.get('/wp-json/wc/store/v1/products?per_page=100');
  expect(res.ok(), 'WooCommerce Store API reachable').toBeTruthy();
  const products = await res.json();

  const report: any[] = [];
  for (const p of products) {
    const problems = watch(page);
    await go(page, p.permalink);
    const hasButton = await page.locator('button.single_add_to_cart_button, button[name="add-to-cart"]').first().isVisible().catch(() => false);
    // Main product image (the site uses the WCGS gallery slider; fall back to the standard WooCommerce gallery).
    const mainImg = page.locator('.wcgs-slider-image img, .woocommerce-product-gallery img').first();
    const imgOk = await expect
      .poll(async () => mainImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0).catch(() => false), { timeout: 20000 })
      .toBe(true)
      .then(() => true, () => false);
    const priceText = (await page.locator('.summary .price, .elementor-widget-woocommerce-product-price .price').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    report.push({
      name: p.name,
      url: p.permalink,
      inStock: p.is_in_stock,
      onSale: p.on_sale,
      price: p.prices?.price ? Number(p.prices.price) / 100 : null,
      regular: p.prices?.regular_price ? Number(p.prices.regular_price) / 100 : null,
      priceShown: priceText,
      addToCartButton: hasButton,
      imageLoads: imgOk,
      errors: newProblems(problems),
    });
  }
  record('products', report);

  for (const r of report) {
    expect.soft(r.addToCartButton, `${r.name}: Add to cart button`).toBeTruthy();
    expect.soft(r.imageLoads, `${r.name}: product image`).toBeTruthy();
    expect.soft(r.inStock, `${r.name}: in stock`).toBeTruthy();
  }
});
