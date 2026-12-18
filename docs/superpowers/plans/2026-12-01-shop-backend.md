# Shared Shop Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the zai main site into this repo as `apps/main` and give it a real shop backend (products, variants with stock, events, journal) in the shared `api/` + Postgres, managed from the common admin, with drag-and-drop into the bag.

**Architecture:** `api/` owns the schema (`initDB()`) and exposes `/api/shop/*` (public read + admin write). The club frontend's Admin → Store & Content gains a Shop tab. `apps/main` (Next.js 16) reads the public API server-side with tag revalidation; the bag keys on variant ids.

**Tech Stack:** Node ESM + `pg` raw SQL, Express/Vercel-style handlers, React 18 + Vite (club admin), Next.js 16 + React 19 (main site), Vitest (root `tests/api`, and `apps/main/tests`), pnpm 8 workspace.

**Spec:** `docs/superpowers/specs/2026-12-01-shop-backend-design.md` — binding; read it first.

## Global Constraints

- Work on branch `shop-backend` in `D:\OnChainLabs\Zai`. Never push to `main` (it may feed the live club). Never touch the live club server, its database, or experience.zai.ch DNS.
- All schema changes are additive (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) inside `initDB()` in `api/db.js`, placed before the owner-seed section; anything that can fail on an existing database is wrapped in its own try/catch that logs, like the existing guarded index blocks.
- Main-site products are separate from the club's `deals`; never read or write `deals` from shop code.
- `apps/main` never imports from `api/`; it talks to the API over HTTP (`ZAI_API_URL`).
- Public API never exposes raw stock numbers: only `inStock` (stock > 0) and `low` (0 < stock ≤ 2).
- Stock changes only through `adjustStock(...)` (row lock, no negative stock, audit row).
- Admin strings exist in all 5 club locales (`apps/frontend/src/i18n/locales/{en,de,fr,cs,zh}.json`); main-site copy stays the design's English.
- Design fidelity of the main site stays binding (`apps/main/design/`).
- pnpm is not on PATH: use `npx -y pnpm@8.15.9 ... --reporter=append-only --config.confirmModulesPurge=false`. Never kill processes by name.
- DB tests use the disposable container `zai-test-pg` (`TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test`; create with `docker run -d --name zai-test-pg -e POSTGRES_USER=zai -e POSTGRES_PASSWORD=zai -e POSTGRES_DB=zai_test -p 127.0.0.1:55440:5432 postgres:16-alpine` if missing); `tests/api/testDb.js` guards the URL.
- Commit after each task with a plain-English message. Do not push (the controller pushes).

## File Structure

| Path | Responsibility |
|---|---|
| `apps/main/**` | the main site (imported from `D:\OnChainLabs\zai-main` with history) |
| `api/_lib/shop.js` | all shop SQL: public reads, admin CRUD, `adjustStock`, events/journal reads |
| `api/shop/[...path].js` | HTTP routing for `/api/shop/*` (thin) |
| `api/db.js` | schema additions |
| `scripts/seed-shop.mjs` | idempotent seed from `apps/main/src/lib/catalog.data.json` + design events/journal |
| `tests/api/shop.db.test.js`, `tests/api/shopRoutes.test.js`, `tests/api/seedShop.test.js` | API tests |
| `apps/frontend/src/components/Admin/shop/*` | admin Shop tab |
| `apps/main/src/lib/catalog.ts`, `apps/main/src/app/api/revalidate/route.ts` | API-backed catalogue |
| `apps/main/src/components/bag/*`, `apps/main/src/lib/bag.ts` | variant-keyed bag, drag-and-drop |

---

### Task 1: Bring the main site into the monorepo

**Files:** `apps/main/**` (subtree), root `package.json` (scripts), `pnpm-lock.yaml`, `apps/main/package.json` (name `zai-main`), `.gitignore` if needed.

