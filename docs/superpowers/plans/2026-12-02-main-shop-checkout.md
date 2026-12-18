# Main-Site Checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors of the zai main site pay for their bag by card on `/checkout`; orders, stock holds and fulfilment live in the shared API/DB and show in the common admin.

**Architecture:** `api/` gains a pure-DB order layer (`api/_lib/shopOrders.js`), a Stripe adapter (`api/_lib/shopPayments.js`), order mails (`api/_lib/shopOrderMail.js`) and an orchestrator (`api/_lib/shopCheckout.js`) that the shop routes, the existing Stripe webhook and a 5-minute sweep in `server.js` call. `apps/main` proxies checkout calls server-to-server to the API and renders an on-brand form plus Stripe's Payment Element. The club admin's Shop tab gets an Orders view.

**Tech Stack:** Node ESM + `pg` raw SQL, `stripe` (root dep, v22), Vitest 1.6 (root `tests/api`), Next.js 16 + React 19 (`apps/main`, Vitest 5), `@stripe/stripe-js` + `@stripe/react-stripe-js`, React 18 + Vite (club admin), pnpm 8 workspace.

**Spec:** `docs/superpowers/specs/2026-12-02-main-shop-checkout-design.md` — binding; read it first.

## Global Constraints

- Work on branch `shop-backend` in `D:\OnChainLabs\Zai`. Do not push (the controller pushes). Never push to `main`; never touch the live club server, its database, experience.zai.ch or live Stripe keys.
- Schema changes are additive and live inside the existing guarded shop block in `initDB()` (`api/db.js`, the `try { … shopTables = true } catch` around line 725); a failure there must keep `shopTables = false`, never stop the club.
- Prices are always computed on the server from `shop_variants.price_chf ?? shop_products.price_chf`; the browser sends only `{ variantId, qty }` and contact fields.
- Stock changes only through the order layer's reserve/release (row locks in variant-id order, no negative stock, one `shop_stock_moves` row per line with `order_id`) or the existing `adjustStock`.
- Order number format: `ZAI-M` + `nextval('shop_order_ref_seq')`, sequence starting at 1001. Hold: 30 minutes. Lines: max 20, qty 1–9. Max 3 pending (unexpired) orders per email. Country fixed to `CH`, postcode 4 digits, delivery 0.
- Stripe: PaymentIntent in `chf`, `automatic_payment_methods: { enabled: true, allow_redirects: 'never' }`, routed with `applyChargeRouting(cfg, amountMinor, PLATFORM_FEE_PERCENT || 5)` and `chargeContext()` from `api/_lib/stripe.js`; lookups through `onPaymentAccount()`; retrieve/cancel take `(id, {}, opts)`.
- `apps/main` never imports from `api/`. Checkout calls go to `process.env.ZAI_API_URL` only — **never** fall back to a default URL (the fallback in `src/lib/member.ts` is the live club).
- Mail is best effort: never await a mail in a way that can fail a payment path.
- Admin strings in all 5 club locales (`apps/frontend/src/i18n/locales/{en,de,fr,cs,zh}.json`, under `adminStore.shop.orders`); main-site copy is English in the design's voice.
- pnpm is not on PATH: `npx -y pnpm@8.15.9 <cmd> --reporter=append-only --config.confirmModulesPurge=false` (an install takes ~9 min; run it in the background and wait). Never kill processes by name.
- DB tests: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test` (container `zai-test-pg`; if missing: `docker run -d --name zai-test-pg -e POSTGRES_USER=zai -e POSTGRES_PASSWORD=zai -e POSTGRES_DB=zai_test -p 127.0.0.1:55440:5432 postgres:16-alpine`). Run from the repo root: `$env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; npx vitest run tests/api/<file>`. The Bash tool is broken in this environment — use PowerShell.
- Commit after each task with a plain-English message (no `feat:` prefixes), ending with the attribution lines the controller gives.

## File Structure

| Path | Responsibility |
|---|---|
| `api/db.js` | `shop_orders`, `shop_order_lines`, `shop_order_ref_seq`, `shop_stock_moves.order_id` |
| `api/_lib/shopOrders.js` | validation + all order SQL (create/reserve, release, fulfil, reads, admin list, ship, count) |
| `api/_lib/shopPayments.js` | Stripe adapter `stripePayments { create, status, cancel }` |
| `api/_lib/shopOrderMail.js` | buyer + team mails for a paid order |
| `api/_lib/shopCheckout.js` | orchestration: `startCheckout`, `confirmOrder`, `markPaid`, `onPaymentSucceeded`, `expireStaleOrders`, `sweepIfReady` |
| `api/shop/[...path].js` | routes `POST /checkout`, `POST /orders/:id/confirm`, `GET /orders/:id`, admin `orders` |
| `api/store/[...path].js` | webhook branch + pending-count |
| `server.js` | 5-minute sweep |
| `tests/api/shopOrders.db.test.js`, `tests/api/shopCheckout.db.test.js`, `tests/api/shopCheckoutRoutes.test.js` | API tests |
| `apps/main/src/lib/checkout.ts` | client-safe contact validation + bag → request lines |
| `apps/main/src/lib/clubApi.ts` | server-only proxy helper to the club API |
| `apps/main/src/app/api/checkout/**` | `POST /api/checkout`, `POST /api/checkout/confirm`, `GET /api/checkout/order`, `GET /api/checkout/prefill` |
| `apps/main/src/app/checkout/**` | `/checkout` (form + Payment Element), `/checkout/done` |
| `apps/main/src/components/bag/*` | Checkout button → `/checkout`; `clear()` on the bag |
| `apps/frontend/src/components/Admin/shop/ShopOrders.tsx` (+ api, css, locales) | admin Orders view inside the Shop tab |
| `docs/main-site-deploy.md` | new env vars |

---

### Task 1: Order schema and order data layer

**Files:**
- Modify: `api/db.js` (inside the guarded shop block, after `CREATE INDEX IF NOT EXISTS idx_shop_moves_variant …;`)
- Create: `api/_lib/shopOrders.js`
- Test: `tests/api/shopOrders.db.test.js`

**Interfaces:**
- Consumes: shop tables from `initDB()`.
- Produces (all exported from `api/_lib/shopOrders.js`):
  - constants `HOLD_MINUTES = 30`, `MAX_LINES = 20`, `MAX_QTY = 9`, `MAX_PENDING_PER_EMAIL = 3`, `ORDER_FILTERS = ['to_ship','shipped','pending','expired','cancelled']`
  - `validateCheckoutInput(body) → { ok: true, value: { lines: [{variantId, qty}], contact: {email, firstName, familyName, street, postcode, city, phone} } } | { ok: false, error: 'invalid_lines' } | { ok: false, error: 'invalid_contact', fields: string[] }`
  - `createPendingOrder(pool, { lines, contact, userId }) → { status: 'ok', order: { id, orderRef, token, total, email } } | { status: 'unavailable', variantIds: string[] } | { status: 'too_many_pending' } | { status: 'invalid_total' }`
  - `attachPayment(db, orderId, paymentIntentId) → void`
  - `releaseOrder(pool, orderId, to /* 'expired'|'cancelled' */) → boolean` (true when it released)
  - `fulfilShopOrder(pool, orderId, paymentIntentId) → { status: 'paid', conflict: boolean } | { status: 'already' } | { status: 'not_found' }`
  - `getOrder(db, id) → Order | null` where `Order = { id, orderRef, token, userId, email, firstName, familyName, street, postcode, city, phone, country, subtotal, shipping, total, status, fulfilmentStatus, stockConflict, paymentIntentId, expiresAt, paidAt, shippedAt, createdAt, lines: [{ variantId, sku, productName, label, unitPrice, qty }] }`
  - `buyerView(order) → { id, orderRef, status, total, shipping, lines, contact: { firstName, familyName, street, postcode, city, email } }`
  - `getOrderForBuyer(db, id, token) → Order | null` (constant-time token check)
  - `listStalePending(db, limit = 100) → [{ id, paymentIntentId }]`
  - `adminListOrders(db, { filter }) → Order[]` (newest first, max 500; `filter` one of `ORDER_FILTERS` or undefined = all)
  - `setOrderShipped(db, id, shipped) → { status: 'ok', order: {id, orderRef, fulfilmentStatus, shippedAt} } | { status: 'not_found' } | { status: 'not_paid' }`
  - `countOrdersToShip(db) → number`

- [ ] **Step 1: Add the schema** in `api/db.js`, inside the same template string of the shop block, after the `idx_shop_moves_variant` line:

```sql
        ALTER TABLE shop_stock_moves ADD COLUMN IF NOT EXISTS order_id TEXT;
        CREATE SEQUENCE IF NOT EXISTS shop_order_ref_seq START 1001;
        CREATE TABLE IF NOT EXISTS shop_orders (
          id TEXT PRIMARY KEY,
          order_ref TEXT UNIQUE NOT NULL,
          token TEXT NOT NULL,
          user_id TEXT,
          email TEXT NOT NULL, first_name TEXT NOT NULL, family_name TEXT NOT NULL,
          street TEXT NOT NULL, postcode TEXT NOT NULL, city TEXT NOT NULL, phone TEXT NOT NULL,
          country TEXT NOT NULL DEFAULT 'CH',
          subtotal_chf NUMERIC(10,2) NOT NULL, shipping_chf NUMERIC(10,2) NOT NULL DEFAULT 0,
          total_chf NUMERIC(10,2) NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('pending','paid','expired','cancelled')),
          fulfilment_status TEXT NOT NULL DEFAULT 'to_process' CHECK (fulfilment_status IN ('to_process','shipped')),
          stock_conflict BOOLEAN NOT NULL DEFAULT false,
          stripe_payment_intent TEXT,
          expires_at TIMESTAMPTZ NOT NULL,
          paid_at TIMESTAMPTZ, shipped_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_shop_orders_status ON shop_orders(status, expires_at);
        CREATE INDEX IF NOT EXISTS idx_shop_orders_email ON shop_orders(email, status);
        CREATE TABLE IF NOT EXISTS shop_order_lines (
          id TEXT PRIMARY KEY,
          order_id TEXT NOT NULL REFERENCES shop_orders(id) ON DELETE CASCADE,
          variant_id TEXT NOT NULL REFERENCES shop_variants(id),
          sku TEXT NOT NULL, product_name TEXT NOT NULL, label TEXT NOT NULL,
          unit_price_chf NUMERIC(10,2) NOT NULL,
          qty INT NOT NULL CHECK (qty BETWEEN 1 AND 9)
        );
        CREATE INDEX IF NOT EXISTS idx_shop_order_lines_order ON shop_order_lines(order_id);
```

Note: `shop_order_lines.variant_id` references `shop_variants` without cascade, so `deleteOrDeactivateVariant` (which deletes a variant with no stock moves) can never delete a variant that was ordered — ordered variants always have moves.

- [ ] **Step 2: Write the failing tests** — `tests/api/shopOrders.db.test.js`:

```js
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import { getPool, initDB } from '../../api/db.js';
import { createProduct, createVariant } from '../../api/_lib/shop.js';
import {
  validateCheckoutInput, createPendingOrder, attachPayment, releaseOrder, fulfilShopOrder,
  getOrder, getOrderForBuyer, buyerView, listStalePending, adminListOrders, setOrderShipped,
  countOrdersToShip, MAX_PENDING_PER_EMAIL,
} from '../../api/_lib/shopOrders.js';

const url = testDatabaseUrl();
if (url) process.env.DATABASE_URL = url;

const contact = (over = {}) => ({
  email: 'Buyer@Example.ch', firstName: 'Anna', familyName: 'Muster', street: 'Bahnhofstrasse 1',
  postcode: '8001', city: 'Zürich', phone: '+41 79 000 00 00', ...over,
});

describe('validateCheckoutInput', () => {
  const good = () => ({ lines: [{ variantId: 'v-1', qty: 2 }], contact: contact() });
  it('accepts a valid body, lowercases the email and merges duplicate lines', () => {
    const r = validateCheckoutInput({ ...good(), lines: [{ variantId: 'v-1', qty: 2 }, { variantId: 'v-1', qty: 8 }] });
    expect(r.ok).toBe(true);
    expect(r.value.contact.email).toBe('buyer@example.ch');
    expect(r.value.lines).toEqual([{ variantId: 'v-1', qty: 9 }]);
  });
  it.each([
    [{ lines: [] }], [{ lines: 'x' }], [{ lines: [{ variantId: 'bad id', qty: 1 }] }],
    [{ lines: [{ variantId: 'v', qty: 0 }] }], [{ lines: [{ variantId: 'v', qty: 10 }] }],
    [{ lines: [{ variantId: 'v', qty: 1.5 }] }], [{ lines: Array.from({ length: 21 }, (_, i) => ({ variantId: `v${i}`, qty: 1 })) }],
  ])('rejects lines %j', (over) => {
    expect(validateCheckoutInput({ ...good(), ...over })).toEqual({ ok: false, error: 'invalid_lines' });
  });
  it('names every bad contact field', () => {
    const r = validateCheckoutInput({ ...good(), contact: contact({ email: 'nope', postcode: '80011', city: '', phone: 'x'.repeat(41) }) });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('invalid_contact');
    expect(r.fields.sort()).toEqual(['city', 'email', 'phone', 'postcode']);
  });
  it('rejects a missing contact', () => {
    expect(validateCheckoutInput({ lines: good().lines }).fields.length).toBe(7);
  });
});

