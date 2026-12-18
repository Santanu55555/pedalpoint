# Phase 3 · Local release checks

18 December 2026 IST · [Original test report](original.txt) · [Regression report](regression.txt) · [Conversation](../current/04-phase3.json)

## Decisions

Santanu approved targeted corrections to DEF-01 and then DEF-02. Keep the existing screens and transaction model. No approval was given for live data changes, Git operations or deployment.

**Inventory.** The editor compares each input with its snapshot. New products carry initial variants. Existing products send only deliberate quantity changes with the corresponding stock version. A description-only edit carries no adjustments. An older client may still send unchanged quantities, but a difference triggers a conflict rather than an overwrite. A conditional SQL update checks product, size and version together. Purchases and adjustments both increment the version. A stale save reports HTTP 409 with the size and reload instructions, rolling back every part of that save. The administrator must reload and reapply edits after a conflict. Versions also catch quantities that changed and returned to their old value. Metadata fields retain their existing last-writer behaviour.

**Fit.** A frame supplied by Finder or a direct link takes precedence over a conflicting variant ID. A missing or sold-out recommendation leaves no choice selected. Typing a height clears an invalid previous selection. A customer can select an alternative deliberately, including before login. Other stock checks remain in force. Without any fit request, ordinary browsing keeps the previous default-size behaviour.

## Verification

- Fresh isolated production-mode Next.js build and project TypeScript check passed. Original six tests passed in 2.3 seconds. Eleven focused cases passed in 2.5 seconds. The final rerun used a clean copy of the application without browser instrumentation.
- The previous seven regression checks now use versioned setup for intentional adjustments. The inventory case checks an old full form, a current metadata-only save and a stale explicit adjustment after purchase. The frame case checks for no active selection and a disabled choice prompt. The [historical failures](../verification/targeted.txt) remain intact.
- Four further cases cover rollback across sizes and metadata, a fresh retry, a change back to an earlier quantity, independent size updates, simultaneous admin sessions, bad payloads and direct links. One simultaneous writer succeeded and one received 409. Two customers competing for a final unit still yielded a single sale.
- A separate in-memory upgrade check ran the application ALTER statement against a pre-existing variants table with 0 and 7 units. Both quantities survived. After advancing one version to 1, a second application preserved versions 0 and 1.
- A local Safari window at the product link with frame M and variant 1 showed M sold out and no active choice. Safari declined JavaScript through Apple Events. No setting was changed. An isolated copy used a temporary in-page test script to drive the actual React controls. All six assertions passed in Safari. Arrival had no selection and a disabled action. Deliberate L enabled it. Typing 170 cleared L and disabled it. Deliberate S enabled it. Typing 105 cleared S for missing K1. Typing 175 selected available L. No checkout was performed in Safari. Admin concurrency was verified through local requests, not a full browser workflow.
- Next warned that the scratch home directory was under the repository lockfile root. The build used already installed dependencies. A combined rerun first attempted to write test output from the nested build directory, so the command was repeated from the repository root and both suites and type checking completed successfully.

## Reproduction

Run from the repository root with installed dependencies. The scratch build uses only source and project configuration. No production credentials are needed. The server uses loopback and the existing in-memory test settings. These commands do not start a browser.

```sh
set -e
mkdir -p .data/phase3/tmp .data/phase3/site
cp -R app lib .data/phase3/site/
cp tsconfig.json package.json next.config.mjs next-env.d.ts .data/phase3/site/
run_isolated_node() {
  env -i PATH="$PATH" HOME="$root/.data/phase3" TMPDIR="$root/.data/phase3/tmp" CI=1 NEXT_TELEMETRY_DISABLED=1 PP_TEST=yes PP_BASELINE="$baseline" DATABASE_URL='' GEMINI_API_KEY='' node "$@"
}
root="$PWD"
baseline=1
(cd .data/phase3/site && run_isolated_node ../../../node_modules/next/dist/bin/next build --webpack)
run_isolated_node node_modules/@playwright/test/cli.js test -c logs/phase3/isolated.config.ts --output=.data/phase3/original --reporter=list
baseline=0
run_isolated_node node_modules/@playwright/test/cli.js test -c logs/phase3/isolated.config.ts --output=.data/phase3/regression --reporter=list
run_isolated_node node_modules/typescript/bin/tsc --noEmit --incremental false
```

## Release boundary

The local code adds a non-null integer stock_version with default zero via the existing initialization transaction. Before authorized rollout, confirm the hosted role can alter variants, account for the table lock and avoid overlapping old writers. A pre-upgrade instance cannot advance the new version. Confirm the hosted migration, stock conflict, Safari checkout and private-window behaviour separately. The public build and production database were not updated in this phase.