- [ ] From `D:\OnChainLabs\Zai`: `git subtree add --prefix apps/main D:/OnChainLabs/zai-main main` (keeps history). If git refuses a local path, `git remote add zai-main-local D:/OnChainLabs/zai-main`, `git fetch zai-main-local`, `git subtree add --prefix apps/main zai-main-local main`, then remove the remote.
- [ ] `apps/main/package.json` `"name": "zai-main"`. Its `design/src-assets/` stays ignored (add `apps/main/design/src-assets/` to the root `.gitignore`; copy the folder over from `D:\OnChainLabs\zai-main\design\src-assets` so `npm run assets` still works locally).
- [ ] Install with pnpm (flags in Global Constraints). Root scripts: `"main:dev": "pnpm --filter zai-main dev"`, `"main:build": "pnpm --filter zai-main build"`, `"main:test": "pnpm --filter zai-main test"`. Root `"build"` (club) unchanged.
- [ ] Root `vitest.config.js` must not pick up `apps/main/tests` (its include is `tests/**/*.test.js` — verify).
- [ ] Verify: `pnpm --filter zai-main test` (62 green), `pnpm --filter zai-main build` OK, root `npm run build` (club) OK, root `npx vitest run` OK (DB tests skipped without the env var). Commit "Bring the main site into the monorepo as apps/main".

### Task 2: Shop schema and data layer

**Files:** `api/db.js`, `api/_lib/shop.js`, `tests/api/shop.db.test.js`.

**Interfaces (produces):**
- `listProducts(db, { grp?, statuses = ['live','soon'] })` → products ordered by `grp, position, name`, each with `variants: [{ id, sku, label, lengthCm, size, colour, price, inStock, low, position }]` (active variants only, price = override ?? product price; `price` as number).
- `getProductBySlug(db, slug, { statuses = ['live'] })` → product with variants or null.
- `adminListProducts(db)` → all non-archived products with `totalStock`, `lowVariants` count, variants incl. raw `stock` and `active`.
- `createProduct(db, input)`, `updateProduct(db, id, input)`, `archiveProduct(db, id)`, `reorderProducts(db, grp, ids[])`.
- `createVariant(db, productId, input)`, `updateVariant(db, id, input)`, `deleteOrDeactivateVariant(db, id)` → `'deleted' | 'deactivated'`.
- `adjustStock(pool, variantId, delta, reason, adminId)` → `{ status: 'ok', stock } | { status: 'not_found' } | { status: 'below_zero', stock }`.
- `listStockMoves(db, variantId)`.
- `listMainEvents(db, now = new Date())` → `{ upcoming, past }`; `listMainStories(db)`, `getMainStory(db, slug)`.
- `validateProductInput(body)` / `validateVariantInput(body)` → `{ ok, value } | { ok:false, error }`.
- Row → API mapping uses camelCase (`priceChf`, `imageUrl`, `techTable`, `card`, `body`, `specs`, `strip`, `extra`).

- [ ] Schema in `initDB()` (before the owner seed), exactly:

```sql
CREATE TABLE IF NOT EXISTS shop_products (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  grp TEXT NOT NULL CHECK (grp IN ('ski','apparel','acc')),
  family TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','live','soon','archived')),
  position INT NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  tagline TEXT DEFAULT '', surface TEXT DEFAULT '', core TEXT DEFAULT '', lead TEXT DEFAULT '',
  body JSONB NOT NULL DEFAULT '[]', specs JSONB NOT NULL DEFAULT '[]', strip JSONB,
  extra JSONB NOT NULL DEFAULT '[]', tech_table JSONB,
  binding TEXT DEFAULT '', pack TEXT DEFAULT '', note TEXT DEFAULT '', source TEXT DEFAULT '',
  price_chf NUMERIC(10,2) NOT NULL DEFAULT 0,
  image_url TEXT DEFAULT '',
  card JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS shop_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES shop_products(id) ON DELETE CASCADE,
  sku TEXT UNIQUE NOT NULL,
  length_cm INT, size TEXT, colour TEXT,
  label TEXT NOT NULL,
  price_chf NUMERIC(10,2),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  position INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_variant_key
  ON shop_variants(product_id, COALESCE(length_cm, -1), COALESCE(size, ''), COALESCE(colour, ''));
CREATE TABLE IF NOT EXISTS shop_stock_moves (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL REFERENCES shop_variants(id) ON DELETE CASCADE,
  delta INT NOT NULL, reason TEXT NOT NULL, admin_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_shop_moves_variant ON shop_stock_moves(variant_id, created_at DESC);
ALTER TABLE events ADD COLUMN IF NOT EXISTS show_on_main BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE media_stories ADD COLUMN IF NOT EXISTS show_on_main BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE media_stories ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE media_stories ADD COLUMN IF NOT EXISTS body JSONB NOT NULL DEFAULT '[]';
```
plus, guarded in try/catch: `CREATE UNIQUE INDEX IF NOT EXISTS idx_media_stories_slug ON media_stories(slug) WHERE slug IS NOT NULL`.

