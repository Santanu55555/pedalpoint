# Regression audit · 18 December 2026 IST

**Current checks passed 19/19. The literal original replay passed 11/13.** These counts overlap. The unchanged replay demonstrates a breaking change for two old test setup requests. No application code or existing assertions changed during this audit.

## Before and after

Fresh isolated Next.js builds used the current project source. For the pre-fix copy, the four changed files (Store.tsx, store route, db.ts and types.ts) came from the saved Phase 3 pre-edit snapshots. This is a local source comparison, not a production or Git revision comparison. Each suite ran against its own in-memory PGlite server with model calls disabled. The historical and current test sources were kept separate.

| Test source | Before | After |
|---|---|---|
| Original six API tests | [6 pass](before-store.txt) | [6 pass](after-store.txt) |
| [Original seven checks, byte-preserved](original-phase2.ts.txt) | [5 pass, 2 failures](before-phase2.txt) | [5 pass, 2 setup conflicts](after-phase2.txt) |
| [Two new purchase tests](purchase.spec.ts), identical source on each build | [Both fail](before-purchase.txt) | [Both pass](after-purchase.txt) |
| Production-mode build | [Pass](before-build.txt) | [Pass](after-build.txt) |
| Current TypeScript project | — | [Pass, exit 0](typecheck.txt) |

### Why the original failures differ

Before the fixes, the stale form restored one sold unit and the typed-height handler kept XS. After the fixes the typed-height check passes. The old Finder and stale-edit cases both stop in setup when they request unversioned absolute stock writes. The API returns 409 instead of their expected 200. The legacy checks never reach their later assertions. The original [baseline](../verification/baseline.txt) and [failure report](../verification/targeted.txt) are unchanged. [SHA-256 values](checksums.txt) record these and the replay sources.

The existing Phase 3 [updated tests](../verification/phase2.spec.ts) already use versioned fixture setup, expect the disabled “Choose a size” prompt, require a null selection and verify 409 on stale writes. Those are separate from the literal replay. [Eleven existing focused checks](current-focused.txt) passed. The final [13 focused checks](combined.txt) include those eleven plus the new pair. Together with six original API checks, that is 19 distinct current cases.

### Identical purchase tests on both builds

- **DEF-01** — log out and back in, verify the buyer's M in their cart and its absence from the admin cart, pay for one of four, verify the cart clears, then submit an old full product form. Before, the API returned 200 and restored four units despite one sale. After, 409 prevents that change, stock remains three, all other sizes and sales match, and a metadata-only edit succeeds.
- **DEF-02** — a second buyer purchases all four M units of another bike. A Finder link requests M while carrying a conflicting in-stock XS variant. Before, XS stayed selected and the purchase button remained enabled. After, M shows sold out, no size is pressed and the action is disabled. An explicit XS link enables purchase without changing inventory. This is a server-rendered markup check. Prior [Safari interaction results](../phase3/README.md) are separate.

| Area | Passing evidence |
|---|---|
| Cart persistence and separation | Both purchase cases plus original and focused helmet tests |
| Stock and admin edits | Partial sale, stale snapshot, version checks, multi-size rollback, fresh retry, admin creation/edit and pin changes |
| Concurrent purchases | Same-user double submission and two accounts competing for one unit |
| Recommendations | Height boundaries, local fallback, typed sold-out M, direct and conflicting links |
| Helmet | Aero Shell M survives login, only M decremented |
| Checkout | Empty and invalid orders, wrong total, mixed delivery rejection, successful purchase, private receipt and cart clearing |

## Reproduce current checks

Use the [isolated build and two suite commands](../phase3/README.md) from the repository root. The second suite now includes the new pair. The type check was run with `node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false`. Fresh builds used `next build --webpack` in isolated source copies without production environment files. Next warned about ignoring the parent lockfile for output tracing under the scratch home. Installed project dependencies were used. No hosting or deployment verification is implied.

An initial [discovery attempt](discovery-error.txt) matched three copies of each focused test, including scratch suites. This polluted shared fixture state and produced rate-limit responses. The config now scans only tests/ or logs/ as appropriate. A fresh run selected exactly 6 and 13 cases respectively. No retries, assertion changes or skipped cases were needed. No browser, hosted database or live account was used.
