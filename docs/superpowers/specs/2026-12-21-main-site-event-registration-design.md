# Event registration on the main site — design

Date: 2026-12-21 · Branch `shop-backend` · Preview only (zai-main / zai-expe / zai-admin on qwilon.com).

## Why

On zai-main the event window's **Register** button is a `mailto:info@zai.ch` link: with no mail app set up,
clicking it does nothing. Paid events also look free there, because the main site is never sent a price.
The owner asked (2026-12-21) for:

1. Register to work on the main site.
2. Visitors who are not signed in to be asked to sign in or create an account first.
3. Paid events to show their price and be paid.

Owner decisions: register **and pay on the main site** (not by sending people to the club); **no voucher
codes** on the main site (club only, as for the shop's member perks).

## What visitors see

- **Price.** Every upcoming event card and window shows **Free** or the price a member pays, e.g.
  **CHF 1,555**. When the event has a member price (`discount_price_chf`), that is the amount shown, with
  the full price struck through next to it. Only signed-in members can register, so the member price is
  what anyone registering pays.
- **Signed out.** The window's button reads **Sign in to register**. It closes the window and opens the
  usual account panel (WalletTwo sign-in, where new people can create their club account). When the panel
  closes, the same event window opens again, now with the signed-in button.
- **Signed in, free event.** **Register** registers in one click, then the window shows
  **You're registered**.
- **Signed in, paid event.** **Register · CHF 1,555** shows the card form inside the window: the same
  Stripe Payment Element as the shop checkout (card, Apple Pay, Google Pay; no redirect methods).
  **Pay CHF 1,555** pays, then the window shows **You're registered**.
- **Already registered** shows **You're registered** straight away, with a link to the Experience Club
  to manage or cancel. **Full** shows a disabled **This event is full**. A tier-limited event the member
  is below shows the club's own message ("This event is for Red members and above.").
- Under the button: "Have an event voucher? Register in the Experience Club." linking to the club's events.
- Cancelling stays in the Experience Club (refund minus the cancellation fee is already handled there).
- If the club cannot be reached: "The Experience Club cannot be reached right now. Please try again in a moment."

## How it works

### Club API (`api/`)

- Registrations are accepted for any event that is **shown anywhere** (`show_in_club OR show_on_main`),
  not only club events, so "Main site only" events can take registrations. Hidden events (neither flag)
  stay closed. This covers `GET /api/events/:id`, `POST /api/events/:id/register`,
  `POST /api/events/:id/payment-intent`, and the capacity lock in `addRegistration`.
  The club's list (`GET /api/events`) still shows only club events.
- The main site's event list (`listMainEvents`) also returns `priceChf` and `discountPriceChf`.
- Nothing else changes: same tier/past/full/duplicate checks, same Stripe routing and fee, same
  `event_payments` rows, same team and member notifications, same admin attendee list.

### Main site (`apps/main`)

- `ZaiEvent` gains `price` (what a member pays, 0 = free) and `was` (full price when a member price applies).
- New route handlers that use the `zai_member` cookie (the club JWT the account panel already stores)
  and call the club API as that member:
  - `GET  /api/member/events/[id]` → `{ registered, full, price }`
  - `POST /api/member/events/[id]/register` → free registration
  - `POST /api/member/events/[id]/pay` → starts a payment: `{ clientSecret, paymentId, amount, stripeAccount, publishableKey }`
  - `POST /api/member/events/payments/[paymentId]/confirm` → registers once Stripe says paid
  - No cookie, or the club rejects the session → 401 (the cookie is cleared). Club 4xx messages are
    passed through; club 5xx or no answer → 502 `club_unavailable`. POSTs are same-origin only.
- The publishable key comes from the pay route (runtime env `VITE_STRIPE_PUBLIC_KEY`, as checkout uses),
  so the statically rendered events page needs no key.
- The account provider gains `panelOpen / openPanel / closePanel`, so the event window can open the
  sign-in panel.

## Testing

- Club DB tests: a "Main site only" event can be fetched and registered for; a hidden event cannot;
  the club list still excludes main-only events; the main list carries prices.
- Main unit tests: price/label helper, `toEvent` price fields, each new route (signed out, success,
  club refusal passed through, club down, same-origin check).
- Preview: check the windows signed out (price, **Sign in to register**, panel opens, window comes back).
  Registering and paying need a signed-in member and the preview uses zai's real Stripe keys, so the
  owner (or someone they pick) tests one free and one paid registration.

## Out of scope

Vouchers on the main site; cancelling on the main site; showing places left; any member perks.