- [ ] `adjustStock` (exact behaviour):

```js
export async function adjustStock(pool, variantId, delta, reason, adminId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query('SELECT stock FROM shop_variants WHERE id = $1 FOR UPDATE', [variantId]);
    if (!r.rowCount) { await client.query('ROLLBACK'); return { status: 'not_found' }; }
    const next = r.rows[0].stock + delta;
    if (next < 0) { await client.query('ROLLBACK'); return { status: 'below_zero', stock: r.rows[0].stock }; }
    await client.query('UPDATE shop_variants SET stock = $2 WHERE id = $1', [variantId, next]);
    await client.query(
      'INSERT INTO shop_stock_moves (id, variant_id, delta, reason, admin_id) VALUES ($1,$2,$3,$4,$5)',
      [randomUUID(), variantId, delta, reason, adminId || null]);
    await client.query('COMMIT');
    return { status: 'ok', stock: next };
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
  finally { client.release(); }
}
```

- [ ] Validation rules: slug `^[a-z0-9]+(-[a-z0-9]+)*$` ≤ 80; grp/status enums; name 1–120; price ≥ 0 ≤ 1,000,000 with ≤ 2 decimals; JSON fields must be arrays/objects of the expected shapes (`body` string[], `specs`/`extra` `{k,v}[]`, `techTable` `{l:int,w:[int,int,int],r:[string,string,string],g:int}[]` or null, `card` object with optional string fields `name,img,kicker,terrain,tone` and boolean `isNew`); image URLs `''`, `/assets/...` or `https://...`. Variant: sku `^[A-Z0-9-]{2,40}$`, `lengthCm` int 50–250 or null, size/colour ≤ 40 or null, label 1–60, price override null or as product price, delta integer ≠ 0 within ±10,000, reason 1–200.
- [ ] TDD `tests/api/shop.db.test.js` (pattern: `tests/api/promos.db.test.js`, `testDatabaseUrl()` guard, `beforeAll(initDB, 60_000)`, cleanup `DELETE FROM shop_products` before each): listing by status/grp/order and variant mapping (no raw stock, inStock/low), slug lookup statuses, create/update/archive/reorder, unique slug and variant key, validation failures, `adjustStock` ok / below_zero / not_found / two concurrent −1 on stock 1 → exactly one ok and stock 0 with one move, moves listing, delete vs deactivate, events upcoming/past with `show_on_main`, stories by slug.
- [ ] Verify (`TEST_DATABASE_URL=... npx vitest run tests/api`), commit "Add the shop tables and data layer".

### Task 3: Shop API routes

**Files:** `api/shop/[...path].js`, `server.js`, `vercel.json`, `tests/api/shopRoutes.test.js`.

**Interfaces:** routes per spec "API"; JSON shape `{ success: true, data }` / `{ success:false, error }`. Admin routes call `requireAdmin(decoded)` first (FORBIDDEN → 403 like the store router). After every successful admin write call `notifyMain(paths)` from `api/_lib/shop.js`: `POST ${process.env.MAIN_SITE_URL}/api/revalidate` with header `x-revalidate-secret: ${process.env.MAIN_REVALIDATE_SECRET}` and body `{ tags: ['shop'] }`; skipped when either env is unset; errors logged, never thrown; 5 s timeout.

- [ ] Handler mirrors `api/store/[...path].js` structure (applyCors, initDB, path parsing, JSON body, authenticate for admin only — public routes need no token). Public responses set `Cache-Control: public, max-age=30`.
- [ ] Register in `server.js` (`app.all('/api/shop/*', vercelToExpress(() => import('./api/shop/[...path].js')))` next to the store line) and `vercel.json` (`{ "src": "/api/shop/(.*)", "dest": "/api/shop/[...path]" }` and the function entry if store has one).
- [ ] Route tests like `tests/api/promoRoutes.test.js` (real handler, mocked req/res, test JWT secret): public list/detail/404, events/journal, 401/403 on admin, create→update→reorder→variant→stock adjust (400/409/200)→moves, notifyMain called with the right URL/header when env set (mock `fetch`) and not called when unset.
- [ ] Verify, commit "Add the shop API".

