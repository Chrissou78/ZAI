# Main-site checkout (Stripe) — design

Date: 2026-12-02. Phase 3 of the zai main site. Follows `2026-12-01-shop-backend-design.md`
(shop tables, `adjustStock`, public shop API, admin Shop tab, `apps/main` bag).

## Goal

Visitors of the main site pay for their bag by card on the site itself. Orders land in the
shared database and in the common admin; stock is reserved while a buyer pays and released when
they walk away. Stripe is the club's: same account routing, same fee, same webhook endpoint.

## Decisions (owner, 2026-12-02)

- **Guest checkout:** anyone can buy with email + delivery address. A signed-in member gets the
  form prefilled and the order linked to their account (no points or Experience Card logic —
  that is phase 4).
- **Delivery:** Switzerland only, free (country fixed to CH; shipping amount stored as 0 so a
  fee can be added later without a schema change).
- **Fee:** the club's `PLATFORM_FEE_PERCENT` (default 5) via `applyChargeRouting()`.
- **Payment UI:** Stripe Payment Element embedded in an on-brand `/checkout` page (approach A),
  `automatic_payment_methods: { enabled: true, allow_redirects: 'never' }` like the club → card,
  Apple Pay, Google Pay; no TWINT for now.

## Buyer flow

1. Bag → **Checkout** opens `/checkout`: contact + delivery form (email, first name, family name,
   street, postcode, city, phone; country shown as Switzerland), order summary (lines, subtotal,
   "Delivery: free", total). Signed-in members: fields prefilled from `/api/member/me` + profile.
2. **Continue to payment** → main-site route `POST /api/checkout` → club API
   `POST /api/shop/checkout` (server-to-server; the member JWT from the `zai_member` cookie is
   forwarded as `Authorization` when present). Body: `{ lines: [{variantId, qty}], contact }`.
3. API, in one DB transaction: re-price every line from `shop_variants`/`shop_products` (product
   `live`, variant `active`), reserve stock for all lines (all-or-nothing), create the order
   `pending` with `expires_at = now() + 30 min`. Then create the PaymentIntent (amount = total in
   rappen, `chf`, metadata `{ shopOrderId }`, `receipt_email`), routed with
   `applyChargeRouting` + `chargeContext()`, and store its id on the order. If Stripe fails, the
   reservation is released and the order marked `cancelled` before answering 502.
   Answer: `{ orderId, orderRef, token, clientSecret, stripeAccount, total }`.
4. The page mounts the Payment Element (`stripeAccount`
   when set; the publishable key comes from the server page) styled with the design tokens (Appearance API). **Pay** → `stripe.confirmPayment`
   with `return_url = /checkout/done?order=<id>&t=<token>`, `redirect: 'if_required'`.
5. `/checkout/done` → main route → club `POST /api/shop/orders/:id/confirm` with the token: the
   API retrieves the PaymentIntent from Stripe (`onPaymentAccount`) and, if `succeeded`, runs
   `fulfilShopOrder()`. The page shows the order number, delivery address and lines, and clears
   the bag. Not yet succeeded → "payment processing" message with retry; failed → back to
   `/checkout` with the bag intact.
6. The Stripe webhook (`/api/store/stripe/webhook`, existing) gets a branch: on
   `payment_intent.succeeded` with `metadata.shopOrderId` → `fulfilShopOrder()`. Webhook and
   confirm call the same idempotent function.

### Errors shown to the buyer

- A line no longer on sale or out of stock → 409 with the offending variant ids; the page marks
  those lines and lets the buyer remove them (bag stays).
- Validation (missing field, invalid email, postcode not 4 digits) → 400 with field names.
- Stripe or API down → generic "payment could not start, nothing was charged" with retry.

## Stock reservation

- `reserveForOrder(client, orderId, lines)`: locks the variant rows `FOR UPDATE` in id order
  (no deadlocks between concurrent checkouts), rejects if any would go below 0, decrements each and
  writes one `shop_stock_moves` row per line (`reason = 'Order ZAI-M1001 reserved'`,
  `order_id` set). Runs inside the order-creation transaction.
- `releaseOrder(orderId, why)`: in a transaction, only from `pending` → `expired`/`cancelled`,
  adds the quantities back with moves `'Order ZAI-M1001 released (expired)'`.
- **Expiry sweep** `expireStaleOrders()`: pending orders past `expires_at`. For each: cancel the
  PaymentIntent on Stripe first; if Stripe reports it already succeeded, fulfil instead; otherwise
  release. Runs (a) at the start of every `POST /api/shop/checkout`, (b) on the admin orders list,
  (c) every 5 minutes from a `setInterval` in `server.js` (Dokploy runs a long-lived process).
- Paid orders never give stock back automatically; a cancellation/refund after payment is done by
  zai in the Stripe dashboard, and stock is corrected by hand in the admin (existing adjust dialog).

## Data (additive, created in `initDB()` behind the existing shop-tables guard)

