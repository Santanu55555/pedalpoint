# PedalPoint contributor guide

Prepared by Codex with Santanu Mohapatra on 18 December 2026 during a post-development review. The filename follows the evaluation checklist. This guide records current context and decisions. It was written after the original build. No use of Claude Code is established by this file.

## Purpose and people

Help Indian shoppers choose a bicycle that fits their height, riding style and budget, check whether a large item can reach them, and buy the exact stocked size with a simulated payment. A successful demonstration ends with a visible order and a matching decrease in inventory.

- **Shopper** — a first-time buyer may know their height and commute but have no experience choosing frames. Show the recommendation, available alternatives, price in INR and delivery constraints before payment. Allow browsing without location or login.
- **Administrator** — a store operator needs to publish bikes and gear, monitor individual sizes, change delivery coverage, inspect purchases and export aggregate demand without sharing private customer records.

## Architecture and ownership

One Next.js 16 App Router application uses React 19, TypeScript in strict mode, Zod and PostgreSQL. Keep related purchases in one transaction. Use Postgres.js for a dedicated hosted database (Neon on the reported Vercel deployment), PGlite for local work and an in-memory instance for isolated API tests. The connection layer initializes the schema and seed data on first use. Hosted initialization takes an advisory lock. Avoid schema changes during this evaluation.

| Path | Owns |
|---|---|
| `app/[[...path]]/page.tsx` | Dynamic page resolution, authentication redirects, role and order ownership gates |
| `app/Store.tsx` | Catalogue, search, fit, comparison, account, cart, orders, admin UI and mutation requests |
| `app/layout.tsx`, `style.css`, `ride.css` | Metadata, typography, responsive styling |
| `app/Gallery.tsx`, `BikeStudio.tsx`, `bicycle.ts` | Video lifecycle, interaction and Three.js rendering |
| `app/api/store/route.ts` | JSON actions, validation, role checks and transactions |
| `app/api/ride-signals`, `app/api/stratiq` | Admin-only inventory JSON and aggregate marketing CSV downloads |
| `lib/db.ts` | Database adapters, tables, identity helpers and page queries |
| `lib/types.ts`, `lib/seed.ts` | Shared types, fit function, INR display, initial stock options and catalogue |
| `lib/advisor.ts` | Local ranking, optional Gemini calls and summary caching |
| `tests/`, `logs/verification/` | Original suites and separate diagnostic checks |
| `PLAN.md`, `MEDIA.md`, `docs/`, `logs/` | Original plan, media provenance, review and dated evidence |

## Data model

- **users** holds unique email, salted hash and administrator flag. **sessions** maps token digests to users and expiry. **attempts** holds hashed throttling keys and counters.
- **products** holds product facts. **variants** gives each product and size pair a unique identifier and non-negative stock. **fits** maps height intervals to labels. **pins** is the service allowlist.
- **cart** joins user and variant with quantity 1–10. **saved** joins user and product. **orders** belongs to a user. **items** references an order and product, retaining purchase-time name, size, price and quantity.
- **reviews** allows one rating and review per buyer and product. **summaries** associates a product with a JSON summary and review count.
- **interest** records one user per category per India-local day with positive cart activity. **sales** links user, order, category and revenue. Assign assembly revenue to the first bike line once.

See [architecture review](docs/architecture-review.md) for relationships, transaction flow and known limitations.

## Rules for implementation

