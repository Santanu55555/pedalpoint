# PedalPoint architecture review

> **Current status** — Both risks described in the historical review below were fixed in Phase 3 and [verified locally](../logs/phase3/README.md), then deployed to Vercel and Neon (`https://pedalpoint.webyor.com`, functions in `bom1::sin1`). Export endpoints return `401` when signed out and `403` for non-admin shoppers, CSP/`Permissions-Policy`/`Referrer-Policy` headers and per-route `generateMetadata()` canonicals are active, and `tests/qa-unit.test.mjs` exercises the real API/SQL handlers against in-memory PGlite. Live authenticated purchase/admin/AI flows and physical iPhone verification remain pending.

18 December 2026 · Post-development assessment by Codex for Santanu Mohapatra

**Recommendation** — retain the Next.js application and PostgreSQL transaction boundary. Resolve the stock overwrite and unavailable-frame selection before broadening the feature set. See the [verification record](../logs/verification/README.md) and [traceability matrix](requirements.md).

The eight diagrams come from the [original Phase 1 conversation](../logs/current/02-architecture.json). The surrounding analysis incorporates Phase 2 evidence. Trade-offs below are present-day assessments. The original implementation rationale is unavailable for some choices.

## 1. Application boundaries

The browser receives server-rendered data from the dynamic catch-all page. The page reads PostgreSQL directly. Mutations use the store API. The two administrator endpoints export files for manual import. There is no direct database link from Stratiq. Neon and Vercel reflect the reported deployment, with no provider console inspection in this review.

```mermaid
flowchart TB
    Customer[Customer]
    Admin[Administrator]

    subgraph Browser["Browser"]
        UI[React Storefront]
        Dashboard[Admin Dashboard]
        Local[Local Storage]
        Visual[Three.js Bike Studio]
        Media[Gallery and Terrain Videos]
    end

    subgraph Hosting["Next.js Application — Vercel"]
        Router[App Router]
        SSR[Dynamic Server Rendering]
        StoreAPI[POST /api/store]
        Reports[GET /api/stratiq]
        Signals[GET /api/ride-signals]

        Auth[Authentication and Sessions]
        Catalog[Catalog and Product Data]
        Commerce[Cart and Checkout]
        Inventory[Inventory Management]
        Delivery[Pincode Validation]
        Advisor[Recommendation Engine]
        Reviews[Reviews and Summaries]
        Analytics[Business Analytics]

        DBLayer[Database Access Layer]
    end

    subgraph Storage["Database"]
        Neon[(Hosted PostgreSQL / Neon)]
        PGlite[(Local PGlite)]
    end

    subgraph External["External Services"]
        Gemini[Google Gemini]
        Geo[BigDataCloud]
        Stratiq[Stratiq]
    end

    Customer --> UI
    Admin --> Dashboard

    UI --> Router
    Dashboard --> Router
    Router --> SSR
    SSR --> Catalog
    SSR --> Auth

    UI --> StoreAPI
    Dashboard --> StoreAPI

    UI --> Local
    UI --> Visual
    UI --> Media
    UI --> Geo

    StoreAPI --> Auth
    StoreAPI --> Commerce
    StoreAPI --> Inventory
    StoreAPI --> Delivery
    StoreAPI --> Advisor
    StoreAPI --> Reviews

    Dashboard --> Reports
    Dashboard --> Signals
    Reports --> Analytics
    Signals --> Analytics

    Advisor -. Optional .-> Gemini
    Reviews -. Optional .-> Gemini

    Auth --> DBLayer
    Catalog --> DBLayer
    Commerce --> DBLayer
    Inventory --> DBLayer
    Delivery --> DBLayer
    Advisor --> DBLayer
    Reviews --> DBLayer
    Analytics --> DBLayer

    DBLayer -->|Production configuration| Neon
    DBLayer -->|Local development| PGlite

    Reports -. CSV export .-> Stratiq
    Signals -. JSON export .-> Stratiq
```

## 2. Database relationships