describe.skipIf(!url)('order data layer', () => {
  let db;
  beforeAll(async () => { await initDB(); db = getPool(); }, 60_000);
  beforeEach(async () => {
    await db.query('DELETE FROM shop_order_lines');
    await db.query('DELETE FROM shop_orders');
    await db.query('DELETE FROM shop_stock_moves');
    await db.query('DELETE FROM shop_variants');
    await db.query('DELETE FROM shop_products');
  });
  afterAll(async () => { if (db) await db.end(); });

  /** A live product with variants; stock is set directly (fixture only). */
  async function variant({ stock = 5, price = null, productPrice = 100, status = 'live', active = true, slug = 'p' } = {}) {
    const p = await createProduct(db, { slug, grp: 'ski', name: `Product ${slug}`, status, priceChf: productPrice });
    const v = await createVariant(db, p.id, { sku: `SKU-${slug}`.toUpperCase(), label: '165 cm', lengthCm: 165, priceChf: price, active });
    await db.query('UPDATE shop_variants SET stock = $2 WHERE id = $1', [v.id, stock]);
    return v;
  }
  const stockOf = async (id) => (await db.query('SELECT stock FROM shop_variants WHERE id = $1', [id])).rows[0].stock;
  const order = (lines, over = {}) => createPendingOrder(db, { lines, contact: { ...contact(), email: 'buyer@example.ch', ...over }, userId: null });

  it('creates a pending order priced from the database and reserves stock with moves', async () => {
    const a = await variant({ stock: 3, price: 250, slug: 'a' });
    const b = await variant({ stock: 1, productPrice: 99.5, slug: 'b' });
    const r = await order([{ variantId: a.id, qty: 2 }, { variantId: b.id, qty: 1 }]);
    expect(r.status).toBe('ok');
    expect(r.order.orderRef).toMatch(/^ZAI-M\d{4,}$/);
    expect(r.order.token).toMatch(/^[0-9a-f]{64}$/);
    expect(r.order.total).toBe(599.5);
    expect(await stockOf(a.id)).toBe(1);
    expect(await stockOf(b.id)).toBe(0);
    const moves = (await db.query('SELECT delta, reason, order_id FROM shop_stock_moves ORDER BY delta')).rows;
    expect(moves).toEqual([
      { delta: -2, reason: `Order ${r.order.orderRef} reserved`, order_id: r.order.id },
      { delta: -1, reason: `Order ${r.order.orderRef} reserved`, order_id: r.order.id },
    ]);
    const o = await getOrder(db, r.order.id);
    expect(o).toMatchObject({ status: 'pending', country: 'CH', subtotal: 599.5, shipping: 0, total: 599.5, fulfilmentStatus: 'to_process' });
    expect(o.lines.find(l => l.variantId === a.id)).toMatchObject({ sku: 'SKU-A', productName: 'Product a', label: '165 cm', unitPrice: 250, qty: 2 });
    expect(new Date(o.expiresAt).getTime() - Date.now()).toBeGreaterThan(29 * 60_000);
  });

  it('reserves all lines or none', async () => {
    const a = await variant({ stock: 5, slug: 'a' });
    const b = await variant({ stock: 1, slug: 'b' });
    const r = await order([{ variantId: a.id, qty: 1 }, { variantId: b.id, qty: 2 }]);
    expect(r).toEqual({ status: 'unavailable', variantIds: [b.id] });
    expect(await stockOf(a.id)).toBe(5);
    expect((await db.query('SELECT COUNT(*)::int n FROM shop_orders')).rows[0].n).toBe(0);
  });

  it('refuses draft, soon, archived products, inactive and unknown variants', async () => {
    const d = await variant({ status: 'draft', slug: 'd' });
    const s = await variant({ status: 'soon', slug: 's' });
    const i = await variant({ active: false, slug: 'i' });
    const r = await order([{ variantId: d.id, qty: 1 }, { variantId: s.id, qty: 1 }, { variantId: i.id, qty: 1 }, { variantId: 'missing', qty: 1 }]);
    expect(r.status).toBe('unavailable');
    expect(r.variantIds.sort()).toEqual([d.id, s.id, i.id, 'missing'].sort());
  });

  it('gives the last unit to exactly one of two simultaneous checkouts', async () => {
    const a = await variant({ stock: 1, slug: 'a' });
    const [x, y] = await Promise.all([
      order([{ variantId: a.id, qty: 1 }], { email: 'x@example.ch' }),
      order([{ variantId: a.id, qty: 1 }], { email: 'y@example.ch' }),
    ]);
    expect([x.status, y.status].sort()).toEqual(['ok', 'unavailable']);
    expect(await stockOf(a.id)).toBe(0);
  });

  it(`allows at most ${MAX_PENDING_PER_EMAIL} pending orders per email`, async () => {
    const a = await variant({ stock: 9, slug: 'a' });
    for (let k = 0; k < MAX_PENDING_PER_EMAIL; k++) expect((await order([{ variantId: a.id, qty: 1 }])).status).toBe('ok');
    expect(await order([{ variantId: a.id, qty: 1 }])).toEqual({ status: 'too_many_pending' });
    expect(await stockOf(a.id)).toBe(9 - MAX_PENDING_PER_EMAIL);
  });

  it('refuses a total below CHF 1 (Stripe cannot charge it)', async () => {
    const a = await variant({ stock: 2, productPrice: 0, slug: 'a' });
    expect(await order([{ variantId: a.id, qty: 1 }])).toEqual({ status: 'invalid_total' });
    expect(await stockOf(a.id)).toBe(2);
  });

  it('releases a pending order once, giving stock back with moves', async () => {
    const a = await variant({ stock: 2, slug: 'a' });
    const r = await order([{ variantId: a.id, qty: 2 }]);
    expect(await releaseOrder(db, r.order.id, 'expired')).toBe(true);
    expect(await releaseOrder(db, r.order.id, 'expired')).toBe(false);
    expect(await stockOf(a.id)).toBe(2);
    expect((await getOrder(db, r.order.id)).status).toBe('expired');
    const back = (await db.query(`SELECT reason FROM shop_stock_moves WHERE delta > 0`)).rows;
    expect(back).toEqual([{ reason: `Order ${r.order.orderRef} released (expired)` }]);
  });

  it('fulfils once; a second call is a no-op', async () => {
    const a = await variant({ stock: 1, slug: 'a' });
    const r = await order([{ variantId: a.id, qty: 1 }]);
    expect(await fulfilShopOrder(db, r.order.id, 'pi_1')).toEqual({ status: 'paid', conflict: false });
    expect(await fulfilShopOrder(db, r.order.id, 'pi_1')).toEqual({ status: 'already' });
    expect(await fulfilShopOrder(db, 'nope', 'pi_1')).toEqual({ status: 'not_found' });
    const o = await getOrder(db, r.order.id);
    expect(o).toMatchObject({ status: 'paid', paymentIntentId: 'pi_1', stockConflict: false });
    expect(o.paidAt).not.toBeNull();
    expect(await releaseOrder(db, r.order.id, 'expired')).toBe(false);   // paid orders keep their stock
  });

  it('re-reserves an expired order that was paid, or flags a conflict when the stock is gone', async () => {
    const a = await variant({ stock: 1, slug: 'a' });
    const first = await order([{ variantId: a.id, qty: 1 }]);
    await releaseOrder(db, first.order.id, 'expired');
    expect(await fulfilShopOrder(db, first.order.id, 'pi_a')).toEqual({ status: 'paid', conflict: false });
    expect(await stockOf(a.id)).toBe(0);

    const b = await variant({ stock: 1, slug: 'b' });
    const second = await order([{ variantId: b.id, qty: 1 }]);
    await releaseOrder(db, second.order.id, 'expired');
    await order([{ variantId: b.id, qty: 1 }], { email: 'other@example.ch' });   // someone else takes it
    expect(await fulfilShopOrder(db, second.order.id, 'pi_b')).toEqual({ status: 'paid', conflict: true });
    expect(await stockOf(b.id)).toBe(0);
    expect((await getOrder(db, second.order.id)).stockConflict).toBe(true);
  });

  it('opens an order for its buyer only with the right token', async () => {
    const a = await variant({ slug: 'a' });
    const r = await order([{ variantId: a.id, qty: 1 }]);
    expect((await getOrderForBuyer(db, r.order.id, r.order.token)).id).toBe(r.order.id);
    expect(await getOrderForBuyer(db, r.order.id, 'f'.repeat(64))).toBeNull();
    expect(await getOrderForBuyer(db, r.order.id, 'short')).toBeNull();
    expect(await getOrderForBuyer(db, 'missing', r.order.token)).toBeNull();
    const view = buyerView(await getOrder(db, r.order.id));
    expect(view).not.toHaveProperty('token');
    expect(view).not.toHaveProperty('paymentIntentId');
    expect(view.contact).toEqual({ firstName: 'Anna', familyName: 'Muster', street: 'Bahnhofstrasse 1', postcode: '8001', city: 'Zürich', email: 'buyer@example.ch' });
  });

  it('lists stale pending orders, admin filters, shipping and the to-ship count', async () => {
    const a = await variant({ stock: 9, slug: 'a' });
    const p1 = await order([{ variantId: a.id, qty: 1 }]);
    const p2 = await order([{ variantId: a.id, qty: 1 }], { email: 'z@example.ch' });
    await attachPayment(db, p2.order.id, 'pi_2');
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, [p2.order.id]);
    expect(await listStalePending(db)).toEqual([{ id: p2.order.id, paymentIntentId: 'pi_2' }]);

    expect(await setOrderShipped(db, p1.order.id, true)).toEqual({ status: 'not_paid' });
    await fulfilShopOrder(db, p1.order.id, 'pi_1');
    expect(await countOrdersToShip(db)).toBe(1);
    expect((await adminListOrders(db, { filter: 'to_ship' })).map(o => o.id)).toEqual([p1.order.id]);
    const s = await setOrderShipped(db, p1.order.id, true);
    expect(s.status).toBe('ok');
    expect(s.order.fulfilmentStatus).toBe('shipped');
    expect(await countOrdersToShip(db)).toBe(0);
    expect((await adminListOrders(db, { filter: 'shipped' })).map(o => o.id)).toEqual([p1.order.id]);
    expect((await adminListOrders(db, { filter: 'pending' })).map(o => o.id)).toEqual([p2.order.id]);
    expect((await adminListOrders(db, {})).length).toBe(2);
    expect((await setOrderShipped(db, p1.order.id, false)).order.fulfilmentStatus).toBe('to_process');
    expect(await setOrderShipped(db, 'missing', true)).toEqual({ status: 'not_found' });
  });
});
```

- [ ] **Step 3: Run to see it fail**

Run: `$env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; npx vitest run tests/api/shopOrders.db.test.js`
Expected: FAIL — `Failed to load url ../../api/_lib/shopOrders.js`.

- [ ] **Step 4: Implement** `api/_lib/shopOrders.js`:

```js
import { randomBytes, randomUUID, timingSafeEqual } from 'crypto';

/*
 * Orders of the main-site shop: validation, the stock hold, payment
 * bookkeeping and the admin's reads. Pure database code — Stripe and mail
 * live in shopPayments.js / shopOrderMail.js and are tied together in
 * shopCheckout.js.
 *
 * Stock is held from the moment an order is created (status pending) until it
 * is paid, or given back when the order expires or is cancelled. Variant rows
 * are always locked in id order so two checkouts cannot deadlock.
 */

export const HOLD_MINUTES = 30;
export const MAX_LINES = 20;
export const MAX_QTY = 9;
export const MAX_PENDING_PER_EMAIL = 3;
export const ORDER_FILTERS = ['to_ship', 'shipped', 'pending', 'expired', 'cancelled'];

const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POSTCODE_RE = /^\d{4}$/;
const TOKEN_RE = /^[0-9a-f]{64}$/;
const CONTACT_MAX = { email: 254, firstName: 80, familyName: 80, street: 160, postcode: 4, city: 80, phone: 40 };

const round2 = (n) => Math.round(n * 100) / 100;

// ── Validation ────────────────────────────────────────────────────────────

