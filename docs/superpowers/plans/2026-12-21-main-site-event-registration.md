# Main-site event registration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors register (and pay for paid events) from the zai main site's event window, signing in first when needed.

**Architecture:** The club API stays the single place that registers and charges; it now accepts events shown on the main site too. The main site adds member-cookie route handlers that call those club endpoints as the signed-in member, and the event window drives sign-in → register / Stripe payment.

**Tech Stack:** Node ESM + pg (club API, Vitest DB tests), Next.js 16 route handlers + React 19 + @stripe/react-stripe-js (main site, Vitest).

Spec: `docs/superpowers/specs/2026-12-21-main-site-event-registration-design.md`.

## Global Constraints

- Preview only; branch `shop-backend`; never touch the live club.
- No voucher codes on the main site; cancelling stays in the club.
- Copy: never mention NFT; no invented facts about zai.
- The preview uses zai's real Stripe keys: never make a payment while testing.
- Tests: club DB tests need `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test` (container `zai-test-pg`).

---

### Task 1: Club API accepts main-site events; main list carries prices

**Files:**
- Modify: `api/_lib/clubEvents.js` (`clubEventRow`, `addRegistration`)
- Modify: `api/events/[...path].js` (the `clubOnly: false` callers)
- Modify: `api/_lib/shop.js` (`EVENT_COLUMNS` / `listMainEvents`)
- Test: `tests/api/clubEvents.db.test.js`, `tests/api/shop.db.test.js`

- [ ] Change the existing expectations: `GET /api/events/:mainOnly` → 200; `POST /api/events/:mainOnly/register` → 200; a hidden event (`show_in_club = false, show_on_main = false`) → 404 for both. Add: payment-intent works for a paid main-only event. Run: fails.
- [ ] `clubEventRow`: `WHERE e.id = $2 AND (e.show_in_club OR e.show_on_main)`. `addRegistration`: option `visibleOnly` (default true) → `AND (show_in_club OR show_on_main)`; rename the two `clubOnly: false` callers.
- [ ] Main list test: `listMainEvents` rows carry `priceChf` (number) and `discountPriceChf` (number or null). Implement with `price_chf::float8`, `discount_price_chf::float8` when `eventsClubColumns()`, else `0` / `NULL`.
- [ ] Run the club events + shop DB tests: pass. Commit.

### Task 2: Main-site price fields and member club calls

**Files:**
- Modify: `apps/main/src/lib/content.ts` (`ZaiEvent.price`, `ZaiEvent.was`)
- Modify: `apps/main/src/lib/shopApi.ts` (`ApiEvent` prices, `toEvent`)
- Create: `apps/main/src/lib/eventPrice.ts` (`memberPrice`, `priceLabel`)
- Modify: `apps/main/src/lib/member.ts` (`clubCall(path, jwt, init)`)
- Create: `apps/main/src/lib/sameOrigin.ts` (moved from the session route)
- Test: `apps/main/tests/eventPrice.test.ts`, `apps/main/tests/catalog.test.ts`

- [ ] Tests: `memberPrice({priceChf: 1555, discountPriceChf: null})` → `{ price: 1555, was: null }`; with discount 1200 → `{ price: 1200, was: 1555 }`; missing/0 → `{ price: 0, was: null }`. `priceLabel(0)` → `Free`, `priceLabel(1555)` → `CHF 1’555` (de-CH, as `formatChf`). `toEvent` carries `price` / `was`.
- [ ] Implement; run main tests; commit.

### Task 3: Member event routes

**Files:**
- Create: `apps/main/src/app/api/member/events/[id]/route.ts` (GET status)
- Create: `apps/main/src/app/api/member/events/[id]/register/route.ts` (POST)
- Create: `apps/main/src/app/api/member/events/[id]/pay/route.ts` (POST)
- Create: `apps/main/src/app/api/member/events/payments/[paymentId]/confirm/route.ts` (POST)
- Create: `apps/main/src/lib/memberEvents.ts` (shared: cookie → JWT, club call, error mapping)
- Test: `apps/main/tests/memberEvents.test.ts`

- [ ] Tests (fetch stubbed, `ZAI_API_URL` = `http://club.test`):
  - no cookie → 401 `signed_out`, no club call;
  - GET status → club `GET /api/events/:id` with `Authorization: Bearer <jwt>` → `{ registered, full, price }`;
  - club 401 → 401 and the cookie cleared;
  - club 409 `{error:'This event is full.'}` on register → 409 with that error;
  - club 500 / fetch throws → 502 `club_unavailable`;
  - pay → club `POST /api/events/:id/payment-intent` with body `{}` → `{ clientSecret, paymentId, amount, stripeAccount, publishableKey }` (`publishableKey` from `VITE_STRIPE_PUBLIC_KEY`);
  - confirm → club `POST /api/events/payments/:paymentId/confirm`;
  - POST with a foreign `Origin` → 403, no club call; ids are URL-encoded.
- [ ] Implement; run; commit.

### Task 4: Event window registration UI

**Files:**
- Modify: `apps/main/src/components/account/AccountProvider.tsx` (`panelOpen`, `openPanel`, `closePanel`)
- Modify: `apps/main/src/components/account/AccountButton.tsx` (use them)
- Create: `apps/main/src/components/events/RegisterBox.tsx`, `apps/main/src/components/events/EventPay.tsx`
- Modify: `apps/main/src/components/events/Upcoming.tsx` (price on card/window, RegisterBox, reopen after sign-in)
- Modify: `apps/main/src/styles/pages/events.css`

- [ ] Card: price line (`Free` / `CHF …`, struck full price when `was`). Window: same in the meta line.
- [ ] RegisterBox states: account loading → disabled; unavailable → message; out → **Sign in to register** (remember the event, close window, `openPanel()`; when the panel closes, reopen that window); in → fetch status → registered / full / free **Register** / paid **Register · CHF …** → EventPay (Payment Element, `redirect: 'if_required'`, then confirm route) → **You're registered**; voucher line linking to the club; errors shown in an alert.
- [ ] Type-check, main tests, build; commit; push; verify on zai-main.qwilon.com signed out.
