# THE LAB site (thelabfsj.ca)

Luxx Automotive Boutique Inc., Fort St. John BC. Owners Eric and Christine Wheeler. Static HTML, CSS and JS on Vercel. `PRODUCT.md` has the audience and positioning, but its stack and booking notes are out of date (Tailwind is prebuilt, booking is Cal.com); this file wins.

## Git
- `main` is the live site. Never merge or push to `main` unless the user says so in that message. Work on a branch and share the Vercel preview.
- No attribution lines (Co-Authored-By, "Generated with") in commits or PRs.
- Commit or push only when asked. Keep local `main` fast-forwarded to `origin/main` before merging.
- Preview URLs are `the-lab-git-<branch>-nathans-projects-e8dc0632.vercel.app` and sit behind Vercel login. To share without a login, use the Vercel MCP tool `get_access_to_vercel_url` (link lasts about a day; Hobby allows one at a time).

## Build and test
- Shared header, footer, search overlay and truck-selector modal live once in `src/components/site-*.html`. After editing one, run `python tools/sync_chrome.py` (idempotent). It stamps all pages and normalizes `<head>`. Never hand-edit chrome on a single page.
- Every local CSS and JS link carries `?v=<content hash>` so browsers never pair new HTML with an old cached file. `sync_chrome.py` stamps it. After editing any file in `src/assets/css` or `src/assets/js`, run `python tools/sync_chrome.py` before committing, or the old version stays cached.
- Tailwind is prebuilt: after adding classes run `cd tools/tailwind && npm run build` (`npm install` first; `node_modules` is gitignored).
- Local server: `node dev-server.js` (port 3000, mimics `vercel.json` rewrites).
- Part pages (`/store/parts/<handle>/`), the parts category pages (`/store/egr/`, `/exhaust/`, `/ccv/`, `/accessories/`), `parts-index.js` and the parts half of `sitemap.xml` are built on every Vercel deploy by `node tools/build_parts.mjs` from the live Shopify catalog. They are gitignored; run the script locally to see them (it needs Shopify access, or `--fixture <storefront-response.json>`), and do not commit its changes to `sitemap.xml` or `parts-index.js`.
- Shop ranking: `src/assets/data/sales.json` (units sold per product handle) feeds the "Best selling" sort, the Best seller card tag and the builder's "Most chosen" tag. Refresh monthly: export Shopify sales by product (or the ShopifyQL in `tools/refresh_sales.py`), run `python tools/refresh_sales.py <file>`, commit the JSON. `src/assets/data/picks.json` holds the editorial Top pick / We recommend badges by handle; Eric confirms them. Aggregate counts only, never customer or order data.
- Reviews: `src/assets/data/reviews-all.json` holds every Google review (with customer photos) and Facebook recommendation; `/reviews/` and the home block render it, and `build_reviews.mjs` adds the live Google count and any newer Google review on deploy. Refresh the archive by re-pulling both sources (Google via the Firecrawl Maps reviews tool, Facebook from the page's Reviews tab while signed in). Never edit review text.
- Test in a background browser tab; the user often clicks in the shared pane and cancels long scripts. Block the Web3Forms call when testing forms so nothing is emailed to Eric.
- After any change: no console errors, forms/cart/checkout still work, step changes land below the sticky header.

## Design
`DESIGN-RULES.md` is the rulebook (type scale, spacing tokens, photos, motion, forms). Tokens live in the Foundation block of `src/assets/css/lab.css`; change them there, not per page. Never add `data-reveal` by hand; `reveal.js` does it. Respect reduced motion. Native scroll only.

## Single source of truth
- **Prices** live on the service pages (detailing, tinting, SxS, lighting) and in Shopify. `quote.js` and the walkthrough builders read the service pages. Never copy a price into code or into another page's copy.
- Exception: the Gridiron page keeps static copies of the Shopify bumper prices (Base $2,299, Prerunner $2,599, Full Tube $3,299, winch $3,299/$3,599/$4,299, rear $2,299, custom colour +$550, bed liner +$750). These match Gridiron's own site, gridironmfg.ca (Eric, 2026-12-26: never price above it). Update it when Shopify changes.
- Form option labels in `intake.js` must match the strings the builders pass to `window.labHandoff` exactly, or the pre-tick breaks.
- **Vehicle sizes** live in `src/assets/js/vehicle-size.js` (year, make, model, and a seat question when a model came both ways). It decides the detailing size and tint package (vans have no tint package: they are priced per window, and the customer counts the side windows); never ask the customer to pick a size. To fix a vehicle, change its type letter there.
- Every "Get a quote" or "Estimate" button must lead to something that delivers one: `/contact/?service=<name>#form` opens the quote tool with the service chosen. Do not add a button whose promise nothing fulfills.

## Booking flow
Detailing and tint never take quote requests (Eric, 2026-12-26): the customer picks the vehicle, sees the price and books. Only lighting, tuning, bumpers and custom installs go out as quotes.

Form (`intake.js`) -> Web3Forms email to the shop inbox -> confirmation with Cal.com embedded and pre-filled (`cal.com/the-lab/detailing-drop-off` for detailing, `cal.com/the-lab/eric-services` for everything else) -> the customer pays in full at pickup. There is no booking deposit (removed 2026-12 at the owners' request); do not reintroduce one or link the Shopify deposit product. Do not say Eric confirms the final price after seeing the vehicle. Shop number for Text Us and fallbacks: (250) 261-9502. GoHighLevel is fully removed; do not reintroduce it.

## Claims
Do not publish these until Eric confirms them: "authorized dealer for every brand", "certified specialists". Eric confirmed "satisfaction guarantee" (2026-11-18). Push in-shop service; mobile detailing exists but is never advertised. UV claims max "up to 99%" (never 99.9%). Do not state anything about legality of delete/emissions products beyond "off-road use only"; legality questions go to Eric. Do not describe SMS marketing, lead magnets or a fitment gallery as live.

## Never
- Enter credentials, payment data or API keys anywhere.
- Download files without asking first.
- Delete or overwrite photos in `src/assets` without looking at them. Export sizes per `DESIGN-RULES.md`; never upload originals.
