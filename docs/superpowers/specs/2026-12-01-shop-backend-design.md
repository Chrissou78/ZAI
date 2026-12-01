# Shop backend: zai main site + Experience Club in one monorepo — design

Date: 2026-12-01. Follows the zai-main phase 1 mock-up
(`D:\OnChainLabs\zai-main`, spec `docs/superpowers/specs/2026-12-01-zai-main-site-design.md` there,
follow-ups `docs/superpowers/followups/2026-12-01-phase1.md`).

## Goal

One backend for zai: the main brand site and the Experience Club share the API, the Postgres
database, the members, the admin and Stripe. The main site gets a full shop backend (products,
orderable variants, stock) managed in the common admin. The club's own member shop (deals: end of
series, special promos) stays separate.

## Decisions (owner, 2026-12-01)

- Monorepo: the main site moves into this repo as `apps/main`, using the shared `api/` and Postgres.
- One admin tool for both sites; products stay separate — main-site catalogue (`shop_*` tables) vs
  the club's `deals`.
- Stripe is common to both (phase 3 checkout reuses `api/_lib/stripe.js` and the connected account).
- Main site: cart plus drag-and-drop of product cards onto the bag.
- Live Experience Club (own server, experience.zai.ch, live DB) is untouched; Dokploy runs a copy.

## Repo and hosting

- `zai-main` is imported into this repo with its history (`git subtree add --prefix apps/main`),
  then the `Chrissou78/zai-main` / `OC-Labs/zai-main` repos are archived (read-only).
  `apps/main` keeps its own `package.json` (Next.js 16, React 19) as a pnpm workspace package
  `zai-main`; it does not import code from `api/` — it talks to the API over HTTP.
- The root build (`pnpm build` → club frontend) and `server.js` are unchanged, so the live club's
  deploy is unaffected apart from additive tables (below).
