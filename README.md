# PedalPoint

[Live store](https://pedalpoint.webyor.com) · [Architecture](docs/architecture-review.md) · [Requirements and gaps](docs/requirements.md) · [Codex records](logs/README.md)

The live deployment uses Vercel and Neon PostgreSQL (`https://pedalpoint.webyor.com`). On 18 December 2026 [Safari private browsing checks](logs/safari-production.md) confirmed public access, search, comparison, frame sizing and mobile navigation, and post-deploy checks on the updated Phase 3 release confirmed the Neon `stock_version` migration, unavailable-frame selection clearing (`DEF-02`), protected route redirects and export access gates. Live authenticated transactions, admin mutations, external AI and geolocation remain unverified in production.

A bicycle storefront for Indian riders, with a companion restock planner in Stratiq. Choose a bike by fit, budget and riding style, check delivery and complete a simulated purchase. The admin can inspect sales and export demand by size without sharing customer details.

**Portfolio demo** Built with Codex. Checkout simulates payment. The public source includes sample products and media credits. Local credentials and database files are excluded.

## Run locally

Use Node 22 and npm. In a new checkout, copy .env.example to .env.local, set a unique admin email and a strong random password of at least 12 characters before the first request. Keep the file private. The application creates the admin once and never promotes an existing shopper on an email match. Changing a bootstrap variable does not rotate an existing password.

```sh
npm ci
npm run build
npm start -- -H 127.0.0.1 -p 3210
```

Open http://127.0.0.1:3210. Use /signup for shoppers and /login for the admin. For development use npm run dev instead of starting a second server. Only one process may open the local database at a time.

## Stack and architecture

Next.js App Router, React, TypeScript, CSS perspective transforms, locally hosted fonts and Pexels footage. See [MEDIA.md](MEDIA.md) for sources. The store starts with 20 bicycles, 15 gear products, 116 size variants and demo height ranges. The ranges are illustrative, not manufacturer sizing advice. The labels K1 and K2 indicate the smaller frames.

- lib/db.ts sets up PostgreSQL. The local default uses PGlite in .data/shop. DATABASE_URL selects a dedicated hosted PostgreSQL database. Use an isolated schema without public data API access. The server needs table creation and read/write privileges. Never share an existing application's schema.
- users holds roles and scrypt password hashes. sessions stores token hashes, with the token in an HTTP-only cookie. The server checks ownership and admin status. Use HTTPS on the public deployment.
- products and variants hold catalog data and stock. fits and pins drive recommendations and delivery. saved and cart are tied to each user. attempts throttles login and finder requests.
- app/api/store/route.ts serializes a user's checkout, locks the cart and products, checks stock, price and cycle delivery, then writes orders, items and sales, decrements inventory and clears the cart in one transaction. Assembly and first service add ₹399 once. Payment is simulated.
- reviews are restricted to buyers. After three reviews, an optional Gemini call writes a summary and tags to summaries. Set GEMINI_API_KEY and GEMINI_MODEL server-side to enable model calls. The provider receives review text for summaries and product information for recommendations. With no model, the finder uses local text similarity on eligible inventory and the review panel shows the original reviews.
- Location lookup is optional and sends approximate coordinates to BigDataCloud only after a button press and browser permission. Manual entry works without it.

## Beyond the core brief

Three-bike comparison, wishlist, a scroll-driven 3D bike studio and on-demand terrain videos, shopper and admin permissions, bike finder, stock alerts, buyer reviews, assembly, address lookup and Stratiq reporting.

**Ride Signals** In Admin → Stratiq, download the JSON inventory snapshot. Launch Ride Signals and load that file. Each row describes one size, current stock, units in open carts and units sold over seven days. Adjust lead time and expected cart conversion to compare scenarios. The export proposes quantities without placing a supplier order. No credentials, shopper records or private Stratiq code are needed.

**Marketing CSV** Import the second export in the standard Stratiq uploader. Source means product category. Leads count distinct accounts with positive cart activity or a purchase per category and day in India. Conversion rate is the percentage who purchased in that group. Revenue is in INR with service fees assigned once to the first bicycle line. Category counts may overlap. The report is not a unique customer count across categories.

## Deployment

Deploy Stratiq's client separately with its existing backend and credentials. Set `NEXT_PUBLIC_STRATIQ_URL` to the Stratiq origin before building PedalPoint. Use a dedicated managed PostgreSQL connection for PedalPoint (e.g., Neon or Supabase pooled URL) and run Vercel functions in a nearby region (`bom1`/`sin1` alongside Neon Singapore). Set admin secrets on the host, never in Git. PGlite is local only.

Production responses include `Content-Security-Policy`, `Permissions-Policy` (`geolocation=(self)`), and `Referrer-Policy: strict-origin-when-cross-origin` headers. Export endpoints (`/api/ride-signals`, `/api/stratiq`) return `401` for signed-out requests and `403` for non-admin shoppers. Per-route `generateMetadata()` exports canonical URLs and `openGraph.url` (omitting transient query params), alongside `app/robots.ts`, `app/sitemap.ts`, `app/not-found.tsx`, `app/error.tsx`, and `public/og-preview.jpg`. Verify the public deployment in a private window and repeat the checks below.

## Local verification

18 December 2026 · Fresh isolated Next.js build, in-memory PGlite and Playwright request clients. Browser-based verification used Safari only. See [Phase 3 results](logs/phase3/README.md) and [prior failures](logs/verification/README.md). The results below refer to local checks.

| Check | Result |
|---|---|
| 20 bicycles, 15 gear items and 116 size variants | Pass |
| 170 cm maps to M, boundary checks and offline recommendations work | Pass |
| Anonymous cart redirects and unauthorized admin mutations are denied | Pass |
| Empty checkout and excessive quantity are blocked | Pass |
| Aero Shell M persists across login and only its size loses stock | Pass |
| Unsupported delivery blocks mixed carts and permits gear alone | Pass |
| Two customers competing for one unit produce one sale | Pass |
| Admin creates a cycle visible in the store, edits it and changes delivery coverage | Pass |
| A stale description edit preserves stock after a sale | Pass |
| Entering 170 cm with sold-out M clears the previous XS selection | Pass |

Phase 3 fixed both earlier failures (`DEF-01` stale stock overwrites and `DEF-02` unavailable frame retention) and passed all 19 isolated local API/regression checks and local Safari interaction checks. A browser-free unit/integration suite (`tests/qa-unit.test.mjs`) also exercises the real TypeScript libraries and API handlers against in-memory PGlite, covering fit rules, catalog seed invariants, scrypt/SHA-256 auth, advisor ranking, CSRF, rate limiting, mixed-cart checkout, `stock_version` conflicts, verified reviews, `401`/`403` export guards, and per-route metadata. Live authenticated checkout/admin mutations, external Gemini AI (`GEMINI_API_KEY` not set on host), live geolocation, and physical iPhone Safari verification remain pending in production.

The original README recorded earlier local checks and a blocked Chromium run. Those historical results are separate from this run. Development and review used Codex. Gemini is optional at runtime. CLAUDE.md was prepared after development. Available transcripts and missing sessions are described in the [archive](logs/README.md).
