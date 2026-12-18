# Phase 2 validation record

18 December 2026 · IST · Codex with Santanu Mohapatra

**Scope.** Only local tests changed state. No real customer or production order, product, pincode or inventory modification. No application implementation changes. No build, Git publication or deployment. Production observations are read-only Safari page reads.

## Evidence and debugging timeline

Times below come from local output file modification times. The Safari observations are recorded in execution order without invented timestamps.

| Time | Event | Finding or correction |
|---|---|---|
| 16:54:34 | [Original suite](baseline.txt) | Six of six passed in 2.4s. No failures in existing API tests. |
| After baseline | Public Safari checks | Google Docs initially returned editor controls. Name-based Safari references became stale or read a different tab with the same title. Discarded mismatched results. Matched windows by URL to verify the shop and product separately. A fresh isolated mobile HTML view returned the complete evaluation brief. |
| 16:57:13 | First focused launch | Server startup failed because the nested config resolved Next under logs/verification. Set the isolated server working directory to the repository root. |
| 16:57:23 | Five checks | Three passed. A helmet assertion inspected only the document head because it split at the first script. Strip script elements and HTML comments instead. A separate stale-stock failure showed 1 where 0 was expected. |
| 16:57:41 | Six checks | Four passed including the corrected helmet assertion. The stock failure repeated. The new typed-height handler check retained XS. |
| Before final run | TypeScript | The seed tuples inferred a string or number union. Converted test ranges explicitly to numeric bounds and string labels. Type checking passed with no emitted files. |
| 16:58:44 | [Final focused suite](targeted.txt) | Five of seven passed in 2.9s including starter dataset verification. The two regression checks remain red. |

## Reproduce locally

Use a trusted existing build matching the source. This review used the 14 December build already present and Node 20.20.2 on the host. No application source file had a newer modification time than the build marker. That check does not prove build identity. The project recommends Node 22 for new installations. Both configurations use one worker, a fresh local server on loopback port 3319 and test-only in-memory PGlite with hosted database and Gemini disabled. A throwaway admin credential is generated for the run. Use a fresh server per suite.

```sh
mkdir -p .data/phase2/tmp
env -i PATH="$PATH" HOME="$PWD/.data/phase2" TMPDIR="$PWD/.data/phase2/tmp" CI=1 NEXT_TELEMETRY_DISABLED=1 PP_TEST=yes DATABASE_URL='' GEMINI_API_KEY='' node node_modules/@playwright/test/cli.js test tests/store.spec.ts --output=.data/phase2/baseline --reporter=list
env -i PATH="$PATH" HOME="$PWD/.data/phase2" TMPDIR="$PWD/.data/phase2/tmp" CI=1 NEXT_TELEMETRY_DISABLED=1 PP_TEST=yes DATABASE_URL='' GEMINI_API_KEY='' node node_modules/@playwright/test/cli.js test -c logs/verification/phase2.config.ts --output=.data/phase2/focused --reporter=list
node node_modules/typescript/bin/tsc --noEmit --incremental false
```

Run only the specified request-based suites. No Playwright browser launched. The focused suite intentionally exits with failure until the defects are fixed. The reports omit absolute local path prefixes. Scratch evidence under .data is private and excluded from publication.

## Focused findings

1. **Fit and fallback pass** — 17 height cases covered 89 through 206 cm, including both sides of every interval transition and 170 cm. Out-of-range calls returned 400. Eligible inputs gave two local explanations for the expected size. A tiny budget returned no matches. No Gemini call was made.
2. **Helmet and delivery pass** — the rendered cart retained Aero Shell M after logout and login. The unsupported mixed order failed with a pincode error. Removing the bicycle allowed the ₹2,490 gear order. Only M decreased.
3. **Two accounts pass locally** — two concurrent submissions for the last M gave one HTTP 200 and one 409. The inventory report showed zero left and one sold. PGlite does not establish Neon isolation under independent hosted connections.
4. **Finder link pass** — the server-rendered detail for a sold-out requested M did not mark a different size selected and showed a disabled out-of-stock action.
5. **High severity, inventory overwrite** — set M to one, purchase it, verify zero, then save a description edit with the original stock snapshot. The report returned one. The editor in app/Store.tsx sends the complete variant list and the product action in app/api/store/route.ts overwrites existing quantities. Separate metadata saves from deliberate stock changes and reject stale versions inside a transaction. Re-run F5 and verify an intentional restock.
6. **High severity, wrong-frame risk** — the actual inline height-change handler was isolated from app/Store.tsx and exercised with a mock state setter. With XS selected and M sold out, typing 170 kept XS. The page shows a sold-out warning but the active choice can remain orderable. Clear the selection, disable the purchase action, and require an explicit alternative. Repeat with missing sizes, changed input and Safari. This test depends on the current inline handler structure and does not simulate a complete browser.
7. **Starter data pass** — 20 cycles with positive gears across all four types, 15 gear products and 116 initial variants.

## Production observations and approval boundary

[All products](https://pedalpoint.webyor.com/shop?type=All) showed 35 products, category controls and price information. [Apex R1](https://pedalpoint.webyor.com/product/1) showed Road, 18 speeds, ₹26,990, XS through XL, XS stock 2, sign-in guidance, a delivery input and a simulated-payment notice. These were regular Safari windows. Private-window access, live login, admin access, checkout, actual M stock, external AI and location were not tested.

**Proposed only, pending Santanu's approval.** Use one new shopper named PedalPoint QA with address 123 Test Lane, Bengaluru and a unique example.test email such as pedalpoint.qa.20261218@example.test. Generate the password privately at execution. Verify 170 cm and M availability first. Put one Apex R1 M in the cart. Check an unserved pincode only if the current list excludes it. Use 560001 only after confirming it remains served. Submit one simulated order without service at ₹26,990 only if unchanged. Stop on a mismatch. Expected impact is one test account, session, cart interest, order, item and sales record, cart cleared and M reduced by one. Other sizes unchanged. No admin product creation. No cleanup or inventory adjustment without separate approval.