1. Keep at least 20 bicycles and 15 gear products in starter data. Road, Mountain, Hybrid and Kids require positive gears. The current code uses positive gears to identify bicycles. Gear products use zero. Maintain that invariant until a separate migration is agreed.
2. Map heights with lower bound inclusive and upper bound exclusive. At 170 cm suggest M. Present these as illustrative ranges. Never silently substitute a different frame when the suggested size is missing or sold out. Clear any prior selection, explain why, and wait for an explicit choice before enabling Add to cart. Recheck both direct links and typed heights.
3. Keep location optional. Request geolocation only after a user action. Retain manual entry. Do not require a pincode in Bike Finder. Show serviceability on the product page and recheck it on the server during checkout. Any bicycle in a mixed cart requires a listed pincode. Gear alone requires a valid six-digit pincode.
4. Store a cart by authenticated user and variant. Adding to cart does not reserve stock. Keep comparison local to the browser, at most three cycles. Save wishlist items in the database.
5. Validate requests at the server. Normalize email, hash passwords with salted scrypt, compare safely and keep only session token digests in PostgreSQL. Use HTTP-only, SameSite Lax cookies, secure over HTTPS, with a 14-day lifetime. Invalidate sessions on logout. Preserve auth and finder throttling.
6. Resolve identity from the session. Check ownership and admin role in server code, including export routes. Keep bootstrap details private. Never promote an existing shopper by matching a bootstrap email.
7. Lock the user and purchase rows, recalculate prices and stock from the database, validate the expected total and charge ₹399 once only when a bicycle is present and service selected. Payment is simulated. Write order, lines and sales, decrement each purchased variant and clear the cart atomically. Roll back on error. Protect sales from stale inventory edits. Send only changed sizes in `stockChanges`. Check the original `stockVersion` atomically and increment `stock_version` on every sale or adjustment. A mismatch must return 409 and roll back the entire save.
8. Filter recommendations by category, fit, price and stock. Rank by local text similarity. Optional Gemini may explain up to two eligible distinct IDs. Validate output. Fall back to local matches on missing configuration, timeout, malformed responses or invalid IDs. Explain an empty result. Never invent stock.
9. Require an actual purchase for reviews, one per product and user, ratings 1–5. From three reviews onward request a summary using up to 40 recent reviews. Display only current summaries with AI attribution. Preserve original reviews when generation fails. Avoid sending private account or order fields to AI.

## Engineering and design

Read the relevant bundled Next.js guide before editing code as directed by AGENTS.md. Prefer narrow, typed changes. Reuse existing components, shared types, Zod validation and bound SQL parameters. Keep secrets and database access on the server. Do not log request bodies, cookies or credentials. Preserve the visual language, keyboard support, readable labels, mobile layouts and clear loading, empty, error and sold-out states. Keep media pausable and avoid rendering off-screen work. Preserve media credits.

## Verification and release

- Use the repository only. Avoid unrelated projects and accounts. Browser work is Safari only, in separate windows. No Chromium installation or default browser suite. See [current evidence](logs/phase3/README.md) for isolated API commands.
- Test the business rule and its failure path. Cover 170 cm and adjacent boundaries, missing sizes, helmet persistence, mixed delivery, last-unit contention, stale admin saves, ownership, role checks, invalid totals and offline AI. Recheck changes in Safari. Local PGlite results cannot certify hosted PostgreSQL concurrency.
- Keep production read-only until specific data and inventory changes are approved. Never use real money. Use a dedicated hosted database and private hosting settings. Keep local data, credentials and builds outside Git. Declare changes to access or provisioning separately.
- Only Santanu's designated personal GitHub identity may be used for publication. Verify it privately. Never commit, push or deploy without explicit instruction. Preserve PLAN.md unchanged.
- Record actual prompts and replies chronologically with source timestamps, redactions, test results and errors. Distinguish Codex development and review assistance from optional runtime Gemini. Identify missing sessions. Preserve historical records even when recommendations later change.

## Definition of done

A requirement is ready when its acceptance checks pass, its negative case is covered, the relevant live path has been demonstrated in Safari, and evidence identifies the environment. Before submission check the public repository, private-window URL, README results, original plan, context, logs and redactions. Document unresolved issues. Rehearse a six-minute live demo showing the fit rule, delivery rejection, stock change and admin-created cycle. The submission cutoff is 18 December 2026, 20:00 IST.