- Dokploy project "zai":
  - **zai-db** — Postgres 16 service.
  - **zai-club** — the Experience Club copy from this repo (`node server.js`, Nixpacks/Railpack as
    the repo's config says), `DATABASE_URL` → zai-db, temporary domain. Live-side effects off:
    Stripe test keys only, no mail settings, no `MINT_WEBHOOK_SECRET`, no SAS credentials,
    WalletTwo company id as live (sign-in works against WalletTwo). Starts with an empty database
    (schema from `initDB()`); importing the live club data is a later, separate step.
  - **zai-main** — `apps/main` (build path `apps/main`), `ZAI_API_URL` → zai-club's internal URL
    (Docker service name) for server-side calls, temporary domain.
  - The existing standalone zai-main app is repointed to this repo and path (same Dokploy app, so
    the temporary domain is kept).

## Data model (owned by `api/`, created in `initDB()`)

All additive (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).

`shop_products`
| column | type | notes |
|---|---|---|
| id | TEXT PK | uuid |
| slug | TEXT UNIQUE NOT NULL | URL id, e.g. `titan` |
| grp | TEXT NOT NULL | `ski` / `apparel` / `acc` |
| family | TEXT NOT NULL | e.g. `stone`, `outer`, `tools` |
| status | TEXT NOT NULL DEFAULT 'draft' | `draft` / `live` / `soon` / `archived` |
| position | INT NOT NULL DEFAULT 0 | order within its group |
| name, tagline, surface, core, lead | TEXT | design copy |
| body | JSONB DEFAULT '[]' | paragraphs |
| specs | JSONB DEFAULT '[]' | `[{k,v}]` |
| strip | JSONB | spec keys shown in the hero strip |
| extra | JSONB DEFAULT '[]' | ski extras `[{k,v}]` |
| tech_table | JSONB | ski length table `[{l,w:[..],r:[..],g}]` |
| binding, pack, note, source | TEXT | |
| price_chf | NUMERIC(10,2) NOT NULL | base price |
| image_url | TEXT | product page image |
| card | JSONB DEFAULT '{}' | `{name, img, kicker, terrain, tone, isNew}` |
| created_at / updated_at | TIMESTAMPTZ | |

`shop_variants` — one row per orderable item (SKU)
| column | type | notes |
|---|---|---|
| id | TEXT PK | uuid |
| product_id | TEXT FK → shop_products ON DELETE CASCADE | |
| sku | TEXT UNIQUE NOT NULL | e.g. `TITAN-165`, `SUIT-M-M-BLACK` |
| length_cm | INT | skis |
| size | TEXT | apparel |
| colour | TEXT | apparel |
| label | TEXT NOT NULL | shown to buyers: `165 cm`, `M · black`, `—` |
| price_chf | NUMERIC(10,2) | override, NULL = product price |
| stock | INT NOT NULL DEFAULT 0 CHECK (stock >= 0) | |
| position | INT NOT NULL DEFAULT 0 | |
| active | BOOLEAN NOT NULL DEFAULT true | |
| UNIQUE (product_id, length_cm, size, colour) | | |

Products without sizes/lengths have exactly one variant (label `—`).

`shop_stock_moves` — audit of every stock change
`id, variant_id FK, delta INT NOT NULL, reason TEXT NOT NULL, admin_id TEXT, created_at`.
Stock changes only through `adjustStock(variantId, delta, reason, adminId)`: one transaction that
locks the variant row, rejects a result below 0, updates `stock` and writes the move.

Main-site visibility on shared club content:
- `events` + `show_on_main BOOLEAN NOT NULL DEFAULT false`
- `media_stories` + `show_on_main BOOLEAN NOT NULL DEFAULT false`, `slug TEXT UNIQUE`, `body JSONB`
  (article paragraphs for `/journal/[slug]`).

## API (`api/shop/[...path].js`, registered in `server.js` and `vercel.json`)

Public (no auth, `Cache-Control: public, max-age=30`):
- `GET /api/shop/products?grp=` → live + soon products of a group (or all), ordered by position,
  each with its active variants (`id, sku, label, length_cm, size, colour, price, inStock`), never raw
  stock numbers beyond `inStock` (boolean) and `low` (stock ≤ 2).
- `GET /api/shop/products/:slug` → one live product (404 for draft/archived/unknown; `soon` returns
  404 too — the site shows soon items only from the list).
- `GET /api/shop/events` → `events` with `show_on_main` and `date >= now()` ascending, and past
  ones (last 12 months) separately.
- `GET /api/shop/journal` and `/api/shop/journal/:slug` → `media_stories` with `show_on_main`.

Admin (inside the existing `requireAdmin` pattern, under `/api/shop/admin/*`):
- products: list (incl. totals of stock), get, create, update, archive, reorder
  (`PUT /admin/products/order` with ids per group).
- variants: create, update (label/price/position/active), delete when it has no stock moves
  (otherwise deactivate).
- stock: `POST /admin/variants/:id/stock {delta, reason}`; `GET /admin/variants/:id/moves`.
- images: reuse `POST /store/deals/admin/upload-image` (Pinata).
- After any admin write: `POST ${MAIN_SITE_URL}/api/revalidate` with `MAIN_REVALIDATE_SECRET` and
  the affected paths (best effort, errors logged, never fail the admin write).

## Admin (club frontend, Admin → Store & Content)

- New tab **Shop** (main site catalogue), next to Deals (club shop):
  - list by group with status badges, total stock, low-stock marker; filter by status;
  - product editor: texts, specs/extra/tech table editors, price, images (upload), card fields,
    status;
  - variants grid: add/edit rows, stock column with "+/−" adjust dialog (amount + reason), history
    of moves.
- Events and Media tabs get a "Show on the main site" toggle (and slug/body fields for stories).
- All strings in the admin's 5 locales.

## Main site (`apps/main`)

- `src/lib/catalog.ts` becomes `import 'server-only'` and async (`getProducts`, `getProduct`,
  `getSoonProducts`) fetching the public API with `next: { revalidate: 60, tags: ['shop'] }`;
  `/api/revalidate` (secret) calls `revalidateTag('shop')`. `dynamicParams = true` on product pages.
- Bag lines key on `variantId` and keep a display snapshot `{slug, name, label, img, price}` taken
  at add time; the bag page and drawer re-read prices from `GET /api/shop/products/:slug` when
  shown and flag changed/unavailable lines. (Checkout in phase 3 re-prices on the server.)
- Product pages pick a variant (length/size/colour pills map to variants); out-of-stock variants
  show "sold out" and cannot be added.
- **Drag and drop:** product cards on `/collection` and the home arrivals are draggable (HTML5 drag
  and drop, pointer devices only); the nav bag button is the drop target (highlights while
  dragging; also the open drawer). On drop: a product with one in-stock variant is added and the
  drawer opens; a product with several variants opens the drawer with a compact chooser (the
  variant pills) for that product. Touch devices keep the Add-to-bag buttons. Keyboard users are
  unaffected (buttons remain).
- Quiz, home arrivals and footer collection list read from the catalogue (no duplicated product
  facts). Events page and journal read `/api/shop/events` and `/api/shop/journal`; journal gets
  article pages `/journal/[slug]`.

## Seed

`scripts/seed-shop.mjs` (root) inserts the phase-1 catalogue (29 live + 11 soon) from
`apps/main/src/lib/catalog.data.json` (exported once from the current `catalog.ts`): products, one
variant per ski length / size × colour / single item, stock 0, positions from the design order.
Idempotent (upsert by slug and by variant key); never overwrites a product edited after seeding.
Image URLs stay `/assets/...` (served by the main site); admin uploads add https URLs.
Also seeds the design's events and journal stories (show_on_main true).

## Error handling

- Public API: 404 for unknown/hidden slugs; 500 logs server-side, generic body.
- Stock adjust: 400 for non-integer/zero delta or empty reason; 409 when the result would go below 0.
- Main site: API unreachable at build/revalidate → keep the last cached data; a product page whose
  fetch fails renders the error boundary with a "try again" link, not a blank page.

## Testing

- API: Vitest DB tests (existing root setup, guarded `TEST_DATABASE_URL`) for products listing
  (status filtering, order, variants, inStock/low), slug 404s, admin auth (403 for members),
  create/update/reorder, variant uniqueness, `adjustStock` (below-zero 409, concurrency: two
  simultaneous −1 on stock 1 → one succeeds), moves audit, events/journal visibility, revalidation
  call best-effort.
- Seed: running twice gives identical rows; counts per group match the design.
- Main site: unit tests for the catalogue mapping and bag variant logic; build with the API mocked
  by a fixture server; browser check of collection, product variant selection, sold-out, drag and
  drop on desktop, journal article page.
- Admin: tsc + build; browser check of the Shop tab on the Dokploy copy.

## Out of scope (later phases)

Checkout/orders/payment (phase 3, Stripe common via `api/_lib/stripe.js`), importing live club data
into zai-db, switching experience.zai.ch, HTTPS preview domain (parked by the owner).