/** Check a checkout body: lines (merged per variant, qty capped at 9) and the contact fields. */
export function validateCheckoutInput(body) {
  const b = body || {};
  const lines = b.lines;
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_LINES) return { ok: false, error: 'invalid_lines' };
  const merged = new Map();
  for (const l of lines) {
    if (!l || typeof l !== 'object' || typeof l.variantId !== 'string' || !ID_RE.test(l.variantId)
      || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) {
      return { ok: false, error: 'invalid_lines' };
    }
    merged.set(l.variantId, Math.min(MAX_QTY, (merged.get(l.variantId) || 0) + l.qty));
  }

  const c = b.contact && typeof b.contact === 'object' ? b.contact : {};
  const contact = {};
  const fields = new Set();
  for (const [k, max] of Object.entries(CONTACT_MAX)) {
    const v = typeof c[k] === 'string' ? c[k].trim() : '';
    if (!v || v.length > max) fields.add(k);
    contact[k] = v;
  }
  if (contact.email && !EMAIL_RE.test(contact.email)) fields.add('email');
  if (contact.postcode && !POSTCODE_RE.test(contact.postcode)) fields.add('postcode');
  if (fields.size) return { ok: false, error: 'invalid_contact', fields: [...fields] };

  contact.email = contact.email.toLowerCase();
  return { ok: true, value: { lines: [...merged].map(([variantId, qty]) => ({ variantId, qty })), contact } };
}

// ── Helpers ───────────────────────────────────────────────────────────────