### Task 4: Seed the catalogue

**Files:** `apps/main/scripts/export-catalog.ts` (one-off exporter run with `npx tsx`), `apps/main/src/lib/catalog.data.json`, `scripts/seed-shop.mjs`, `tests/api/seedShop.test.js`, root `package.json` script `"seed:shop": "node scripts/seed-shop.mjs"`.

- [ ] Export the current `apps/main/src/lib/catalog.ts` data (live + soon, design order, all fields incl. card fields, sizes/colours, tech tables) plus the design's events (`apps/main` events data) and journal stories into `catalog.data.json` `{ products: [...], events: [...], stories: [...] }`.
- [ ] `seed-shop.mjs` exports `seedShop(pool, data)` and runs it when executed directly (uses `DATABASE_URL`, calls `initDB()` first). Products upsert by slug; a product whose `updated_at` > its `created_at` + 1 s (edited in the admin) is skipped. Variants: ski with `techTable` → one per length `SKU = <SLUG>-<l>`, label `"<l> cm"`; ski without table → one variant label `—`; soft goods with sizes × colours → one per combination `SKU = <SLUG>-<SIZE>-<COLOUR>` (uppercased, non-alphanumerics → `-`), label `"<size> · <colour>"`; with only sizes or only colours → one per value; none → one variant `—`. SKU prefix = slug uppercased. Stock 0. Status `live` / `soon`; positions from design order per group. Events/stories inserted with `show_on_main = true` when no row with the same title (events) / slug (stories) exists; story slugs from titles (kebab-case).
- [ ] Tests: seeding twice yields identical rows; counts per group (11 ski / 10 apparel / 8 acc live, 3/2/6 soon); Titan has 4 length variants; Ski Suit Men has 6×3 = 18 variants; helmet has 1; an admin-edited product is not overwritten.
- [ ] Verify, commit "Seed the shop from the design catalogue".

### Task 5: Admin Shop tab and main-site toggles

**Files:** `apps/frontend/src/components/Admin/shop/{ShopManager,ProductEditor,VariantGrid,StockDialog,shopAdminApi}.tsx|ts`, `apps/frontend/src/components/Admin/shop/shopAdmin.css`, `apps/frontend/src/components/Pages/AdminStore.tsx` (tab), events admin and `MediaManager` (toggles/fields), `apps/frontend/src/services/api.ts` (`/shop/admin` in `NO_CACHE_PATTERNS`), 5 locale files.

- [ ] Follow the patterns of the existing managers in `AdminStore.tsx` (styles `C`, `Field`, `Modal`, `BTN_*`) and of `components/Promo/admin` (separate files, CSS, i18n via a node merge script). Tab key `shop`, label "Shop (main site)" in the tab row before Deals.
- [ ] Shop list: groups ski / apparel / accessories; per product thumbnail, name, status badge, price, total stock, low-stock marker; status filter; "New product"; drag handles to reorder within a group (HTML5 drag; on drop call reorder API).
- [ ] Product editor (modal or full panel): all product fields; list editors for body paragraphs, specs/extra `{k,v}`, tech table rows; card fields; image upload via the existing deals upload; save/archive.
- [ ] Variant grid inside the editor: rows with SKU, label, length/size/colour, price override, active, stock (read-only number) + "Adjust" opening `StockDialog` (delta + required reason, shows the last 20 moves); add variant; delete (or deactivate when it has moves).
- [ ] Events admin and `MediaManager`: "Show on the main site" toggle; stories also get slug and body paragraphs fields; the corresponding API update routes accept the new fields (in the existing events/media handlers).
- [ ] All strings in 5 locales. Verify `tsc` + club build; browser check on the Dokploy copy happens in Task 8. Commit "Add the Shop tab to the admin".

### Task 6: Main site on the shop API

**Files:** `apps/main/src/lib/catalog.ts` (server-only, async), `apps/main/src/lib/shopApi.ts`, `apps/main/src/app/api/revalidate/route.ts`, `apps/main/src/app/collection/**`, `apps/main/src/components/product/**`, quiz, home arrivals, footer, events page, journal (+ `apps/main/src/app/journal/[slug]/page.tsx`), `apps/main/src/lib/bag.ts`, `apps/main/src/components/bag/**`, tests, `.env.example` (`ZAI_API_URL`, `REVALIDATE_SECRET`).

