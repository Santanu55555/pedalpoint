# PedalPoint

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

Deploy Stratiq's client separately with its existing backend and credentials. Set NEXT_PUBLIC_STRATIQ_URL to the Stratiq origin before building PedalPoint. Use a dedicated managed PostgreSQL connection for PedalPoint, such as a Supabase pooled URL. Set admin secrets on the host, never in Git. PGlite is local only. Verify the public deployment in a private window and repeat the checks below.

## Local verification

Playwright API tests use an isolated in-memory database. Build first, then run the following commands. The Chromium journey also needs a local browser installation.

```sh
npx playwright test tests/store.spec.ts
npx playwright install chromium
npm test
```

| Check | Result |
|---|---|
| 35 listings and two eligible matches at 170 cm, with M carried into the listing | Pass |
| Anonymous cart access redirects and shoppers cannot use admin actions or exports | Pass |
| Empty cart and excessive quantities blocked | Pass |
| Sized helmet persists after signing in again | Pass |
| Unsupported pincode blocks mixed carts | Pass |
| Incorrect total rejected and concurrent checkout creates one order | Pass |
| Only the purchased variant loses stock and order details stay private | Pass |
| Buyer review allowed and non-buyer review blocked | Pass |
| Admin adds and edits a bike and updates served pincodes | Pass |
| Test export loads in Stratiq and a longer lead time changes suggested quantities | Pass |

The six grouped API tests passed. A separate in-app browser checkout confirmed ₹27,389 including assembly. The two terrain checks and checkout journey need a Playwright browser. The macOS sandbox blocked Chromium before those tests could start. The in-app browser was used to check single-video playback, off-screen pausing, mobile navigation, Bike Finder focus and simulated checkout. Hosted PostgreSQL, external AI, live geolocation and public deployments remain unverified.
