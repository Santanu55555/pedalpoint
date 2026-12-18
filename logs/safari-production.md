# Safari production verification · 18 December 2026 IST

[Live storefront](https://pedalpoint.webyor.com/) · Public browsing only. The local Phase 3 fixes were not deployed. These are observations from the public site, independent of the local tests.

| Check | Observation |
|---|---|
| Public access | Safari Private Browsing loaded the HTTPS homepage without a passcode or login. The account link offered login and the cart indicated zero. |
| Navigation | Shop bikes opened 20 bicycles. Global search exposed 35 products. Mountain and Hybrid showed five each. Summit One opened at ₹30,990 with 12 speeds, size and delivery controls. |
| Search | Typing rIdGe returned one result, Ridge 29. A combined stock and empty-result check was interrupted and remains unconfirmed. |
| Comparison | In the private window Metro Shift, District and Glide City were selected. The comparison showed ₹15,490, ₹17,490 and ₹13,990, gears and sizes XS through XL. A fourth-choice warning was not confirmed. |
| Bike Finder | The live form displayed Road rides and ₹30,000 with M at 170 cm. Entering 175 moved both the slider and recommendation to L. No location was required. Find my bikes was not submitted because the server writes to the attempts table. Live recommendation results and provider availability remain unverified. |
| Layout | Desktop showed a four-column shop and two-column Finder. Safari Responsive Design Mode at 390 × 844 showed a single-column Finder, visible controls and action, and a collapsible menu. This is viewport simulation, not a physical device test. |
| Mobile discovery | Menu → Gear returned 15 items. Helmets narrowed the list to six. Aero Shell displayed ₹2,490. Changing S to M changed displayed availability from two to three. Cart remained zero. |

Safari automation stalled during filtering and comparison. The first turn was interrupted. After reconnecting, the comparison selection and results were confirmed from the visible interface. The window resize attempt failed, so the built-in responsive preview was used. Closing the temporary private window timed out and closure could not be confirmed. No account, cart mutation, order, admin product, Git operation or deployment was performed. Production purchases await Decision B. Production admin creation is reserved for the demo.

[Initial request](current/06-safari.json) · [Continuation](current/07-safari-resume.json)