async function inTransaction(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Thrown inside a transaction to roll it back and answer with a status. */
class Refusal extends Error {
  constructor(result) { super(result.status); this.result = result; }
}

async function writeMove(client, variantId, delta, reason, orderId) {
  await client.query(
    'INSERT INTO shop_stock_moves (id, variant_id, delta, reason, admin_id, order_id) VALUES ($1,$2,$3,$4,NULL,$5)',
    [randomUUID(), variantId, delta, reason, orderId]);
}

/**
 * Locks the variants (id order) and takes the quantities off stock, all or
 * nothing. Checks everything before writing, so a refusal changes nothing.
 * Returns { ok: true, rows: Map(variantId → row) } or { ok: false, variantIds }.
 */
async function reserve(client, orderId, orderRef, lines, what) {
  const ids = [...new Set(lines.map(l => l.variantId))].sort();
  const r = await client.query(`
    SELECT v.id, v.stock, v.sku, v.label, v.active, v.price_chf, p.name, p.price_chf AS product_price, p.status
      FROM shop_variants v JOIN shop_products p ON p.id = v.product_id
     WHERE v.id = ANY($1::text[])
     ORDER BY v.id
       FOR UPDATE OF v`, [ids]);
  const rows = new Map(r.rows.map(x => [x.id, x]));
  const bad = lines
    .filter(l => { const v = rows.get(l.variantId); return !v || !v.active || v.status !== 'live' || v.stock < l.qty; })
    .map(l => l.variantId);
  if (bad.length) return { ok: false, variantIds: bad };
  for (const l of [...lines].sort((x, y) => (x.variantId < y.variantId ? -1 : 1))) {
    await client.query('UPDATE shop_variants SET stock = stock - $2 WHERE id = $1', [l.variantId, l.qty]);
    await writeMove(client, l.variantId, -l.qty, `Order ${orderRef} ${what}`, orderId);
  }
  return { ok: true, rows };
}

// ── Checkout ──────────────────────────────────────────────────────────────

/** Creates a pending order and holds its stock for HOLD_MINUTES, in one transaction. */
export async function createPendingOrder(pool, { lines, contact, userId = null }) {
  try {
    return await inTransaction(pool, async (c) => {
      const pend = await c.query(
        `SELECT COUNT(*)::int AS n FROM shop_orders WHERE email = $1 AND status = 'pending' AND expires_at > NOW()`,
        [contact.email]);
      if (pend.rows[0].n >= MAX_PENDING_PER_EMAIL) throw new Refusal({ status: 'too_many_pending' });

      const id = randomUUID();
      const orderRef = (await c.query(`SELECT 'ZAI-M' || nextval('shop_order_ref_seq') AS ref`)).rows[0].ref;
      const token = randomBytes(32).toString('hex');
      // The order row first, so the stock moves can name it; totals follow below.
      await c.query(`
        INSERT INTO shop_orders (id, order_ref, token, user_id, email, first_name, family_name, street,
                                 postcode, city, phone, country, subtotal_chf, shipping_chf, total_chf,
                                 status, expires_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'CH',0,0,0,'pending', NOW() + make_interval(mins => $12))`,
        [id, orderRef, token, userId, contact.email, contact.firstName, contact.familyName, contact.street,
          contact.postcode, contact.city, contact.phone, HOLD_MINUTES]);

      const res = await reserve(c, id, orderRef, lines, 'reserved');
      if (!res.ok) throw new Refusal({ status: 'unavailable', variantIds: res.variantIds });

      const priced = lines.map(l => {
        const v = res.rows.get(l.variantId);
        return { ...l, sku: v.sku, productName: v.name, label: v.label, unit: Number(v.price_chf ?? v.product_price) };
      });
      const total = round2(priced.reduce((s, l) => s + l.unit * l.qty, 0));
      if (total < 1) throw new Refusal({ status: 'invalid_total' });

      for (const l of priced) {
        await c.query(`
          INSERT INTO shop_order_lines (id, order_id, variant_id, sku, product_name, label, unit_price_chf, qty)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [randomUUID(), id, l.variantId, l.sku, l.productName, l.label, l.unit, l.qty]);
      }
      await c.query('UPDATE shop_orders SET subtotal_chf = $2, total_chf = $2 WHERE id = $1', [id, total]);
      return { status: 'ok', order: { id, orderRef, token, total, email: contact.email } };
    });
  } catch (e) {
    if (e instanceof Refusal) return e.result;
    throw e;
  }
}

export async function attachPayment(db, orderId, paymentIntentId) {
  await db.query('UPDATE shop_orders SET stripe_payment_intent = $2, updated_at = NOW() WHERE id = $1', [orderId, paymentIntentId]);
}

/** Gives a pending order's stock back and marks it expired/cancelled. False when it was not pending. */
export async function releaseOrder(pool, orderId, to) {
  if (to !== 'expired' && to !== 'cancelled') throw new Error(`releaseOrder: bad status ${to}`);
  return inTransaction(pool, async (c) => {
    const o = await c.query('SELECT order_ref, status FROM shop_orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (!o.rowCount || o.rows[0].status !== 'pending') return false;
    const lines = (await c.query(
      'SELECT variant_id, qty FROM shop_order_lines WHERE order_id = $1 ORDER BY variant_id', [orderId])).rows;
    for (const l of lines) {
      await c.query('UPDATE shop_variants SET stock = stock + $2 WHERE id = $1', [l.variant_id, l.qty]);
      await writeMove(c, l.variant_id, l.qty, `Order ${o.rows[0].order_ref} released (${to})`, orderId);
    }
    await c.query('UPDATE shop_orders SET status = $2, updated_at = NOW() WHERE id = $1', [orderId, to]);
    return true;
  });
}

/**
 * Marks an order paid. Idempotent. An order that had already been released
 * (paid just as its hold ran out) takes its stock again; when that stock is
 * gone it is still paid, with stock_conflict set for the team.
 */
export async function fulfilShopOrder(pool, orderId, paymentIntentId) {
  return inTransaction(pool, async (c) => {
    const o = (await c.query('SELECT order_ref, status FROM shop_orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) return { status: 'not_found' };
    if (o.status === 'paid') return { status: 'already' };
    let conflict = false;
    if (o.status !== 'pending') {
      const lines = (await c.query(
        'SELECT variant_id AS "variantId", qty FROM shop_order_lines WHERE order_id = $1', [orderId])).rows;
      const r = await reserve(c, orderId, o.order_ref, lines, 'reserved again (paid after expiry)');
      conflict = !r.ok;
    }
    await c.query(`
      UPDATE shop_orders
         SET status = 'paid', paid_at = NOW(), stock_conflict = $3, updated_at = NOW(),
             stripe_payment_intent = COALESCE($2, stripe_payment_intent)
       WHERE id = $1`, [orderId, paymentIntentId || null, conflict]);
    return { status: 'paid', conflict };
  });
}

// ── Reads ─────────────────────────────────────────────────────────────────

const ORDER_COLUMNS = `o.id, o.order_ref AS "orderRef", o.token, o.user_id AS "userId", o.email,
  o.first_name AS "firstName", o.family_name AS "familyName", o.street, o.postcode, o.city, o.phone,
  o.country, o.subtotal_chf AS subtotal, o.shipping_chf AS shipping, o.total_chf AS total, o.status,
  o.fulfilment_status AS "fulfilmentStatus", o.stock_conflict AS "stockConflict",
  o.stripe_payment_intent AS "paymentIntentId", o.expires_at AS "expiresAt", o.paid_at AS "paidAt",
  o.shipped_at AS "shippedAt", o.created_at AS "createdAt"`;

async function withLines(db, rows) {
  if (!rows.length) return [];
  const r = await db.query(`
    SELECT order_id, variant_id AS "variantId", sku, product_name AS "productName", label,
           unit_price_chf AS "unitPrice", qty
      FROM shop_order_lines WHERE order_id = ANY($1::text[]) ORDER BY product_name, label`,
    [rows.map(o => o.id)]);
  const byOrder = new Map();
  for (const { order_id, ...l } of r.rows) {
    if (!byOrder.has(order_id)) byOrder.set(order_id, []);
    byOrder.get(order_id).push({ ...l, unitPrice: Number(l.unitPrice) });
  }
  return rows.map(o => ({
    ...o, subtotal: Number(o.subtotal), shipping: Number(o.shipping), total: Number(o.total),
    lines: byOrder.get(o.id) || [],
  }));
}

export async function getOrder(db, id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return null;
  const r = await db.query(`SELECT ${ORDER_COLUMNS} FROM shop_orders o WHERE o.id = $1`, [id]);
  return (await withLines(db, r.rows))[0] || null;
}

/** What the buyer's own pages may show: no token, no payment id, no phone. */
export function buyerView(o) {
  return {
    id: o.id, orderRef: o.orderRef, status: o.status, total: o.total, shipping: o.shipping,
    lines: o.lines.map(({ productName, label, unitPrice, qty }) => ({ productName, label, unitPrice, qty })),
    contact: { firstName: o.firstName, familyName: o.familyName, street: o.street, postcode: o.postcode, city: o.city, email: o.email },
  };
}

export async function getOrderForBuyer(db, id, token) {
  if (typeof token !== 'string' || !TOKEN_RE.test(token)) return null;
  const o = await getOrder(db, id);
  if (!o || !timingSafeEqual(Buffer.from(o.token, 'hex'), Buffer.from(token, 'hex'))) return null;
  return o;
}

export async function listStalePending(db, limit = 100) {
  const r = await db.query(`
    SELECT id, stripe_payment_intent AS "paymentIntentId" FROM shop_orders
     WHERE status = 'pending' AND expires_at <= NOW() ORDER BY expires_at LIMIT $1`, [limit]);
  return r.rows;
}

// ── Admin ─────────────────────────────────────────────────────────────────

const FILTER_SQL = {
  to_ship: `o.status = 'paid' AND o.fulfilment_status = 'to_process'`,
  shipped: `o.status = 'paid' AND o.fulfilment_status = 'shipped'`,
  pending: `o.status = 'pending'`,
  expired: `o.status = 'expired'`,
  cancelled: `o.status = 'cancelled'`,
};

export async function adminListOrders(db, { filter } = {}) {
  const where = FILTER_SQL[filter] ? `WHERE ${FILTER_SQL[filter]}` : '';
  const r = await db.query(`SELECT ${ORDER_COLUMNS} FROM shop_orders o ${where} ORDER BY o.created_at DESC LIMIT 500`);
  return (await withLines(db, r.rows)).map(({ token, ...o }) => o);
}

export async function setOrderShipped(db, id, shipped) {
  const r = await db.query(`
    UPDATE shop_orders
       SET fulfilment_status = $2, shipped_at = CASE WHEN $2 = 'shipped' THEN NOW() ELSE NULL END, updated_at = NOW()
     WHERE id = $1 AND status = 'paid'
     RETURNING id, order_ref AS "orderRef", fulfilment_status AS "fulfilmentStatus", shipped_at AS "shippedAt"`,
    [id, shipped ? 'shipped' : 'to_process']);
  if (r.rowCount) return { status: 'ok', order: r.rows[0] };
  const exists = await db.query('SELECT 1 FROM shop_orders WHERE id = $1', [id]);
  return exists.rowCount ? { status: 'not_paid' } : { status: 'not_found' };
}

export async function countOrdersToShip(db) {
  const r = await db.query(`SELECT COUNT(*)::int AS n FROM shop_orders WHERE status = 'paid' AND fulfilment_status = 'to_process'`);
  return r.rows[0].n;
}
```

- [ ] **Step 5: Run the tests** — same command. Expected: PASS. Then run the whole API suite (`npx vitest run tests/api`) — all previous tests (129) still pass; fix `beforeEach` cleanups in `tests/api/shop.db.test.js` / `shopRoutes.test.js` / `seedShop.test.js` if a `DELETE FROM shop_variants` now fails on the order-lines foreign key (add `DELETE FROM shop_order_lines; DELETE FROM shop_orders;` first).

- [ ] **Step 6: Commit** — `git add api/db.js api/_lib/shopOrders.js tests/api/` then commit "Add main-site orders with a stock hold".

---

### Task 2: Stripe adapter, order mails and checkout orchestration

**Files:**
- Create: `api/_lib/shopPayments.js`, `api/_lib/shopOrderMail.js`, `api/_lib/shopCheckout.js`
- Test: `tests/api/shopCheckout.db.test.js`

**Interfaces:**
- Consumes (Task 1): `createPendingOrder`, `attachPayment`, `releaseOrder`, `fulfilShopOrder`, `getOrder`, `getOrderForBuyer`, `buyerView`, `listStalePending`. From `api/_lib/stripe.js`: `getStripe`, `chargeContext`, `applyChargeRouting`, `onPaymentAccount`. From `api/_lib/mailer.js`: `notifyMember`, `notifyOrder`, `SALES_COPY_TO`. From `api/_lib/shop.js`: `notifyMain`. From `api/db.js`: `getPool`, `shopTablesReady`.
- Produces:
  - `shopPayments.js`: `stripePayments = { create(order) → { id, clientSecret, stripeAccount }, status(piId) → string, cancel(piId) → 'cancelled' | 'succeeded' | 'gone' }`. `order` is `{ id, orderRef, total, email }`.
  - `shopOrderMail.js`: `sendShopOrderMails(order: Order) → void` (fire and forget).
  - `shopCheckout.js`:
    - `startCheckout(pool, { lines, contact }, userId, payments = stripePayments) → { status: 'ok', data: { orderId, orderRef, token, total, clientSecret, stripeAccount } } | { status: 'unavailable', variantIds } | { status: 'too_many_pending' } | { status: 'invalid_total' } | { status: 'payment_unavailable' }`
    - `confirmOrder(pool, id, token, payments = stripePayments) → buyerView | null`
    - `markPaid(pool, orderId, paymentIntentId) → result of fulfilShopOrder` (sends mails + refreshes the main site when it newly became paid)
    - `onPaymentSucceeded(pool, paymentIntent) → boolean` (true when it was a shop order)
    - `expireStaleOrders(pool, payments = stripePayments) → { released, paid, skipped }`
    - `sweepIfReady() → Promise<void>` (no-op until `shopTablesReady()`; never throws)

- [ ] **Step 1: Write the failing tests** — `tests/api/shopCheckout.db.test.js`:

```js
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from './testDb.js';

vi.mock('../../api/_lib/shopOrderMail.js', () => ({ sendShopOrderMails: vi.fn() }));

const url = testDatabaseUrl();
if (url) process.env.DATABASE_URL = url;

const { getPool, initDB } = await import('../../api/db.js');
const { createProduct, createVariant } = await import('../../api/_lib/shop.js');
const { getOrder, releaseOrder } = await import('../../api/_lib/shopOrders.js');
const { startCheckout, confirmOrder, onPaymentSucceeded, expireStaleOrders } = await import('../../api/_lib/shopCheckout.js');
const { sendShopOrderMails } = await import('../../api/_lib/shopOrderMail.js');

const contact = { email: 'b@example.ch', firstName: 'Anna', familyName: 'Muster', street: 'Weg 1', postcode: '3000', city: 'Bern', phone: '079' };

function fakePayments(over = {}) {
  return {
    create: vi.fn(async (o) => ({ id: `pi_${o.orderRef}`, clientSecret: `secret_${o.orderRef}`, stripeAccount: null })),
    status: vi.fn(async () => 'requires_payment_method'),
    cancel: vi.fn(async () => 'cancelled'),
    ...over,
  };
}

describe.skipIf(!url)('checkout orchestration', () => {
  let db; let v;
  beforeAll(async () => { await initDB(); db = getPool(); }, 60_000);
  beforeEach(async () => {
    vi.mocked(sendShopOrderMails).mockClear();
    for (const t of ['shop_order_lines', 'shop_orders', 'shop_stock_moves', 'shop_variants', 'shop_products']) await db.query(`DELETE FROM ${t}`);
    const p = await createProduct(db, { slug: 'c', grp: 'ski', name: 'C', status: 'live', priceChf: 500 });
    v = await createVariant(db, p.id, { sku: 'C-1', label: '—' });
    await db.query('UPDATE shop_variants SET stock = 2 WHERE id = $1', [v.id]);
  });
  afterAll(async () => { if (db) await db.end(); });
  const stock = async () => (await db.query('SELECT stock FROM shop_variants WHERE id = $1', [v.id])).rows[0].stock;
  const start = (payments, userId = null) => startCheckout(db, { lines: [{ variantId: v.id, qty: 1 }], contact }, userId, payments);

  it('creates the order and its payment, and returns what the page needs', async () => {
    const pay = fakePayments();
    const r = await start(pay, 'member-1');
    expect(r.status).toBe('ok');
    expect(r.data).toMatchObject({ orderRef: expect.stringMatching(/^ZAI-M/), total: 500, clientSecret: expect.stringMatching(/^secret_/), stripeAccount: null });
    expect(pay.create).toHaveBeenCalledWith(expect.objectContaining({ id: r.data.orderId, total: 500, email: 'b@example.ch' }));
    const o = await getOrder(db, r.data.orderId);
    expect(o).toMatchObject({ status: 'pending', userId: 'member-1', paymentIntentId: expect.stringMatching(/^pi_/) });
  });

  it('gives the stock back and cancels the order when Stripe fails', async () => {
    const pay = fakePayments({ create: vi.fn(async () => { throw new Error('stripe down'); }) });
    expect(await start(pay)).toEqual({ status: 'payment_unavailable' });
    expect(await stock()).toBe(2);
    expect((await db.query(`SELECT status FROM shop_orders`)).rows).toEqual([{ status: 'cancelled' }]);
  });

  it('passes refusals through without calling Stripe', async () => {
    await db.query('UPDATE shop_variants SET stock = 0 WHERE id = $1', [v.id]);
    const pay = fakePayments();
    expect(await start(pay)).toEqual({ status: 'unavailable', variantIds: [v.id] });
    expect(pay.create).not.toHaveBeenCalled();
  });

  it('confirm: marks paid when Stripe says succeeded, mails once, and needs the token', async () => {
    const pay = fakePayments({ status: vi.fn(async () => 'succeeded') });
    const r = await start(pay);
    expect(await confirmOrder(db, r.data.orderId, 'f'.repeat(64), pay)).toBeNull();
    const view = await confirmOrder(db, r.data.orderId, r.data.token, pay);
    expect(view.status).toBe('paid');
    expect(view).not.toHaveProperty('token');
    await confirmOrder(db, r.data.orderId, r.data.token, pay);
    expect(sendShopOrderMails).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendShopOrderMails).mock.calls[0][0]).toMatchObject({ id: r.data.orderId, status: 'paid' });
  });

  it('confirm: leaves a pending order pending while Stripe has no payment yet', async () => {
    const pay = fakePayments();
    const r = await start(pay);
    expect((await confirmOrder(db, r.data.orderId, r.data.token, pay)).status).toBe('pending');
    expect(sendShopOrderMails).not.toHaveBeenCalled();
  });

  it('webhook: fulfils a shop payment once and ignores other payments', async () => {
    const r = await start(fakePayments());
    const pi = { id: 'pi_x', metadata: { shopOrderId: r.data.orderId } };
    expect(await onPaymentSucceeded(db, pi)).toBe(true);
    expect(await onPaymentSucceeded(db, pi)).toBe(true);
    expect(sendShopOrderMails).toHaveBeenCalledTimes(1);
    expect((await getOrder(db, r.data.orderId)).paymentIntentId).toBe('pi_x');
    expect(await onPaymentSucceeded(db, { id: 'pi_y', metadata: { redemptionId: 'r' } })).toBe(false);
  });

  it('sweep: releases expired holds after cancelling the payment', async () => {
    const pay = fakePayments();
    const r = await start(pay);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    expect(await expireStaleOrders(db, pay)).toEqual({ released: 1, paid: 0, skipped: 0 });
    expect(pay.cancel).toHaveBeenCalledWith(`pi_${r.data.orderRef}`);
    expect(await stock()).toBe(2);
    expect((await getOrder(db, r.data.orderId)).status).toBe('expired');
  });

  it('sweep: fulfils instead when Stripe says the payment already succeeded', async () => {
    const pay = fakePayments({ cancel: vi.fn(async () => 'succeeded') });
    const r = await start(pay);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    expect(await expireStaleOrders(db, pay)).toEqual({ released: 0, paid: 1, skipped: 0 });
    expect((await getOrder(db, r.data.orderId)).status).toBe('paid');
    expect(await stock()).toBe(1);
    expect(sendShopOrderMails).toHaveBeenCalledTimes(1);
  });

  it('sweep: keeps the hold when Stripe cannot be asked, to retry next time', async () => {
    const pay = fakePayments({ cancel: vi.fn(async () => { throw new Error('timeout'); }) });
    const r = await start(pay);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    expect(await expireStaleOrders(db, pay)).toEqual({ released: 0, paid: 0, skipped: 1 });
    expect((await getOrder(db, r.data.orderId)).status).toBe('pending');
  });

  it('a payment that lands after the hold was released still becomes paid', async () => {
    const r = await start(fakePayments());
    await releaseOrder(db, r.data.orderId, 'expired');
    await onPaymentSucceeded(db, { id: 'pi_late', metadata: { shopOrderId: r.data.orderId } });
    expect((await getOrder(db, r.data.orderId))).toMatchObject({ status: 'paid', stockConflict: false });
    expect(await stock()).toBe(1);
  });
});
```

- [ ] **Step 2: Run to see it fail** — `npx vitest run tests/api/shopCheckout.db.test.js` (with `TEST_DATABASE_URL`). Expected: FAIL — module `shopCheckout.js` not found.

- [ ] **Step 3: Implement** `api/_lib/shopPayments.js`:

```js
import { getStripe, chargeContext, applyChargeRouting, onPaymentAccount } from './stripe.js';

/*
 * Stripe for main-site orders: the same account routing and fee as the club's
 * purchases (see stripe.js). Kept behind three small functions so the order
 * logic can be tested with a fake.
 */

const feePercent = () => parseFloat(process.env.PLATFORM_FEE_PERCENT || '5');

export const stripePayments = {
  /** A PaymentIntent for the order's total; idempotent per order. */
  async create(order) {
    const stripe = await getStripe();
    const amount = Math.round(order.total * 100);
    const cfg = {
      amount,
      currency: 'chf',
      // Card, Apple Pay, Google Pay; nothing that leaves the page (as on the club).
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      receipt_email: order.email,
      description: `zai order ${order.orderRef}`,
      metadata: { shopOrderId: order.id, orderRef: order.orderRef },
    };
    applyChargeRouting(cfg, amount, feePercent());
    const ctx = chargeContext();
    const pi = await stripe.paymentIntents.create(cfg, { ...(ctx || {}), idempotencyKey: `shop-order-${order.id}` });
    return { id: pi.id, clientSecret: pi.client_secret, stripeAccount: ctx?.stripeAccount || null };
  },

  async status(paymentIntentId) {
    const stripe = await getStripe();
    const pi = await onPaymentAccount(o => stripe.paymentIntents.retrieve(paymentIntentId, {}, o));
    return pi.status;
  },

  /**
   * Cancels an unpaid PaymentIntent so it can no longer be paid. Answers
   * 'succeeded' when it was paid in the meantime; 'gone' when Stripe does not
   * know it. Anything else (processing, network) throws, and the caller retries later.
   */
  async cancel(paymentIntentId) {
    const stripe = await getStripe();
    try {
      await onPaymentAccount(o => stripe.paymentIntents.cancel(paymentIntentId, {}, o));
      return 'cancelled';
    } catch (e) {
      if (e?.code === 'resource_missing') return 'gone';
      if (e?.code !== 'payment_intent_unexpected_state') throw e;
      const pi = await onPaymentAccount(o => stripe.paymentIntents.retrieve(paymentIntentId, {}, o));
      if (pi.status === 'succeeded') return 'succeeded';
      if (pi.status === 'canceled') return 'cancelled';
      throw e;
    }
  },
};
```

`api/_lib/shopOrderMail.js`:

```js
import { notifyMember, notifyOrder, SALES_COPY_TO } from './mailer.js';

/*
 * Mails for a paid main-site order: a confirmation to the buyer and the order
 * to the zai team (same inbox and copy list as club sales). Fire and forget —
 * mail never decides whether an order is paid.
 */

const chf = (n) => `CHF ${Number(n || 0).toFixed(2)}`;
const variant = (label) => (label && label !== '—' ? ` (${label})` : '');

export function sendShopOrderMails(o) {
  const lineRows = o.lines.map(l => [`${l.qty} × ${l.productName}${variant(l.label)}`, chf(l.unitPrice * l.qty)]);
  const name = `${o.firstName} ${o.familyName}`;
  const address = [name, o.street, `${o.postcode} ${o.city}`, 'Switzerland'].join(', ');

  notifyMember({
    to: o.email,
    subject: `Your zai order ${o.orderRef}`,
    title: 'Thank you for your order',
    greeting: `Hello ${o.firstName},`,
    rows: [['Order', o.orderRef], ...lineRows, ['Delivery', 'Free'], ['Total', chf(o.total)], ['Delivery address', address]],
    footNote: 'We will let you know when your order ships. Questions: info@zai.ch',
  }).catch(() => {});

  notifyOrder({
    subject: `${o.stockConflict ? '[STOCK CONFLICT] ' : ''}New main-site order ${o.orderRef}`,
    cc: SALES_COPY_TO,
    title: o.stockConflict ? 'Paid order — stock conflict, check before shipping' : 'A main-site order was paid',
    rows: [
      ['Order', o.orderRef], ...lineRows, ['Total', chf(o.total)],
      ['Buyer', name], ['Email', o.email], ['Delivery address', address], ['Phone', o.phone],
      ['Stripe payment', o.paymentIntentId || '—'],
    ],
  }).catch(() => {});
}
```

`api/_lib/shopCheckout.js`:

```js
import { getPool, shopTablesReady } from '../db.js';
import { notifyMain } from './shop.js';
import { stripePayments } from './shopPayments.js';
import { sendShopOrderMails } from './shopOrderMail.js';
import {
  createPendingOrder, attachPayment, releaseOrder, fulfilShopOrder, getOrder, getOrderForBuyer,
  buyerView, listStalePending,
} from './shopOrders.js';

/*
 * The checkout's moving parts in one place: order + stock hold, Stripe, the
 * paid transition (from the buyer's confirm call, the webhook or the sweep —
 * all idempotent), mails and the main-site refresh.
 */

const refreshMain = () => { notifyMain(['/']).catch(() => {}); };

export async function startCheckout(pool, { lines, contact }, userId, payments = stripePayments) {
  await expireStaleOrders(pool, payments).catch(e => console.error('[shop] sweep before checkout failed:', e.message));
  const r = await createPendingOrder(pool, { lines, contact, userId });
  if (r.status !== 'ok') return r;
  const { order } = r;
  try {
    const p = await payments.create(order);
    await attachPayment(pool, order.id, p.id);
    refreshMain();   // stock went down
    return {
      status: 'ok',
      data: { orderId: order.id, orderRef: order.orderRef, token: order.token, total: order.total,
        clientSecret: p.clientSecret, stripeAccount: p.stripeAccount },
    };
  } catch (e) {
    console.error(`[shop] payment could not start for ${order.orderRef}:`, e.message);
    await releaseOrder(pool, order.id, 'cancelled');
    return { status: 'payment_unavailable' };
  }
}

/** Paid transition + its side effects, only when the order newly became paid. */
export async function markPaid(pool, orderId, paymentIntentId) {
  const f = await fulfilShopOrder(pool, orderId, paymentIntentId);
  if (f.status === 'paid') {
    const o = await getOrder(pool, orderId);
    if (o) sendShopOrderMails(o);
    refreshMain();
  }
  return f;
}

/** The buyer's done page: asks Stripe when the order is not paid yet. */
export async function confirmOrder(pool, id, token, payments = stripePayments) {
  const o = await getOrderForBuyer(pool, id, token);
  if (!o) return null;
  if (o.status !== 'paid' && o.paymentIntentId) {
    const status = await payments.status(o.paymentIntentId);
    if (status === 'succeeded') await markPaid(pool, o.id, o.paymentIntentId);
  }
  return buyerView(await getOrder(pool, id));
}

/** Webhook: payment_intent.succeeded. False when the payment is not a shop order. */
export async function onPaymentSucceeded(pool, pi) {
  const id = pi?.metadata?.shopOrderId;
  if (!id) return false;
  await markPaid(pool, id, pi.id);
  return true;
}

/** Gives back the stock of holds that ran out; pays the ones Stripe says were paid. */
export async function expireStaleOrders(pool, payments = stripePayments) {
  const out = { released: 0, paid: 0, skipped: 0 };
  for (const o of await listStalePending(pool)) {
    let outcome = 'none';
    if (o.paymentIntentId) {
      try { outcome = await payments.cancel(o.paymentIntentId); }
      catch (e) {
        console.error(`[shop] could not cancel payment ${o.paymentIntentId}; keeping the hold:`, e.message);
        out.skipped++;
        continue;
      }
    }
    if (outcome === 'succeeded') {
      if ((await markPaid(pool, o.id, o.paymentIntentId)).status === 'paid') out.paid++;
    } else if (await releaseOrder(pool, o.id, 'expired')) {
      out.released++;
    }
  }
  if (out.released) refreshMain();
  return out;
}

/** For server.js's timer: quiet until the shop tables exist; never throws. */
export async function sweepIfReady() {
  if (!shopTablesReady()) return;
  try {
    const r = await expireStaleOrders(getPool());
    if (r.released || r.paid || r.skipped) console.log('[shop] sweep:', JSON.stringify(r));
  } catch (e) {
    console.error('[shop] sweep failed:', e.message);
  }
}
```

- [ ] **Step 4: Run the tests** — expected PASS; then the whole `tests/api` suite passes.

- [ ] **Step 5: Commit** — "Take main-site payments through Stripe and release unpaid holds".

---

### Task 3: Checkout routes, webhook, admin order routes and the sweep timer

**Files:**
- Modify: `api/shop/[...path].js`, `api/store/[...path].js`, `server.js`
- Test: `tests/api/shopCheckoutRoutes.test.js`

**Interfaces:**
- Consumes (Tasks 1–2): `validateCheckoutInput`, `adminListOrders`, `setOrderShipped`, `countOrdersToShip`, `ORDER_FILTERS`, `getOrderForBuyer`, `buyerView`, `startCheckout`, `confirmOrder`, `expireStaleOrders`, `onPaymentSucceeded`, `sweepIfReady`.
- Produces (HTTP, all `{ success, data | error }`):
  - `POST /api/shop/checkout` body `{ lines, contact }` → 200 `data: { orderId, orderRef, token, total, clientSecret, stripeAccount }`; 400 `invalid_lines`; 400 `{ error: 'invalid_contact', fields }`; 409 `{ error: 'unavailable', variantIds }`; 409 `too_many_pending`; 400 `invalid_total`; 502 `payment_unavailable`. Optional `Authorization: Bearer <club JWT>` links `user_id`; a bad token is ignored. `Cache-Control: no-store`.
  - `POST /api/shop/orders/:id/confirm` body `{ token }` → 200 buyer view; 404 `not_found`.
  - `GET /api/shop/orders/:id?t=<token>` → 200 buyer view (no Stripe call); 404.
  - `GET /api/shop/admin/orders?filter=` → admin list (sweep runs first; sweep errors are logged, not fatal); 400 `invalid_filter`.
  - `POST /api/shop/admin/orders/:id/ship` body `{ shipped: boolean }` → 200 `{ id, orderRef, fulfilmentStatus, shippedAt }`; 404; 409 `not_paid`.
  - `GET /api/store/admin/orders/pending-count` → count now includes paid-not-shipped shop orders.

- [ ] **Step 1: Write the failing route tests** — `tests/api/shopCheckoutRoutes.test.js` (same `call()` harness as `tests/api/shopRoutes.test.js`; copy its `call` function verbatim):

```js
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { testDatabaseUrl } from './testDb.js';

const fake = vi.hoisted(() => ({
  create: vi.fn(), status: vi.fn(), cancel: vi.fn(),
}));
vi.mock('../../api/_lib/shopPayments.js', () => ({ stripePayments: fake }));
vi.mock('../../api/_lib/shopOrderMail.js', () => ({ sendShopOrderMails: vi.fn() }));

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-shop-checkout-routes-0123456789abcdef01234567';
let handler; let getPool;
const admin = () => jwt.sign({ userId: 'test-checkout-admin' }, SECRET);
const member = () => jwt.sign({ userId: 'test-checkout-member' }, SECRET);

function call(method, path, { token, body } = {}) {
  return new Promise((resolve, reject) => {
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      status(code) { this.statusCode = code; return this; },
      json(payload) { resolve({ status: this.statusCode, body: payload, headers }); return this; },
      end() { resolve({ status: this.statusCode, headers }); return this; },
    };
    const req = {
      method, url: path, query: {},
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: method === 'GET' ? undefined : (body ?? {}),
    };
    handler(req, res).catch(reject);
  });
}

const contact = { email: 'r@example.ch', firstName: 'Ria', familyName: 'Test', street: 'Gasse 2', postcode: '6000', city: 'Luzern', phone: '079 111' };

describe.skipIf(!url)('checkout routes', () => {
  let v;
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;
    ({ default: handler } = await import('../../api/shop/[...path].js'));
    ({ getPool } = await import('../../api/db.js'));
    await call('GET', '/api/shop/products');
  }, 60_000);
  beforeEach(async () => {
    const db = getPool();
    for (const t of ['shop_order_lines', 'shop_orders', 'shop_stock_moves', 'shop_variants', 'shop_products']) await db.query(`DELETE FROM ${t}`);
    await db.query(`INSERT INTO user_roles (user_id, role) VALUES ('test-checkout-admin','admin') ON CONFLICT (user_id) DO UPDATE SET role='admin'`);
    const { createProduct, createVariant } = await import('../../api/_lib/shop.js');
    const p = await createProduct(db, { slug: 'r', grp: 'acc', name: 'R', status: 'live', priceChf: 80 });
    v = await createVariant(db, p.id, { sku: 'R-1', label: '—' });
    await db.query('UPDATE shop_variants SET stock = 1 WHERE id = $1', [v.id]);
    fake.create.mockReset().mockImplementation(async (o) => ({ id: `pi_${o.orderRef}`, clientSecret: 'cs_test', stripeAccount: null }));
    fake.status.mockReset().mockResolvedValue('succeeded');
    fake.cancel.mockReset().mockResolvedValue('cancelled');
  });
  afterAll(async () => {
    if (!getPool) return;
    await getPool().query(`DELETE FROM user_roles WHERE user_id = 'test-checkout-admin'`);
    await getPool().end();
  });
  const checkout = (opts = {}) => call('POST', '/api/shop/checkout', { body: { lines: [{ variantId: v.id, qty: 1 }], contact }, ...opts });

  it('starts a checkout and never caches it', async () => {
    const r = await checkout();
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.data).toMatchObject({ total: 80, clientSecret: 'cs_test', orderRef: expect.stringMatching(/^ZAI-M/) });
  });

  it('links a signed-in member and ignores a bad token', async () => {
    const a = await checkout({ token: member() });
    const b = await call('POST', '/api/shop/checkout', { token: 'garbage', body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, email: 'x@example.ch' } } });
    const rows = (await getPool().query('SELECT id, user_id FROM shop_orders')).rows;
    expect(rows.find(o => o.id === a.body.data.orderId).user_id).toBe('test-checkout-member');
    expect(b.status).toBe(409);   // only one unit: the second is refused, but as a guest, not 401
    expect(b.body.error).toBe('unavailable');
  });

  it('answers validation, stock and payment failures with codes', async () => {
    expect((await call('POST', '/api/shop/checkout', { body: { lines: [], contact } })).body.error).toBe('invalid_lines');
    const bad = await call('POST', '/api/shop/checkout', { body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, postcode: 'x' } } });
    expect(bad.status).toBe(400);
    expect(bad.body).toMatchObject({ error: 'invalid_contact', fields: ['postcode'] });
    fake.create.mockRejectedValueOnce(new Error('down'));
    expect((await checkout()).status).toBe(502);
    const ok = await checkout();
    expect(ok.status).toBe(200);
    const sold = await checkout({ body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, email: 'y@example.ch' } } });
    expect(sold.status).toBe(409);
    expect(sold.body.variantIds).toEqual([v.id]);
  });

  it('confirms and reads an order only with its token', async () => {
    const { orderId, token } = (await checkout()).body.data;
    expect((await call('POST', `/api/shop/orders/${orderId}/confirm`, { body: { token: 'a'.repeat(64) } })).status).toBe(404);
    const c = await call('POST', `/api/shop/orders/${orderId}/confirm`, { body: { token } });
    expect(c.status).toBe(200);
    expect(c.body.data.status).toBe('paid');
    const g = await call('GET', `/api/shop/orders/${orderId}?t=${token}`);
    expect(g.body.data.orderRef).toBe(c.body.data.orderRef);
    expect(g.headers['cache-control']).toBe('no-store');
    expect((await call('GET', `/api/shop/orders/${orderId}`)).status).toBe(404);
  });

  it('lists orders for admins only, filters, and ships paid orders', async () => {
    const { orderId, token } = (await checkout()).body.data;
    expect((await call('GET', '/api/shop/admin/orders', { token: member() })).status).toBe(403);
    expect((await call('GET', '/api/shop/admin/orders?filter=bogus', { token: admin() })).status).toBe(400);
    expect((await call('POST', `/api/shop/admin/orders/${orderId}/ship`, { token: admin(), body: { shipped: true } })).status).toBe(409);
    await call('POST', `/api/shop/orders/${orderId}/confirm`, { body: { token } });
    const list = await call('GET', '/api/shop/admin/orders?filter=to_ship', { token: admin() });
    expect(list.body.data.map(o => o.id)).toEqual([orderId]);
    expect(list.body.data[0]).not.toHaveProperty('token');
    const s = await call('POST', `/api/shop/admin/orders/${orderId}/ship`, { token: admin(), body: { shipped: true } });
    expect(s.body.data.fulfilmentStatus).toBe('shipped');
    expect((await call('POST', '/api/shop/admin/orders/nope/ship', { token: admin(), body: { shipped: true } })).status).toBe(404);
  });
});
```

Also add to the existing `describe` in this file (or a second `describe.skipIf(!url)`) a webhook test against `api/store/[...path].js` is **not** required: the webhook branch is three lines calling `onPaymentSucceeded`, which Task 2 tests. Instead add this unit check at the end of the file:

```js
describe('store webhook wiring', () => {
  it('routes shop payments to onPaymentSucceeded before the deal branch', async () => {
    const src = (await import('node:fs')).readFileSync(new URL('../../api/store/[...path].js', import.meta.url), 'utf8');
    const shop = src.indexOf('metadata?.shopOrderId');
    const deal = src.indexOf("const { redemptionId, dealId, userId, pointsUsed } = pi.metadata");
    expect(shop).toBeGreaterThan(0);
    expect(shop).toBeLessThan(deal);
  });
});
```

- [ ] **Step 2: Run to see it fail** — `npx vitest run tests/api/shopCheckoutRoutes.test.js`. Expected: FAIL (404s from the router).

- [ ] **Step 3: Implement the routes** in `api/shop/[...path].js`:

Add imports:

```js
import { applyCors, authenticate } from '../middleware.js';   // already imported
import {
  validateCheckoutInput, adminListOrders, setOrderShipped, ORDER_FILTERS, getOrderForBuyer, buyerView,
} from '../_lib/shopOrders.js';
import { startCheckout, confirmOrder, expireStaleOrders } from '../_lib/shopCheckout.js';
```

Add before `handlePublic` and call it from the entry point for `segments[0] === 'checkout' || segments[0] === 'orders'` (before `handlePublic`):

```js
// ── Checkout (public, never cached) ───────────────────────────────────────

const CHECKOUT_STATUS = { unavailable: 409, too_many_pending: 409, invalid_total: 400, payment_unavailable: 502 };

async function handleCheckout(req, res, segments, method, query) {
  res.setHeader('Cache-Control', 'no-store');
  const db = getPool();

  if (segments.length === 1 && segments[0] === 'checkout' && method === 'POST') {
    const v = validateCheckoutInput(req.body);
    if (!v.ok) return res.status(400).json({ success: false, error: v.error, ...(v.fields ? { fields: v.fields } : {}) });
    // Signed-in members get the order on their account; a bad token just means guest.
    const decoded = authenticate(req);
    const userId = decoded ? (decoded.userId || decoded.sub || null) : null;
    const r = await startCheckout(db, v.value, userId);
    if (r.status === 'ok') return ok(res, r.data);
    return res.status(CHECKOUT_STATUS[r.status] || 500)
      .json({ success: false, error: r.status, ...(r.variantIds ? { variantIds: r.variantIds } : {}) });
  }

  if (segments[0] === 'orders' && segments.length === 3 && segments[2] === 'confirm' && method === 'POST') {
    const view = await confirmOrder(db, segments[1], req.body?.token);
    return view ? ok(res, view) : notFound(res);
  }

  if (segments[0] === 'orders' && segments.length === 2 && method === 'GET') {
    const o = await getOrderForBuyer(db, segments[1], query.get('t'));
    return o ? ok(res, buyerView(o)) : notFound(res);
  }

  return notFound(res);
}
```

In the entry point, replace `if (segments[0] !== 'admin') return await handlePublic(...)` with:

```js
    if (segments[0] === 'checkout' || segments[0] === 'orders') return await handleCheckout(req, res, segments, method, query);
    if (segments[0] !== 'admin') return await handlePublic(req, res, segments, method, query);
```

In `handleAdmin`, before the final `return notFound(res);`:

```js
  if (resource === 'orders') {
    if (segments.length === 1 && method === 'GET') {
      const q = new URLSearchParams(req.url.split('?')[1] || '');
      const filter = q.get('filter') || undefined;
      if (filter !== undefined && !ORDER_FILTERS.includes(filter)) return fail(res, 400, 'invalid_filter');
      // Clear out holds that ran out, so the list shows the truth.
      await expireStaleOrders(db).catch(e => console.error('[shop] sweep on admin list failed:', e.message));
      return ok(res, await adminListOrders(db, { filter }));
    }
    if (segments.length === 3 && sub === 'ship' && method === 'POST') {
      const r = await setOrderShipped(db, id, req.body?.shipped !== false);
      if (r.status === 'not_found') return notFound(res);
      if (r.status === 'not_paid') return fail(res, 409, 'not_paid');
      return ok(res, r.order);
    }
  }
```

- [ ] **Step 4: Webhook + pending count** in `api/store/[...path].js`:

Imports: add `shopTablesReady` to the `../db.js` import; add `import { onPaymentSucceeded } from '../_lib/shopCheckout.js';` and `import { countOrdersToShip } from '../_lib/shopOrders.js';`.

Inside the webhook `try {`, as the first branch (before `if (event.type === 'payment_intent.succeeded') {` of the deal flow):

```js
    // Main-site shop orders carry shopOrderId; they never reach the deal flow.
    if (event.type === 'payment_intent.succeeded' && event.data.object?.metadata?.shopOrderId) {
      if (shopTablesReady()) await onPaymentSucceeded(getPool(), event.data.object);
      return res.json({ received: true });
    }
```

In `GET /api/store/admin/orders/pending-count`, after computing the deal count:

```js
    const shopCount = shopTablesReady() ? await countOrdersToShip(getPool()) : 0;
    return res.json({ success: true, count: r.rows[0].count + shopCount });
```

- [ ] **Step 5: Sweep timer** in `server.js`, just before `app.listen(`:

```js
// Main-site shop: every 5 minutes, give back stock held by checkouts nobody
// paid (30-minute hold). Quiet until initDB has created the shop tables.
setInterval(() => {
  import('./api/_lib/shopCheckout.js').then(m => m.sweepIfReady()).catch(e => console.error('[shop] sweep load failed:', e.message));
}, 5 * 60_000).unref();
```

- [ ] **Step 6: Run** `npx vitest run tests/api` — all pass.

- [ ] **Step 7: Commit** — "Open the checkout, order and admin order routes".

---

### Task 4: Main-site checkout API routes and helpers

**Files:**
- Create: `apps/main/src/lib/checkout.ts`, `apps/main/src/lib/clubApi.ts`, `apps/main/src/app/api/checkout/route.ts`, `apps/main/src/app/api/checkout/confirm/route.ts`, `apps/main/src/app/api/checkout/order/route.ts`, `apps/main/src/app/api/checkout/prefill/route.ts`
- Test: `apps/main/tests/checkout.test.ts`

**Interfaces:**
- Consumes: club routes from Task 3; `MEMBER_COOKIE` from `@/lib/member`; `Bag`, `Fresh`, `lineState`, `ID_RE` from `@/lib/bag`.
- Produces:
  - `@/lib/checkout` (client-safe): `type Contact = { email, firstName, familyName, street, postcode, city, phone }` (all strings); `CONTACT_FIELDS: (keyof Contact)[]` in form order; `contactErrors(c: Contact): (keyof Contact)[]` (same rules as the API: required, max lengths 254/80/80/160/4/80/40, email shape, 4-digit postcode); `checkoutLines(bag: Bag, fresh: Fresh): { variantId: string; qty: number }[]` (skips unavailable lines); `type CheckoutStart = { orderId, orderRef, token, total, clientSecret, stripeAccount: string | null }`; `type BuyerOrder = { id, orderRef, status: 'pending'|'paid'|'expired'|'cancelled', total, shipping, lines: { productName, label, unitPrice, qty }[], contact: { firstName, familyName, street, postcode, city, email } }`.
  - `@/lib/clubApi` (server-only): `clubJson(path: string, init: { method: 'GET'|'POST'; body?: unknown; jwt?: string }) → Promise<{ status: number; body: any }>` — uses `process.env.ZAI_API_URL` only and throws `Error('ZAI_API_URL is not set')` when unset; 15 s timeout.
  - Next routes (all `dynamic = 'force-dynamic'`, `Cache-Control: no-store`):
    - `POST /api/checkout` body `{ lines, contact }` → forwards to `POST /api/shop/checkout` with the `zai_member` cookie as `Bearer`; passes the club's status and body through. Club unreachable → 502 `{ success: false, error: 'shop_unavailable' }`.
    - `POST /api/checkout/confirm` body `{ orderId, token }` → `POST /api/shop/orders/:id/confirm`; ids not matching `ID_RE` → 404 without calling the club.
    - `GET /api/checkout/order?id=&t=` → `GET /api/shop/orders/:id?t=`.
    - `GET /api/checkout/prefill` → signed out: `{ contact: null }`; signed in: club `GET /api/users/me` mapped to `{ contact: { email, firstName: givenName, familyName, street: address, postcode: postalCode, city, phone: phoneNumber } }` (missing → `''`); a 401 from the club → `{ contact: null }`.

- [ ] **Step 1: Write the failing tests** — `apps/main/tests/checkout.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { contactErrors, checkoutLines, type Contact } from '@/lib/checkout'
import { POST as start } from '@/app/api/checkout/route'
import { POST as confirm } from '@/app/api/checkout/confirm/route'
import { GET as prefill } from '@/app/api/checkout/prefill/route'

const API = 'http://club.test'
const good: Contact = { email: 'a@b.ch', firstName: 'A', familyName: 'B', street: 'S 1', postcode: '8000', city: 'Z', phone: '079' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const req = (url: string, init: { method?: string; body?: unknown; cookie?: string } = {}) =>
  new NextRequest(`http://localhost${url}`, {
    method: init.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...(init.cookie ? { cookie: `zai_member=${init.cookie}` } : {}) },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  })

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('ZAI_API_URL', API)
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('contactErrors', () => {
  it('accepts a complete Swiss address', () => expect(contactErrors(good)).toEqual([]))
  it('names empty, too long and malformed fields', () => {
    expect(contactErrors({ ...good, email: 'x', postcode: '123', city: ' ', phone: '1'.repeat(41) }).sort())
      .toEqual(['city', 'email', 'phone', 'postcode'])
  })
})

describe('checkoutLines', () => {
  const line = (variantId: string, qty: number) => ({ variantId, slug: 's', qty, snapshot: { name: 'n', label: '—', img: '', price: 1 } })
  it('sends ids and quantities, leaving out lines no longer available', () => {
    const fresh = { b: null, c: { slug: 's', name: 'n', label: '—', img: '', price: 1, inStock: false, low: false } }
    expect(checkoutLines([line('a', 2), line('b', 1), line('c', 1)], fresh)).toEqual([{ variantId: 'a', qty: 2 }])
  })
})

describe('POST /api/checkout', () => {
  it('forwards to the club with the member token and passes the answer through', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { orderId: 'o1' } }))
    const r = await start(req('/api/checkout', { method: 'POST', body: { lines: [{ variantId: 'v', qty: 1 }], contact: good }, cookie: 'jwt1' }))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ success: true, data: { orderId: 'o1' } })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${API}/api/shop/checkout`)
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer jwt1')
    expect(JSON.parse(init.body)).toEqual({ lines: [{ variantId: 'v', qty: 1 }], contact: good })
    expect(r.headers.get('cache-control')).toBe('no-store')
  })
  it('passes a 409 with the unavailable variants through', async () => {
    fetchMock.mockResolvedValue(json({ success: false, error: 'unavailable', variantIds: ['v'] }, 409))
    const r = await start(req('/api/checkout', { method: 'POST', body: { lines: [{ variantId: 'v', qty: 1 }], contact: good } }))
    expect(r.status).toBe(409)
    expect((await r.json()).variantIds).toEqual(['v'])
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined()
  })
  it('answers 502 when the club is unreachable or ZAI_API_URL is missing', async () => {
    fetchMock.mockRejectedValue(new Error('down'))
    expect((await start(req('/api/checkout', { method: 'POST', body: {} }))).status).toBe(502)
    vi.stubEnv('ZAI_API_URL', '')
    fetchMock.mockClear()
    expect((await start(req('/api/checkout', { method: 'POST', body: {} }))).status).toBe(502)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('POST /api/checkout/confirm', () => {
  it('refuses malformed ids without calling the club', async () => {
    const r = await confirm(req('/api/checkout/confirm', { method: 'POST', body: { orderId: '../x', token: 't' } }))
    expect(r.status).toBe(404)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('forwards the token', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { status: 'paid' } }))
    const r = await confirm(req('/api/checkout/confirm', { method: 'POST', body: { orderId: 'o-1', token: 'tok' } }))
    expect(r.status).toBe(200)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API}/api/shop/orders/o-1/confirm`)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ token: 'tok' })
  })
})