`shop_orders`
| column | type | notes |
|---|---|---|
| id | TEXT PK | uuid |
| order_ref | TEXT UNIQUE NOT NULL | `'ZAI-M' \|\| nextval('shop_order_ref_seq')`, seq starts 1001 |
| token | TEXT NOT NULL | random 32 bytes hex; lets a guest open their own order |
| user_id | TEXT NULL | member, when signed in |
| email, first_name, family_name, street, postcode, city, phone | TEXT NOT NULL | |
| country | TEXT NOT NULL DEFAULT 'CH' | |
| subtotal_chf, shipping_chf, total_chf | NUMERIC(10,2) NOT NULL | shipping 0 |
| status | TEXT NOT NULL | `pending` / `paid` / `expired` / `cancelled` |
| fulfilment_status | TEXT NOT NULL DEFAULT 'to_process' | `to_process` / `shipped` |
| stripe_payment_intent | TEXT | |
| stock_conflict | BOOLEAN NOT NULL DEFAULT false | paid after expiry and the stock was gone |
| expires_at, paid_at, shipped_at, created_at, updated_at | TIMESTAMPTZ | |

`shop_order_lines`: `id, order_id FK ON DELETE CASCADE, variant_id FK, sku, product_name,
label, unit_price_chf NUMERIC(10,2), qty INT CHECK (qty BETWEEN 1 AND 9)` — a snapshot, so later
product edits do not change past orders.

`shop_stock_moves` + `order_id TEXT NULL`.

Index: `shop_orders (status, expires_at)`.

## API

Public (`api/shop/[...path].js`):
- `POST /api/shop/checkout` — as above. Optional member auth (a bad/expired token is ignored, the
  order is placed as guest). Max 20 lines, qty 1–9 (the bag's cap). At most 3 pending orders per email at a time (409 `too_many_pending`), so nobody can hold the whole stock.
- `POST /api/shop/orders/:id/confirm` `{ token }` — 404 on wrong token (no hint which part is
  wrong). Returns `{ status, orderRef, lines, contact, total }`.
- `GET /api/shop/orders/:id?t=` — same payload without touching Stripe (done page reload).

Admin (`/api/shop/admin/*`, `requireAdmin`):
- `GET /admin/orders?status=` — runs the expiry sweep, then lists newest first (500 max) with lines.
- `POST /admin/orders/:id/ship` `{ shipped: boolean }` — paid orders only.
- `GET /api/store/admin/orders/pending-count` counts paid-not-shipped **shop orders too**, so the
  admin's indicator dot covers both shops.

## Fulfilment `fulfilShopOrder(orderId, pi)`

`UPDATE shop_orders SET status='paid', paid_at=now(), stripe_payment_intent=$pi WHERE id=$1 AND
status IN ('pending','expired')` — the `expired` case covers a payment that succeeded while the
sweep was running: stock is re-reserved for it; if that fails the order is still marked paid and
`stock_conflict` is set and the team mail says **"stock conflict — check before shipping"**. Already `paid` → no-op. After the
update (not awaited): buyer confirmation mail (`notifyMember`) and team mail (`notifyOrder`, cc
`SALES_COPY_TO`, rows: order ref, lines, total, buyer, email, delivery address, phone), then
`notifyMain()` so the site's sold-out states refresh.

## Main site (`apps/main`)

- `/checkout` (client form + summary; empty bag → link back to the collection), `/checkout/done`.
- Route handlers `POST /api/checkout`, `POST /api/checkout/confirm`, `GET /api/checkout/order`
  proxy to the club API (`ZAI_API_URL`), forwarding the member JWT; they never take prices from
  the browser.
- `BagCheckout` button links to `/checkout`; the phase-1 mailto note goes.
- `@stripe/stripe-js` + `@stripe/react-stripe-js` (Payment Element); Appearance: ink/ivory,
  Montserrat, square corners.
- New env: `STRIPE_PUBLISHABLE_KEY`, read at request time by the `/checkout` server page and handed to the client (no build argument).

## Admin (club frontend)

Shop tab gets an **Orders** view next to Products: filter (to ship / shipped / pending /
expired), each order with lines, buyer, address, total, paid time, Stripe payment id;
"Mark shipped" / "Undo". Strings in the admin's 5 locales.

## Preview (Dokploy) setup

- zai-club: Stripe **test** keys only — `STRIPE_SECRET_KEY` (sk_test), and either no
  `STRIPE_CONNECTED_ACCOUNT_ID` (charges on the platform in test mode) or zai's account if it
  answers in test mode; a test webhook endpoint for the club copy with `STRIPE_WEBHOOK_SECRET`.
  The owner pastes the values.
- zai-main: `STRIPE_PUBLISHABLE_KEY` (pk_test) as a normal environment variable.
- The done-page confirm makes orders complete even without a reachable webhook.

## Testing

- API (Vitest, test DB, Stripe mocked): re-pricing ignores client prices; draft/archived/inactive
  rejected; all-or-nothing reservation; two concurrent checkouts for the last unit → one 409;
  Stripe failure releases stock; confirm with wrong token 404; fulfil idempotent (webhook +
  confirm); expiry sweep releases, and fulfils when Stripe says succeeded; paid-after-expiry
  re-reserves or flags conflict; admin ship/undo; pending-count includes shop orders; member
  token links `user_id`, bad token → guest.
- Main site: unit tests for form validation and the request it builds; build.
- Browser on Dokploy: full purchase with test card 4242…, declined card 4000 0000 0000 0002,
  3-D Secure card 4000 0027 6000 3184, sold-out conflict, order in the admin, mark shipped, stock
  moves in the variant history.

## Out of scope

TWINT and other redirect methods, delivery fees and countries outside CH, discount codes,
refunds/cancellations from the admin (done in Stripe), invoices/VAT documents, member points
and Experience Card (phase 4), live Stripe keys on the preview.