- [ ] `shopApi.ts`: `fetch(`${ZAI_API_URL}/api/shop/...`, { next: { revalidate: 60, tags: ['shop'] } })`; map API products to the existing `Product` type (keep field names the pages use) plus `variants`. `catalog.ts` keeps the same exported names, now async and `import 'server-only'`. Pages `await` them; `dynamicParams = true`; `generateStaticParams` from the API with a fallback to `[]` when the API is unreachable at build.
- [ ] `/api/revalidate` POST: checks `x-revalidate-secret` equals `REVALIDATE_SECRET` (constant-time compare), body `{ tags: string[] }` limited to `['shop']`, calls `revalidateTag`.
- [ ] Product page: pills map to variants; a variant with `inStock=false` renders disabled with "sold out"; "low" shows "only a few left" under the price; Add to bag sends `{ variantId, qty: 1 }`.
- [ ] Bag: lines `{ variantId, slug, qty, snapshot: { name, label, img, price } }`; `loadBag` migrates old `{slug, variant}` lines by dropping them; drawer and `/bag` call `GET /api/bag/lines?ids=` (new main-site route that reads the API server-side) to refresh price/availability and mark changed/unavailable lines; subtotal uses refreshed prices when available.
- [ ] Quiz, home arrivals, footer collection list, events and journal read from the API (quiz keeps its scoring table, joins names/prices/images by slug). `/journal/[slug]` renders title, image, body paragraphs in the design's story styles.
- [ ] Tests (Vitest, `fetch` mocked): mapping API → Product, revalidate route auth, bag migration/refresh logic, sold-out variant cannot be added. `next build` with `ZAI_API_URL` pointing at a small fixture server (`apps/main/tests/fixtures/shop-api.mjs` serving the seed JSON) — the build must also succeed with the API down.
- [ ] Commit "Run the main site on the shop API".

### Task 7: Drag and drop into the bag

**Files:** `apps/main/src/components/bag/{DragAdd.tsx,BagDropTarget.tsx,QuickChooser.tsx}`, `apps/main/src/components/shop/PGCard.tsx`, home arrivals component, `apps/main/src/components/site/Nav.tsx`, bag drawer, CSS, tests.

- [ ] Product cards (collection + home arrivals, not "soon") get `draggable` when `matchMedia('(pointer: fine)')`; `dragstart` sets `application/x-zai-product` = slug and a drag image of the product shot.
- [ ] Drop targets: the nav Bag button and the open drawer; highlight (`is-drop`) while a zai product is dragged over; on drop: product with exactly one in-stock variant → add + open drawer; several in-stock variants → open drawer with `QuickChooser` (variant pills, Add button); none in stock → drawer shows "Sold out".
- [ ] No behaviour change for touch/keyboard; Add-to-bag buttons stay.
- [ ] Tests for the drop decision function (`decideDrop(product)` → `'add' | 'choose' | 'soldout'`). Browser check on desktop. Commit "Let visitors drag products into the bag".

### Task 8: Dokploy (controller)

- [ ] Dokploy project "zai": create Postgres **zai-db**; create app **zai-club** from `OC-Labs/zai` (or the GitHub account that sees it) branch `shop-backend`, build like the repo's nixpacks/railway config (`node server.js`), env: `DATABASE_URL` (internal zai-db URL), `JWT_SECRET` (new random), `ALLOWED_ORIGINS` (its temp domain + main's), WalletTwo vars as the live club, Stripe **test** keys only (or none), no mail/SAS/mint secrets, `MAIN_SITE_URL` + `MAIN_REVALIDATE_SECRET`; generated temporary domain.
- [ ] Repoint the existing **zai-main** app to the Zai repo, branch `shop-backend`, build path `apps/main`; env `ZAI_API_URL` (internal zai-club URL), `REVALIDATE_SECRET`, `COOKIE_SECURE=false` (temp HTTP).
- [ ] Run the seed in the zai-club container terminal (`node scripts/seed-shop.mjs`); create an admin via `ZAI_ADMIN_EMAILS`/owner env; browser-check: club admin Shop tab (edit, reorder, stock adjust), main site collection/product/variants/sold-out, drag and drop, journal article, revalidation after an admin save.
