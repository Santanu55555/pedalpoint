# Evaluation 1 traceability matrix

18 December 2026 · [Phase 3 regression results](../logs/phase3/README.md) · [Masai brief](https://docs.google.com/document/d/1r7HKof33A_Z7qK0vnDlulQSTsMvf-wQqFrna9gisgUs/view?tab=t.0) read in Safari using its mobile HTML view. [Local evidence](../logs/verification/README.md) · [Application](https://pedalpoint.webyor.com)

**P0** covers the minimum, four required demonstrations, correctness blockers and submission requirements. **P1** covers optional features and follow-up validation. Pass means the named check passed in the indicated environment. Partial means only a subset was exercised. Source means inspected without runtime confirmation. Live means a read-only Safari observation in a regular window.

### Evidence key

- **A1–A6** are the six original cases in [store.spec.ts](../tests/store.spec.ts), in file order. **F1–F7** are the seven [focused cases](../logs/verification/phase2.spec.ts), in file order.
- **J** is the existing [browser journey](../tests/journey.spec.ts). **T** is [terrain coverage](../tests/terrain.spec.ts). Neither browser suite ran in this phase.
- **UI** = `app/Store.tsx`, **Page** = `app/[[...path]]/page.tsx`, **API** = `app/api/store/route.ts`, **DB** = `lib/db.ts`, **Seed** = `lib/seed.ts`, **Fit** = `lib/types.ts`, **AI** = `lib/advisor.ts`.

## Minimum and PedalPoint requirements

| ID / requirement | Acceptance criteria | Files | Tables | Coverage | Verification | Remaining gap | Priority |
|---|---|---|---|---|---|---|---|
| C1 Accounts | Signup, login, logout and resume with own account | UI, API, DB | users, sessions, attempts | A2,A4,F2 | Local pass | Live account flow | P0 |
| C2 Catalogue | Database products and size stock render | Page, DB, UI | products, variants | A1,A6,F7 | Local pass, live 35 products | Prove hosted persistence after edit | P0 |
| C3 Search or filter | Query name or description, select type and availability, clear results | UI Shop | products, variants | A1 checks initial list only | Live mixed-case search and category filters passed | Confirm zero results and stock filtering | P0 |
| C4 Detail | See price, photo, description, gears, size, stock and delivery | UI Detail, DB | products, variants, fits, pins | A1,F4,J | Live Apex R1 and local render | Mobile selection | P0 |
| C5 Personal cart | Variant and quantity persist after login | API, DB, UI Cart | users, cart, variants | A3,A4,F2 | Local pass, exact M | Live relogin and isolation | P0 |
| C6 Simulated payment | Reject empty, invalid or changed totals. Valid order clears cart | API, UI Cart | cart, orders, items, variants, sales | A3,A5,F2,F3,J | Local pass for checkout and rejection | Explicitly inspect empty cart and live receipt | P0 |
| C7 History | Show buyer's orders and restrict direct detail URLs | Page, DB, UI Orders | orders, items, users | A5 | Local owner and non-owner checks pass | Live history list | P0 |
| C8 Admin catalogue | Add a cycle, show it in shop, edit and see new name | UI Editor, API | products, variants | A6,F5 | Local create/edit and conflict checks pass | Plan live showcase | P0 |
| B1 Bicycle attributes | Road, Mountain, Hybrid and Kids have gears and sizes | Seed, Fit, API | products, variants | F7 | Local seed pass | Check all live additions | P0 |
| B2 Height table | 170 cm gives M. Exact boundaries switch size correctly | Fit, Seed, UI, AI | fits, variants | A1,F1,J | Local pass plus live 170 M and 175 L | Check deployed unavailable sizes after release | P0 |
| B3 Helmet stock | Retain M across login and decrease M alone | UI, API, DB | cart, products, variants, items | A4,F2 | Local pass | Live exact-size purchase requires approval | P0 |
| B4 Service area | Block unsupported cycles including mixed carts. Allow valid gear-only order | UI, API | pins, cart, products, variants | A4,A6,F2,J | Local pass on mixed and gear-only | Safari bicycle-only rejection | P0 |
| D1 Initial data | At least 20 cycles, 15 gear products and fit table | Seed, DB | products, variants, fits | A1,F1,F7 | Local 20 + 15, 116 variants | Live split unverified | P0 |
| D2 Stock after purchase | Decrement purchased size once and retain others | API, DB | orders, items, variants, sales | A5,F2,F3 | Local pass | Live before/after, see R2 | P0 |

**Four required demonstrations** — B2 at 170 cm, B4 at an unserved pincode, D2 before and after purchase, and C8 creating a cycle visible to shoppers. These have local evidence. The entire live demo remains pending.

## Reliability and optional features

| Requirement | Acceptance criteria | Files | Tables | Coverage | Verification | Remaining gap | Priority |
|---|---|---|---|---|---|---|---|
| R1 Unavailable frame | Explain unavailable fit and leave no alternative active without consent | UI Detail | fits, variants | F4,F6 | Local pass for Finder link, typed heights and deliberate alternatives in Safari | Recheck deployed UI | P0 |
| R2 Edit conflict | Stale metadata save cannot restore a sold unit | UI Editor, API | products, variants | F5 | Local pass, 0 remains 0 and outdated adjustments return 409 | Confirm hosted migration and conflicting edits | P0 |
| R3 Last unit | Two accounts produce one sale, stock zero | API, DB | users, cart, variants, items, sales | A5,F3 | Local pass, HTTP 200 and 409 for two buyers | Hosted-equivalent parallel connections | P0 |
| E1 Roles | Private pages redirect and admin actions are restricted | Page, API, DB | users, sessions, orders | A2,A5 | Local partial | Check anonymous checkout and orders directly | P1 |
| E2 Location | Explicit opt-in fills city and pin, manual entry still works | UI Cart | pins | None | Source | Safari permission, denial and service failure | P1 |
| E3 AI advisor | Up to two eligible cycles with reasons. No-match guidance and local fallback | UI Finder, AI, API | fits, products, variants, attempts | A1,F1 | Local fallback pass, model disabled | Live model, timeout and invalid-output paths | P1 |
| E4 Assembly | ₹399 once per eligible order | API, UI | orders, sales | A5 | Local ₹27,389 pass | Multi-bike and gear-only service rejection | P1 |
| E5 Compare | Up to three cycles side by side | UI Compare | products, variants | Safari private session | Live three-bike comparison passed | Fourth selection warning and reload | P1 |
| E6 Reviews | Buyers rate 1–5 once. Show average, count and refreshed labelled AI summary with 2–3 sentences and 3–4 tags from three reviews | API, DB, UI, AI | items, orders, reviews, summaries | A5 | Buyer gate passes | Summary content, update and attribution in live UI | P1 |
| E7 Reporting | Admin-only aggregate CSV and inventory JSON | app/api/stratiq/route.ts, app/api/ride-signals/route.ts | interest, sales, cart, items, orders, variants, products | A2,A5 | Local selected totals and access checks pass | Downstream import outside phase | P1 |
| E8 Media | Terrain playback and mobile navigation | app/Gallery.tsx, app/BikeStudio.tsx | products | T | Source | Safari desktop and mobile | P1 |

## Submission and demo

| Deliverable | Acceptance | Evidence and gap | Priority |
|---|---|---|---|
| Live site | Public private-window access without passcode | [Private Safari access verified](../logs/safari-production.md). Live purchase pending approval | P0 |
| Public source | Public GitHub repository built from an empty folder | Public access and original empty-folder provenance unverified. No publication authorized | P0 |
| Context and plan | Context rules and original pre-build plan | CLAUDE.md created after development. PLAN.md preserved. Its original timing is described in the file | P0 |
| Sessions | Genuine complete exports, secrets removed | Codex excerpts and turns indexed in logs. Original build unavailable. Written brief specifies Claude Code. Santanu reports acceptance of genuine ChatGPT and Codex exports. Obtain written confirmation of the exception and missing-session treatment | P0 |
| README | Live link, stack, database, extras, 8–10 pass/fail checks including misuse | See current README and verification logs. Do not present local checks as live passes | P0 |
| Timing | Submit by 18 Dec 2026, 20:00 IST. Later pushes excluded | Publication and submission pending approval | P0 |
| Demo | 19 Dec, 14:00–16:00 IST window, assigned slot, six minutes plus six minutes of questions | Prepare private live store, shopper/admin access, database, repo, hosting and Zoom. Rehearse once with a timer. Show a genuine failed attempt and correction, table changes and personal decisions. Join early | P0 |
