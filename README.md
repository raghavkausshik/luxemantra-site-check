# Luxe Mantra weekly site check

Automated health check of https://luxemantra.ie, run every Friday by GitHub Actions.

What it checks: every page/post/product loads, products have price/image/Add to cart, add to cart, quantity update, remove item, XMAS20 coupon (until 26 Dec), checkout form and payment methods (card, Klarna, Google/Apple Pay), login/register/lost-password forms render, privacy link, homepage video, mobile menu and layout.

**Safety:** it never clicks "Place order", never enters personal or payment details, and never logs in. Each run uses a fresh browser, so it doesn't affect anyone's cart.

Results (`results/findings.json`, HTML report, screenshots) are saved as the `site-check-results` artifact on each run. A Claude scheduled task reads the latest results on Friday afternoon and emails a summary with suggestions.

Run it any time: **Actions → Weekly site check → Run workflow**.
