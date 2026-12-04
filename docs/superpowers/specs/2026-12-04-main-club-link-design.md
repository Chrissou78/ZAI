# Main site → Experience Club link — design

Date: 2026-12-04. Phase 4 of the zai main site. Follows `2026-12-02-main-shop-checkout-design.md`.

## Goal

The main site sells; the Experience Club (experience.zai.ch) does the club part. Phase 4 only
points main-site buyers to the club and makes sure orders from CHF 500 ship with a physical
Experience Card. Nothing the club already does is rebuilt on the main site.

## Decisions (owner, 2026-12-04)

- Orders from CHF 500 include a **physical Experience Card** in the parcel, plus an invitation
  to the club (option C).
- The main site is the main site: no points, no account linking, no NFT minting, no member
  features on it. Buyers use the club's existing features (card activation, product claims by
  NFC/serial, points from validated claims, tiers, deals, events).

## Rule

`EXPERIENCE_CARD_MIN_CHF = 500` (one constant, club API, `api/_lib/shopOrders.js`). An order
includes the card when its `total_chf >= 500`. Derived when an order is read, no new column.
The main site has no discounts, so the total is the amount paid.

## Changes

**Club API (`api/_lib/shopOrders.js`, `api/_lib/shopOrderMail.js`)**
- Order payloads (buyer `confirm` / `GET`, admin list) carry `includesCard: boolean`.
- Buyer mail: when `includesCard`, a row `Experience Card` → `Included in your parcel`. The
  foot note for every buyer adds: "Discover the zai Experience Club, members' deals, events
  and rewards: <club URL>" (plus, with the card: "Activate your Experience Card there when it
  arrives."). Worded so it also reads right for a buyer who is already a member. Club URL = the club's existing `FRONTEND()` resolution (`PUBLIC_APP_URL` →
  `VITE_APP_URL` → `https://experience.zai.ch`), moved to a shared helper so the products API
  and the shop mail use the same one.
- Team mail: when `includesCard`, a row `Experience Card` → `Put an Experience Card in the
  parcel`, and the subject gets `[+ CARD]`.

**Main site (`apps/main/src/app/checkout/done/DoneView.tsx`, `lib/checkout`)**
- `BuyerOrder` gains `includesCard`.
- Paid view: a short club block under the order — "Discover the Experience Club" with a link
  to `NEXT_PUBLIC_CLUB_URL` (already used by the nav; read through one `clubUrl()` helper). With the card: "Your Experience Card is
  in the parcel. Activate it in the Experience Club." Same look as the existing done page.

**Admin app (`apps/admin/src/sections/main/OrdersPage.tsx`, `shopApi.ts`)**
- An "Experience Card" badge on orders with `includesCard`, so whoever packs the parcel sees it.
  Strings in the admin's locales.

## Errors

None new: `includesCard` is computed from data the order already has. Mail stays fire and
forget (and is off on the Dokploy club copy for now, owner 2026-12-04).

## Testing

- API (Vitest, test DB): `includesCard` false at 499.99, true at 500.00 and above, in confirm,
  GET and admin list; mail builder adds the card rows/subject only when included, and the club
  link for every buyer.
- Main site: done-page unit test for the club block with and without the card; build.
- Admin: badge shown only for `includesCard`; build.
- Browser on Dokploy (when payment tests are allowed): an order ≥ CHF 500 shows the card on the
  done page and in admin Orders.

## Out of scope

Points, purchase history, NFT minting or account linking for main-site orders (the club's
claim flow covers products); paying with points on the main site; tracking which card was put in
which parcel.
