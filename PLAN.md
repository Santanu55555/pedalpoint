# PedalPoint build plan

Planning draft prepared with Codex on 13 December 2026, before implementation. Review against the evaluation rules before adopting it. The brief requires starting from an empty folder with Claude Code and exporting each session. Confirm whether outside planning assistance is allowed.

## Product goal

Help a rider answer three questions before paying. Which bicycle fits me? Can it reach my address? Is my size in stock?

## Build order

1. **13 Dec — Set up and deploy.** Record project rules in CLAUDE.md and finalize this plan before implementation prompts. Start a fresh repository. Use Next.js with TypeScript, Supabase Auth and PostgreSQL, and Vercel. Deploy a shell and check access in a private window. Keep secrets outside Git. Export each Claude Code session with /export, redact credentials and inspect logs before committing.
2. **14 Dec — Build the catalog and accounts.** Seed at least 20 bicycles across road, mountain, hybrid and kids, plus 15 gear products including helmets with separate inventory per size. Store type and gear count on bikes, frame or helmet size and stock on variants. Document the source or demo assumptions for height ranges. Build signup, login, protected routes, search, filters and product pages. Show the suggested size for 170 cm and test the boundaries between ranges.
3. **15 Dec — Complete a purchase.** Save each shopper’s cart by variant. Check delivery on product pages and again on the server at checkout. Block a mixed cart containing a bicycle outside the service area and explain how to proceed. Simulate payment. On success, check current prices and stock, create the order and line items, decrement stock and clear the cart in one database transaction. Prevent double submission. Show order history and enforce ownership.
4. **16 Dec — Complete admin and verify the minimum.** Restrict admin pages and server actions to admins. Add and edit products, variants, inventory and served pincodes. Show orders. Verify a newly added cycle appears live. Run the four required demonstrations before starting extras.
5. **17 Dec — Add the strongest extras.** Build an advisor that filters available bikes by size, budget and use, then uses AI to explain two eligible picks. Show fewer if necessary and provide a rule-based fallback if AI fails. Compare up to three cycles. Add the ₹399 assembly and first service option if time allows. Defer location autofill and review summaries until the full purchase flow is stable.
6. **18 Dec — Verify and submit.** Target a 5 PM freeze. Run the checks below on the public deployment, record actual Pass or Fail results in README.md, and add the live link, stack, database and extras. Inspect Git history and logs for secrets. Verify both public links in incognito. Submit before 8 PM. Rehearse the six-minute demo and prepare for six minutes of questions.

## Planned live checks

1. Signup and login work. Logged-out visitors must sign in for cart, checkout and history.
2. Search and filters return seeded products with correct details.
3. A 170 cm rider gets the expected frame size from the table.
4. The selected helmet size persists in the cart after signing in again.
5. Unsupported pincodes block bicycle checkout, including mixed carts.
6. Empty carts and unavailable quantities are rejected.
7. A successful order appears in history and reduces only the selected variant’s stock once.
8. A shopper cannot view another shopper’s order or access admin actions.
9. Admin product edits and pincode changes affect the live shop.
10. Advisor picks match real inventory and budget, including a no-match case.

## Demo on 19 December

Open the public store in incognito. Prepare shopper and admin sessions, database, repository, hosting dashboard and Zoom sharing. Show fit and recommendations, a delivery rejection, a successful order and the stock change, then publish a cycle as admin. Show the plan and real prompt history, including a failed attempt and correction. Practise explaining each table and what the server checks.

## Implementation notes
Local Codex portfolio build. Playwright only. Use stock photos, cycling videos and a scroll-driven 3D gallery. Confirm evaluation tooling eligibility and GitHub identity before publication.