describe('GET /api/checkout/prefill', () => {
  it('is empty when signed out', async () => {
    expect(await (await prefill(req('/api/checkout/prefill'))).json()).toEqual({ contact: null })
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('maps the member profile', async () => {
    fetchMock.mockResolvedValue(json({ data: { email: 'm@zai.ch', givenName: 'Mia', familyName: 'Z', address: 'Alp 3', postalCode: '7000', city: 'Chur' } }))
    const body = await (await prefill(req('/api/checkout/prefill', { cookie: 'jwt' }))).json()
    expect(body.contact).toEqual({ email: 'm@zai.ch', firstName: 'Mia', familyName: 'Z', street: 'Alp 3', postcode: '7000', city: 'Chur', phone: '' })
  })
  it('is empty when the club says the session ended', async () => {
    fetchMock.mockResolvedValue(json({ error: 'x' }, 401))
    expect(await (await prefill(req('/api/checkout/prefill', { cookie: 'jwt' }))).json()).toEqual({ contact: null })
  })
})
```

- [ ] **Step 2: Run to see it fail** — `cd apps/main; npx vitest run tests/checkout.test.ts`. Expected: FAIL — modules missing.

- [ ] **Step 3: Implement** `apps/main/src/lib/checkout.ts`:

```ts
import { lineState, type Bag, type Fresh } from '@/lib/bag'

/* Checkout shapes and the contact rules, mirrored from the club API (api/_lib/shopOrders.js). Client-safe. */

export interface Contact {
  email: string
  firstName: string
  familyName: string
  street: string
  postcode: string
  city: string
  phone: string
}

export const CONTACT_FIELDS: (keyof Contact)[] = ['email', 'firstName', 'familyName', 'street', 'postcode', 'city', 'phone']
const MAX: Record<keyof Contact, number> = { email: 254, firstName: 80, familyName: 80, street: 160, postcode: 4, city: 80, phone: 40 }

export const EMPTY_CONTACT: Contact = { email: '', firstName: '', familyName: '', street: '', postcode: '', city: '', phone: '' }

export function contactErrors(c: Contact): (keyof Contact)[] {
  const bad = new Set<keyof Contact>()
  for (const k of CONTACT_FIELDS) {
    const v = (c[k] ?? '').trim()
    if (!v || v.length > MAX[k]) bad.add(k)
  }
  if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) bad.add('email')
  if (c.postcode.trim() && !/^\d{4}$/.test(c.postcode.trim())) bad.add('postcode')
  return [...bad]
}

export function checkoutLines(bag: Bag, fresh: Fresh): { variantId: string; qty: number }[] {
  return bag.filter((l) => !lineState(l, fresh).unavailable).map((l) => ({ variantId: l.variantId, qty: l.qty }))
}

export interface CheckoutStart {
  orderId: string
  orderRef: string
  token: string
  total: number
  clientSecret: string
  stripeAccount: string | null
}

export interface BuyerOrder {
  id: string
  orderRef: string
  status: 'pending' | 'paid' | 'expired' | 'cancelled'
  total: number
  shipping: number
  lines: { productName: string; label: string; unitPrice: number; qty: number }[]
  contact: { firstName: string; familyName: string; street: string; postcode: string; city: string; email: string }
}
```

`apps/main/src/lib/clubApi.ts`:

```ts
import 'server-only'

/*
 * Server-to-server calls to the club API for the checkout. ZAI_API_URL only:
 * never a default, so a misconfigured preview cannot place orders on the live club.
 */

export async function clubJson(path: string, init: { method: 'GET' | 'POST'; body?: unknown; jwt?: string }): Promise<{ status: number; body: any }> {
  const base = (process.env.ZAI_API_URL || '').replace(/\/+$/, '')
  if (!base) throw new Error('ZAI_API_URL is not set')
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  if (init.jwt) headers.Authorization = `Bearer ${init.jwt}`
  const res = await fetch(`${base}${path}`, {
    method: init.method,
    headers,
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  let body: any = null
  try { body = await res.json() } catch {}
  return { status: res.status, body }
}
```

`apps/main/src/app/api/checkout/route.ts`:

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { MEMBER_COOKIE } from '@/lib/member'
import { clubJson } from '@/lib/clubApi'

/* POST /api/checkout → club POST /api/shop/checkout (prices and stock are decided there). */

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function POST(req: NextRequest) {
  let body: unknown = {}
  try { body = await req.json() } catch {}
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  try {
    const r = await clubJson('/api/shop/checkout', {
      method: 'POST',
      body: { lines: b.lines, contact: b.contact },
      jwt: req.cookies.get(MEMBER_COOKIE)?.value,
    })
    return NextResponse.json(r.body ?? { success: false, error: 'shop_unavailable' }, { status: r.body ? r.status : 502, headers: NO_STORE })
  } catch (e) {
    console.error('checkout:', e instanceof Error ? e.message : 'unknown error')
    return NextResponse.json({ success: false, error: 'shop_unavailable' }, { status: 502, headers: NO_STORE })
  }
}
```

`apps/main/src/app/api/checkout/confirm/route.ts`:

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { ID_RE } from '@/lib/bag'
import { clubJson } from '@/lib/clubApi'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function POST(req: NextRequest) {
  let b: Record<string, unknown> = {}
  try { b = await req.json() } catch {}
  const id = typeof b.orderId === 'string' ? b.orderId : ''
  if (!ID_RE.test(id)) return NextResponse.json({ success: false, error: 'not_found' }, { status: 404, headers: NO_STORE })
  try {
    const r = await clubJson(`/api/shop/orders/${encodeURIComponent(id)}/confirm`, { method: 'POST', body: { token: b.token } })
    return NextResponse.json(r.body ?? { success: false, error: 'shop_unavailable' }, { status: r.body ? r.status : 502, headers: NO_STORE })
  } catch (e) {
    console.error('checkout/confirm:', e instanceof Error ? e.message : 'unknown error')
    return NextResponse.json({ success: false, error: 'shop_unavailable' }, { status: 502, headers: NO_STORE })
  }
}
```

`apps/main/src/app/api/checkout/order/route.ts`:

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { ID_RE } from '@/lib/bag'
import { clubJson } from '@/lib/clubApi'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? ''
  const t = req.nextUrl.searchParams.get('t') ?? ''
  if (!ID_RE.test(id)) return NextResponse.json({ success: false, error: 'not_found' }, { status: 404, headers: NO_STORE })
  try {
    const r = await clubJson(`/api/shop/orders/${encodeURIComponent(id)}?t=${encodeURIComponent(t)}`, { method: 'GET' })
    return NextResponse.json(r.body ?? { success: false, error: 'shop_unavailable' }, { status: r.body ? r.status : 502, headers: NO_STORE })
  } catch (e) {
    console.error('checkout/order:', e instanceof Error ? e.message : 'unknown error')
    return NextResponse.json({ success: false, error: 'shop_unavailable' }, { status: 502, headers: NO_STORE })
  }
}
```

`apps/main/src/app/api/checkout/prefill/route.ts`:

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { MEMBER_COOKIE } from '@/lib/member'
import { clubJson } from '@/lib/clubApi'

/* GET /api/checkout/prefill → the signed-in member's saved details, or { contact: null }. */

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }
const s = (v: unknown) => (typeof v === 'string' ? v : '')

export async function GET(req: NextRequest) {
  const jwt = req.cookies.get(MEMBER_COOKIE)?.value
  if (!jwt) return NextResponse.json({ contact: null }, { headers: NO_STORE })
  try {
    const r = await clubJson('/api/users/me', { method: 'GET', jwt })
    const u = r.status === 200 ? r.body?.data : null
    if (!u) return NextResponse.json({ contact: null }, { headers: NO_STORE })
    return NextResponse.json({
      contact: {
        email: s(u.email), firstName: s(u.givenName), familyName: s(u.familyName), street: s(u.address),
        postcode: s(u.postalCode), city: s(u.city), phone: s(u.phoneNumber),
      },
    }, { headers: NO_STORE })
  } catch {
    return NextResponse.json({ contact: null }, { headers: NO_STORE })
  }
}
```

- [ ] **Step 4: Run** `cd apps/main; npx vitest run` — all pass (98 earlier + new).

- [ ] **Step 5: Commit** — "Add the main site's checkout API routes".

---

### Task 5: Checkout pages, Payment Element and bag changes

**Files:**
- Modify: `apps/main/package.json` (+ root `pnpm-lock.yaml`), `apps/main/src/components/bag/BagLines.tsx`, `apps/main/src/components/bag/BagProvider.tsx`, `apps/main/tests/bagLines.test.ts` (drop the `checkoutMailto` tests)
- Create: `apps/main/src/app/checkout/page.tsx`, `apps/main/src/app/checkout/CheckoutView.tsx`, `apps/main/src/app/checkout/PayStep.tsx`, `apps/main/src/app/checkout/done/page.tsx`, `apps/main/src/app/checkout/done/DoneView.tsx`, `apps/main/src/app/checkout/checkout.css`

**Interfaces:**
- Consumes: Task 4 routes and `@/lib/checkout`; `useBag()`, `useRefreshLines()` from `BagProvider`; `formatChf`, `lineState`, `subtotal`, `variantLabel` from `@/lib/bag`.
- Produces: `/checkout`, `/checkout/done?order=<id>&t=<token>`; `useBag().clear(): void` (empties the bag).

- [ ] **Step 1: Add the Stripe packages** — in `apps/main`: `npx -y pnpm@8.15.9 add @stripe/stripe-js @stripe/react-stripe-js --filter zai-main --reporter=append-only --config.confirmModulesPurge=false` from the repo root (background, ~9 min). Use the newest versions whose peer range includes React 19; commit the lockfile. Then confirm `apps/main/Dockerfile`'s `--frozen-lockfile` install still works by running `npx -y pnpm@8.15.9 install --frozen-lockfile --filter zai-main... --reporter=append-only --config.confirmModulesPurge=false`.

- [ ] **Step 2: Bag** — in `BagProvider.tsx` add `clear: () => void` to `BagContextValue` (doc: "Empties the bag (after a paid order)."), implement `const clear = useCallback(() => setLines([]), [])`, add it to the `value` object and its dependency list. In `BagLines.tsx` delete `MAIL`, `checkoutMailto` and the `noted` state; `BagCheckout` becomes:

```tsx
/** Subtotal row plus the Checkout link (disabled while nothing in the bag can be bought). */
export function BagCheckout({ children, onNavigate }: { children?: React.ReactNode; onNavigate?: () => void }) {
  const { lines, fresh } = useBag()
  const buyable = lines.some((l) => !lineState(l, fresh).unavailable)
  return (
    <div className="bag-sum">
      <div className="bag-sum__row">
        <span className="eyebrow">Subtotal</span>
        <span className="bag-sum__total display">{formatChf(subtotal(lines, fresh))}</span>
      </div>
      <div className="bag-sum__btns">
        {children}
        {buyable ? (
          <Link href="/checkout" className="btn btn--accent" onClick={onNavigate}>Checkout</Link>
        ) : (
          <span className="btn btn--accent is-disabled" aria-disabled="true">Checkout</span>
        )}
      </div>
    </div>
  )
}
```

In `BagDrawer.tsx` pass the drawer's close function as `onNavigate` to `BagCheckout` (same function it already passes to `BagList`). Add `.btn.is-disabled { opacity: .4; pointer-events: none; }` to `bag.css` if no disabled style exists. Remove the `checkoutMailto` tests from `apps/main/tests/bagLines.test.ts`.

- [ ] **Step 3: `/checkout` server page** — `apps/main/src/app/checkout/page.tsx`:

```tsx
import type { Metadata } from 'next'
import { connection } from 'next/server'
import CheckoutView from './CheckoutView'
import './checkout.css'

export const metadata: Metadata = { title: 'Checkout — zai', robots: { index: false } }

export default async function CheckoutPage() {
  await connection() // the publishable key is read per request, not baked in at build
  return <CheckoutView publishableKey={process.env.STRIPE_PUBLISHABLE_KEY ?? ''} />
}
```

- [ ] **Step 4: `CheckoutView.tsx`** (client). Behaviour, in this order:
  1. `useRefreshLines(true)`; `const { lines, fresh, ready, refresh } = useBag()`. Not `ready` → render nothing but the page shell. Empty bag → the design's empty state (`BagEmpty`).
  2. On mount `fetch('/api/checkout/prefill')` → fill only empty fields of the form state (`EMPTY_CONTACT` start).
  3. Layout (two columns ≥ 900 px, stacked below): left `<form noValidate>` with a mono eyebrow "Delivery details", fields in `CONTACT_FIELDS` order with labels Email, First name, Family name, Street and number, Postcode, City, Phone and a read-only "Country — Switzerland" line; right a summary: each `lineState` line (image, name, `variantLabel`, qty × price), lines no longer available struck out with "Not included — no longer available", then Subtotal, "Delivery — Free", Total (all `formatChf`).
  4. **Continue to payment**: run `contactErrors`; show each error under its field (`aria-invalid`, `aria-describedby`, focus the first invalid field). Then `POST /api/checkout` with `{ lines: checkoutLines(lines, fresh), contact }`, button busy and disabled.
     - 200 → keep `start: CheckoutStart`; the form becomes read-only (with an "Edit details" link that discards `start` and goes back — the held order simply expires).
     - 409 `unavailable` → `refresh(variantIds)`, message "Some items sold out while you were choosing — they are marked below. Remove them to continue." (role="alert").
     - 409 `too_many_pending` → "You have unfinished checkouts. Please wait 30 minutes or complete one of them."
     - 400 `invalid_contact` → mark `fields`.
     - anything else / network → "Payment could not start. Nothing was charged — please try again."
  5. When `start` is set and `publishableKey` is non-empty → render `<PayStep start={start} publishableKey={publishableKey} />` under the form. Empty key → "Card payment is not configured yet." (role="alert").

- [ ] **Step 5: `PayStep.tsx`** (client):

```tsx
'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { loadStripe, type Appearance } from '@stripe/stripe-js'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { formatChf } from '@/lib/bag'
import type { CheckoutStart } from '@/lib/checkout'

// Tokens from globals.css: ink, ivory, burgundy accent, Montserrat, square corners.
const appearance: Appearance = {
  theme: 'flat',
  variables: {
    colorPrimary: '#0a0a0a', colorBackground: '#ffffff', colorText: '#0a0a0a', colorDanger: '#7A222E',
    fontFamily: 'Montserrat, system-ui, sans-serif', borderRadius: '0px', spacingUnit: '4px',
  },
  rules: { '.Input': { border: '1px solid #e0ddd6' }, '.Label': { textTransform: 'uppercase', letterSpacing: '.12em', fontSize: '11px' } },
}

export default function PayStep({ start, publishableKey }: { start: CheckoutStart; publishableKey: string }) {
  const stripePromise = useMemo(
    () => loadStripe(publishableKey, start.stripeAccount ? { stripeAccount: start.stripeAccount } : undefined),
    [publishableKey, start.stripeAccount],
  )
  return (
    <Elements stripe={stripePromise} options={{ clientSecret: start.clientSecret, appearance, fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&display=swap' }] }}>
      <PayForm start={start} />
    </Elements>
  )
}

function PayForm({ start }: { start: CheckoutStart }) {
  const stripe = useStripe()
  const elements = useElements()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const done = `/checkout/done?order=${encodeURIComponent(start.orderId)}&t=${encodeURIComponent(start.token)}`

  async function pay(e: React.FormEvent) {
    e.preventDefault()
    if (!stripe || !elements) return
    setBusy(true)
    setError(null)
    const { error: err } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}${done}` },
      redirect: 'if_required',
    })
    if (err) {
      setError(err.message ?? 'The payment did not go through. Nothing was charged.')
      setBusy(false)
      return
    }
    router.push(done)
  }

  return (
    <form className="co-pay" onSubmit={pay}>
      <p className="eyebrow">Payment — order {start.orderRef}</p>
      <PaymentElement />
      {error && <p className="co-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn--accent co-pay__btn" disabled={!stripe || busy}>
        {busy ? 'Paying…' : `Pay ${formatChf(start.total)}`}
      </button>
      <p className="co-note mono">Your items are held for 30 minutes.</p>
    </form>
  )
}
```

- [ ] **Step 6: `/checkout/done`** — `page.tsx` (server) renders `<Suspense><DoneView /></Suspense>` with `metadata = { title: 'Order — zai', robots: { index: false } }` and imports `../checkout.css`. `DoneView.tsx` (client): reads `order` and `t` with `useSearchParams()`; `POST /api/checkout/confirm { orderId, token }`:
  - `paid` → `useBag().clear()` once, then: eyebrow "Order {orderRef}", heading "Thank you.", "A confirmation is on its way to {email}.", the lines, total, delivery address, link "Continue browsing" → `/collection`.
  - `pending` → "Your payment is being confirmed…" and retry the confirm call every 2 s up to 5 times; still pending → "We are still waiting for the bank. You will get an email as soon as it is confirmed." with a "Check again" button.
  - `expired` / `cancelled` → "This checkout expired and nothing was charged." + link back to `/bag`.
  - 404 / missing params → "We could not find this order." + link to `/collection`.
  - 502 / network → "We could not reach the shop just now." + "Check again" button.

- [ ] **Step 7: Styles** — `checkout.css` with the design tokens already used in `bag.css`/`globals.css` (reuse `.btn`, `.eyebrow`, `.mono`, `.display`): `.co-grid` two columns (`minmax(0,1.2fr) minmax(0,1fr)`, gap 48px) above 900 px, one column below with the summary first; inputs 1px `var(--line)`-style borders, 0 radius, 44 px min height; `.co-error` in the burgundy accent; field error text 12 px under the input; page side gutter 16 px on phones; no horizontal scroll at 320 px.

- [ ] **Step 8: Verify** — `cd apps/main; npx vitest run` passes; `npx tsc --noEmit -p .` clean; `npx -y pnpm@8.15.9 --filter zai-main build` succeeds with `ZAI_API_URL` unset (pages go dynamic as before).

- [ ] **Step 9: Commit** — "Add the checkout and order pages with Stripe's card form".

---

### Task 6: Admin Orders view in the Shop tab

**Files:**
- Create: `apps/frontend/src/components/Admin/shop/ShopOrders.tsx`
- Modify: `apps/frontend/src/components/Admin/shop/shopAdminApi.ts`, `apps/frontend/src/components/Admin/shop/ShopManager.tsx`, `apps/frontend/src/components/Admin/shop/shopAdmin.css`, `apps/frontend/src/i18n/locales/{en,de,fr,cs,zh}.json`

**Interfaces:**
- Consumes: `GET /shop/admin/orders?filter=`, `POST /shop/admin/orders/:id/ship` (Task 3) through `apiService` (base `/api`).
- Produces in `shopAdminApi.ts`:

```ts
export type OrderFilter = 'to_ship' | 'shipped' | 'pending' | 'expired' | 'cancelled' | 'all';
export interface ShopOrderLine { variantId: string; sku: string; productName: string; label: string; unitPrice: number; qty: number }
export interface ShopOrder {
  id: string; orderRef: string; userId: string | null; email: string; firstName: string; familyName: string;
  street: string; postcode: string; city: string; phone: string; country: string;
  subtotal: number; shipping: number; total: number;
  status: 'pending' | 'paid' | 'expired' | 'cancelled'; fulfilmentStatus: 'to_process' | 'shipped';
  stockConflict: boolean; paymentIntentId: string | null;
  expiresAt: string; paidAt: string | null; shippedAt: string | null; createdAt: string;
  lines: ShopOrderLine[];
}
export async function fetchOrders(filter: OrderFilter): Promise<ShopOrder[]> {
  const q = filter === 'all' ? '' : `?filter=${filter}`;
  return unwrap(await apiService.get<ShopOrder[]>(`/shop/admin/orders${q}`), 'load failed');
}
export async function setShipped(id: string, shipped: boolean): Promise<void> {
  unwrap(await apiService.post(`/shop/admin/orders/${enc(id)}/ship`, { shipped }), 'save failed');
}
```

Also teach `describeError` the code `not_paid` → `t('adminStore.shop.orders.notPaid')`.

- [ ] **Step 1: ShopManager switch** — at the top of `ShopManager`'s `sa-scope`, a two-button segmented control (`sa-chip` style, `role="tablist"`): **Products** / **Orders** (`adminStore.shop.views.products` / `.orders`), state `view: 'products' | 'orders'` defaulting to products. `orders` renders `<ShopOrders />`; products renders everything that is there today, unchanged.

- [ ] **Step 2: `ShopOrders.tsx`** — filter chips `to_ship` (default), `shipped`, `pending`, `expired`, `cancelled`, `all`; loads `fetchOrders(filter)` on change with loading / failed (+ retry) / empty states like `ShopManager`. Each order is a card (`sa-prow`-like, wrapping): order ref (bold) + status badge (`paid` green, `pending` amber, `expired`/`cancelled` muted; plus `shipped` badge) + a red "Stock conflict — check before shipping" flag when `stockConflict`; buyer name, email (mailto), phone (tel), address `street, postcode city, Switzerland`; lines `qty × productName (label) — SKU — CHF`; total; paid time (`Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })`); `paymentIntentId` in mono; member badge when `userId`. Paid orders get **Mark shipped** (to_process) or **Undo shipped** (shipped) → `setShipped`, then reload the list quietly; errors through `describeError` in an `sa-error` line on that card. A hint under the filters: `adminStore.shop.orders.refundHint` ("Refunds and cancellations of paid orders are done in Stripe; then correct the stock on the product.").

- [ ] **Step 3: Locales** — add to all five files under `adminStore.shop`: `views.{products,orders}` and `orders.{filters.{to_ship,shipped,pending,expired,cancelled,all}, empty, loadFailed, retry, status.{pending,paid,expired,cancelled,shipped}, stockConflict, member, paidAt, total, delivery, payment, markShipped, undoShipped, notPaid, refundHint, count}` (`count` with `{{count}}` plural forms where the file uses `_one`/`_other`). English first; German, French, Czech and Chinese translated properly (no English left in them).

- [ ] **Step 4: Verify** — from `apps/frontend`: `npx tsc --noEmit -p .` clean and `npx vite build` succeeds (with `VITE_MAIN_SITE_ADMIN=true`). Check every new key exists in all five locale files with a short script (parse JSON, compare key sets under `adminStore.shop`).

- [ ] **Step 5: Commit** — "Show main-site orders in the admin's Shop tab".

---

### Task 7: Deploy notes and preview verification (controller)

**Files:**
- Modify: `docs/main-site-deploy.md`

- [ ] **Step 1: Docs** — add to `docs/main-site-deploy.md`: zai-club needs `STRIPE_SECRET_KEY` (test key on the preview), optional `STRIPE_CONNECTED_ACCOUNT_ID` / `STRIPE_DIRECT_CHARGES` (as the club), `STRIPE_WEBHOOK_SECRET` (endpoint `…/api/store/stripe/webhook`, event `payment_intent.succeeded`), `PLATFORM_FEE_PERCENT`; zai-main needs `STRIPE_PUBLISHABLE_KEY` (runtime). Mention the 5-minute sweep and the 30-minute hold. Commit "Document the checkout settings".
- [ ] **Step 2: Push** `shop-backend` to `origin` (both Dokploy apps redeploy).
- [ ] **Step 3: Owner pastes test keys** in Dokploy (zai-club: `STRIPE_SECRET_KEY`; zai-main: `STRIPE_PUBLISHABLE_KEY`) and redeploys; optionally a Stripe test webhook endpoint for the club copy URL with its secret as `STRIPE_WEBHOOK_SECRET`.
- [ ] **Step 4: Browser checks** on the zai-main preview (built-in browser): bag → checkout → validation errors → payment with `4242 4242 4242 4242` → done page shows the order and the bag is empty; declined card `4000 0000 0000 0002` shows Stripe's message and keeps the order payable; 3-D Secure card `4000 0027 6000 3184` completes after the challenge; a sold-out conflict (stock a variant to 1, hold it in one tab, try in a second) shows the conflict message; the variant's stock history shows reserved/released moves; the club copy's admin Shop → Orders lists the paid order and Mark shipped works (owner signs in, or verify the API with an admin call if the owner prefers).
- [ ] **Step 5: Ledger + memory** — record completion in the SDD ledger and update `zai-main-project.md` (checkout live on preview, test keys only).