This is a logical relationship diagram. The SQL definition in `lib/db.ts` is authoritative for nullability and checks. `fits` and `pins` are lookup tables, while `attempts` uses opaque keys. Order pins and item sizes are recorded as text so later coverage changes do not rewrite history. `items` references a product and keeps its name, unit price and size. Reporting matches sales by product and size, so size labels should stay stable.

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : authenticates
    USERS ||--o{ CART : maintains
    USERS ||--o{ SAVED : saves
    USERS ||--o{ ORDERS : places
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ INTEREST : generates
    USERS ||--o{ SALES : generates

    PRODUCTS ||--o{ VARIANTS : contains
    PRODUCTS ||--o{ SAVED : appears_in
    PRODUCTS ||--o{ ITEMS : purchased_as
    PRODUCTS ||--o{ REVIEWS : receives
    PRODUCTS ||--o| SUMMARIES : summarized_by

    VARIANTS ||--o{ CART : selected_in

    ORDERS ||--o{ ITEMS : contains
    ORDERS ||--o{ SALES : records

    USERS {
        int id PK
        text name
        text email UK
        text hash
        boolean admin
    }

    SESSIONS {
        text token PK
        int userid FK
        timestamp expires
    }

    PRODUCTS {
        int id PK
        text name
        text category
        int price
        int gears
        int photo
        text description
    }

    VARIANTS {
        int id PK
        int product FK
        text size
        int stock
    }

    CART {
        int userid PK,FK
        int variant PK,FK
        int qty
    }

    SAVED {
        int userid PK,FK
        int product PK,FK
    }

    ORDERS {
        int id PK
        int userid FK
        text address
        text pin
        int total
        boolean service
        timestamp created
    }

    ITEMS {
        int orderid FK
        int product FK
        text name
        int price
        text size
        int qty
    }

    REVIEWS {
        int userid PK,FK
        int product PK,FK
        int rating
        text body
        timestamp created
    }

    SUMMARIES {
        int product PK,FK
        int n
        jsonb summary
    }

    FITS {
        int low
        int high
        text size PK
    }

    PINS {
        text pin PK
    }

    INTEREST {
        date day PK
        text source PK
        int userid PK,FK
    }

    SALES {
        int orderid FK
        text source
        int userid FK
        int revenue
        timestamp created
    }

    ATTEMPTS {
        text key PK
        int hits
        timestamp expires
    }
```

## 3. Shopper journey

The shopper can explore without sharing a location. Comparison lives in browser storage. A wishlist or cart needs an account. Delivery is optional to check while browsing and enforced at checkout. A shopper may proceed directly from size selection to adding the product.

```mermaid
flowchart TD
    A[Visit PedalPoint] --> B[Explore homepage]
    B --> C[Browse catalogue]
    B --> D[Bike Finder]
    B --> E[3D Studio and terrain videos]

    D --> F[Enter height, budget and riding style]
    F --> G[Eligible bicycle recommendations]

    G --> H[Product details]
    C --> H
    E --> C

    H --> I[Check frame or helmet size]
    I --> J[Check delivery availability]
    J --> K[Compare or save products]
    K --> L[Add selected variant to cart]

    L --> M{Signed in?}
    M -->|No| N[Signup or login]
    N --> H
    M -->|Yes| O[Persistent cart]

    O --> P[Review quantities]
    P --> Q[Checkout]
    Q --> R[Enter address and pincode]

    R --> S{Delivery supported?}
    S -->|No| T[Change address or remove bicycle]
    T --> P

    S -->|Yes| U[Optional assembly service]
    U --> V[Simulate payment]
    V --> W{Server validation}

    W -->|Failed| X[Show error and retain cart]
    X --> P

    W -->|Successful| Y[Create order and update stock]
    Y --> Z[Order confirmation]
    Z --> AA[Order history]
    AA --> AB[Verified buyer review]
```

## 4. Administrator journey

Admin permission is checked by both the page and mutation handlers. Existing products keep their category. The editor uses catalogue images and preset sizes. The low-stock list highlights one or zero units. Reporting includes demand by size and daily category conversion.

```mermaid
flowchart TD
    A[Administrator login] --> B[Server validates account]
    B --> C{Admin role?}

    C -->|No| D[Access denied]
    C -->|Yes| E[Admin dashboard]

    E --> F[Products]
    E --> G[Orders]
    E --> H[Delivery]
    E --> I[Stratiq reporting]

    F --> J[Add product]
    F --> K[Edit product]
    F --> L[Manage stock by size]
    F --> M[Inspect low stock]

    J --> N[Validate and save]
    K --> N
    L --> N
    N --> O[Updated storefront]

    G --> P[Review customer purchases]

    H --> Q[Add or remove pincodes]
    Q --> R[Updated delivery coverage]

    I --> S[Inventory JSON]
    I --> T[Marketing CSV]

    S --> U[Restock planning]
    T --> V[Marketing analysis]
```

## 5. Authentication and sessions

Signup and login create a random session. Only a digest is persisted. The server checks expiry and resolves the current user on protected requests. Order queries are scoped to the account except for the authorized admin view. Logout removes the matching database row and clears the cookie.

```mermaid
sequenceDiagram
    actor Customer
    participant Browser
    participant API as Store API
    participant DB as PostgreSQL

    Customer->>Browser: Enter registration details
    Browser->>API: Signup request

    API->>API: Validate input
    API->>API: Normalize email
    API->>API: Apply request limit
    API->>API: Hash password using scrypt

    API->>DB: Create user
    DB-->>API: User ID

    API->>API: Generate random session token
    API->>DB: Store hashed token and expiry
    API-->>Browser: Set HTTP-only session cookie

    Customer->>Browser: Open protected page
    Browser->>API: Request with session cookie
    API->>API: Hash received token
    API->>DB: Find valid session and user
    DB-->>API: Account and role
    API-->>Browser: Authorized content

    Customer->>Browser: Logout
    Browser->>API: Logout request
    API->>DB: Delete session
    API-->>Browser: Clear cookie
```

## 6. Checkout and rollback

The expected total is a comparison value. Trusted prices come from locked rows. Sales are inserted within the same transaction, so insufficient stock rolls them back too. Assembly applies once. The server never charges a real card.

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Checkout UI
    participant API as Store API
    participant DB as PostgreSQL

    Customer->>UI: Simulate payment
    UI->>API: Address, pincode, service and expected total

    API->>API: Validate request and session
    API->>DB: Begin transaction
    API->>DB: Lock customer record
    API->>DB: Read and lock cart, products and variants
    DB-->>API: Current prices, quantities and stock

    API->>API: Check non-empty cart
    API->>DB: Check bicycle delivery eligibility
    API->>API: Recalculate total

    alt Invalid delivery or changed total
        API->>DB: Roll back
        API-->>UI: Return validation error
    else Initial validation succeeds
        API->>DB: Create order

        loop Each cart item
            API->>DB: Record category revenue
            API->>API: Validate available inventory
            API->>DB: Decrease selected variant stock
            API->>DB: Save order item
        end

        alt Any operation fails
            API->>DB: Roll back all changes
            API-->>UI: Return error
        else All operations succeed
            API->>DB: Clear customer cart
            API->>DB: Commit transaction
            API-->>UI: Return order ID
            UI-->>Customer: Display confirmation
        end
    end
```

## 7. Last-unit contention

This is the intended hosted sequence. Two local accounts submitting concurrently produced one success and one stock conflict. Embedded PGlite can serialize operations differently from separate hosted database connections. A stale administrator save can still restore stock after this sequence.

```mermaid
flowchart LR
    A[Customer A] --> C[Checkout]
    B[Customer B] --> D[Checkout]

    C --> E[Lock inventory row]
    D --> F[Wait for inventory lock]

    E --> G[Stock changes from 1 to 0]
    G --> H[Commit purchase]

    H --> F
    F --> I[Read current stock]
    I --> J[Reject unavailable purchase]
```

## 8. Bike Finder

The fit function uses half-open intervals. A 170 cm rider maps to M. Ranking uses word weights and cosine similarity. The optional model can select up to two eligible bikes. ID, count and structure checks cannot guarantee that every generated explanation is accurate. Review summaries use a separate call after three buyer reviews. They are cached by count and hidden when stale.

```mermaid
flowchart TD
    A[Height, budget and riding style] --> B[Validate inputs]
    B --> C[Determine frame size]
    C --> D[Load current catalogue]

    D --> E[Filter by budget]
    E --> F[Filter by size and stock]
    F --> G[Match riding category]
    G --> H[Rank product descriptions]

    H --> I{Eligible products?}
    I -->|No| J[Explain no matches]
    I -->|Yes| K{Gemini available?}

    K -->|Yes| L[Request recommendations]
    L --> M{Valid response and eligible IDs?}

    M -->|Yes| N[Display AI recommendations]
    M -->|No| O[Use local ranking]
    K -->|No| O

    O --> P[Display catalogue-based explanations]
```

## Trade-offs and changes from the original plan

| Decision | Benefit | Cost and alternative |
|---|---|---|
| Next.js modular monolith | One release and shared types keep purchases easy to trace | The catch-all page, large Store component and action switch couple many views. Extract components by workflow as needs grow. Separate services would add coordination overhead. |
| Hosted PostgreSQL with local PGlite | Relational constraints and one transaction cover orders and inventory | PGlite differs under concurrent load. Use a disposable hosted-equivalent environment for parallel transaction tests. |
| Custom scrypt and session tables in place of planned Supabase Auth | Direct control of login, revocation and admin identity | Future recovery, verification and session management require maintenance. A managed identity service is an alternative. |
| Standard SQL driver in place of provider-specific APIs | Compatible with the reported Neon deployment | The application owns schema setup. Replace initialization-only DDL with versioned migrations before complex schema changes. |
| Browser filtering and full catalogue loads | Responsive filtering across 35 starter products | Payloads grow on every page. Move filtering, pagination and selected detail queries server-side if the catalogue expands. |
| Separate variants and purchase snapshots | Independent stock and stable receipts | Admin writes need conflict detection. Preserve variant identity when reporting historical sales. |
| Local rules plus optional Gemini | Stock, fit and budget stay enforceable during outages | Local reasons are catalogue text. AI summaries require a reachable provider and sufficient reviews. Keep fallback labels clear. |
| Optional enhancements implemented | Comparison, service, geolocation, summaries, 3D and report exports extend the brief | External AI, location and reporting workflows need separate live validation. |

The [original plan](../PLAN.md) anticipated Supabase, Claude Code exports and a staged build. The available record shows Codex usage and a later hosting discussion. The context guide and this review were created after development. No missing development dialogue has been reconstructed.

## Acceptance risks

- **Inventory** — the editor submits every size, including untouched values. The upsert replaces stock with the submitted value. A sale of the last M followed by a stale description edit restored M from zero to one. Keep metadata changes separate, and compare an inventory version before accepting deliberate adjustments.
- **Fit** — the typed-height handler only sets a variant when its stock is positive. An unavailable M leaves a default XS active. Represent no selection explicitly, disable Add to cart and require a fresh choice. Recheck when arriving from Finder and when editing the height.
- **Submission** — demonstrate against the public build and distinguish changes tested only locally. An archive of actual review sessions cannot recover missing original development sessions.
