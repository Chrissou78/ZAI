# Main site: design v2

**Status:** draft for owner review, 2026-12-14. Branch `shop-backend`.

## Goal

Bring the zai main site (`apps/main`) in line with design v2 (`zai-website-v2-2026-12-17.html`) without losing
what the site does today: catalogue from the club DB, events and journal from the club API, bag + Stripe checkout,
WalletTwo account panel, Experience Card from CHF 500.

## Sources

- Design v2, unpacked: `apps/main/design-v2/` — `app.compiled.js` (all components, compiled React), `css/*.css`,
  `assets-new/` (hero.mp4, skiservice.jpg, zai-member-card.png).
- Change inventory, item by item with line references: `apps/main/design-v2/CHANGES.md`. This spec decides scope and
  open points; CHANGES.md is the detailed checklist.
- The previous design stays in `apps/main/design/` for comparison.

## Owner decisions (2026-12-14)

1. **Shipping:** publish the full Shipping page **and** make checkout sell internationally with the v2 rates.
2. **Terms and Privacy:** build `/terms` and `/privacy` from texts the owner provides.

## Scope

### A. Site-wide
- Colours: the muted blue-greys become warm ivory (CHANGES.md §1 "Global changes"), in all 12 files.
- No italic emphasis words (`<em>` ochre words) anywhere.
- Nav: "zai Experience Club" goes to the new `/experience` page; mobile menu panel as in v2.
- Footer: v2 layout — Visit / Explore / Service / Socials, newsletter + logo row, bottom bar Terms · Privacy · ©.
  Social links as in v2 (Instagram `zaiski`, Facebook `zaiski`, LinkedIn `zai-ski`, YouTube `ZaiDisentis`).
- Lighter page banner on phones (`.ctex-hero`).
- Remove the marquee/ticker leftovers.
- Bag drawer: keep ours (behaviour, "Bag" wording, drag-to-bag); adopt v2's drawer look only where it changes no
  behaviour.

### B. Home
- Hero: looping, muted, grayscale `hero.mp4` with `hero-alps.jpg` as poster (still image when the user prefers
  reduced motion).
- Section order: Hero, Collections, Next event, Latest arrivals, Philosophy (with the founding-facts line), Journal
  (light section), Instagram block. Remove Stats, the Home quiz and the "Chapter" eyebrows.
- Latest arrivals and Journal become swipe carousels with dots on phones.
- Next event comes from the club API (`getEvents()`), not v2's hardcoded list.

### C. Collection (`/collection`)
- Quick bar restyle + extras (links to `#skiservice`, `#quiz`); per-section header and filters; "models" wording.
- Filters work from catalogue data (family/category of each product). Products that come from the DB but are not in
  v2's filter lists still show under "All".
- New Ski service section (`#skiservice`, `skiservice.jpg`).
- Matchmaker quiz moves here (`#quiz`), full-width photo layout only; matchmaker pop-up (bottom left, dismissible,
  remembers dismissal for the session).
- Landing on `/collection#section` scrolls to that section.

### D. Product
- Image gallery with thumbnails. The club API has one image per product today, so thumbnails show only when a
  product has more than one image; no API change in this phase.
- Buy button stays our bag + Stripe flow (not v2's "Enquire" e-mail link).

### E. Events, About, Journal
- Events: `/events#event-<id>` opens that event's window; the window is two columns on desktop. Data stays from the
  API (one date per event; v2's date ranges and venues show only if the API ever provides them).
- About: Instagram handle `zaiski`; "Next event" block from the API.
- Journal: colour updates only.

### F. New pages
- `/dealers`: v2's dealer list (74 dealers) as a static data file in the site, sticky region/country bar.
- `/shipping`: v2 content in full — carriers, good to know, costs and times, tracking, questions (`info@zai.ch`).
- `/experience`: v2's six sections describing the club (hero, card, how it works, benefits, tiers, join). It only
  describes the club; every join/sign-in button goes to `clubUrl()`. No points, linking or minting on the main site.
- `/terms` and `/privacy`: pages rendered from owner-provided text files in the repo. Until a text exists, its page
  returns 404 and its footer link is hidden (no placeholder legal text is ever published).

### G. International checkout
Rates (v2 Shipping page):

| Zone | Carrier | Charge | Free from (goods subtotal) | Delivery |
|---|---|---|---|---|
| Switzerland (+ Liechtenstein) | Planzer / Swiss Post | CHF 9 | CHF 500 | ≤ 7 days |
| Europe | Würth Logistik | CHF 35 | CHF 500 | ≤ 7 days |
| Outside Europe | Würth Logistik | CHF 50 | CHF 1,200 | ≤ 14 days |

- **Club API** (`api/_lib/shopOrders.js`) computes shipping from the country and the goods subtotal, stores
  `country`, `subtotal_chf`, `shipping_chf`, `total_chf`; the Stripe amount is the total. The main site never sends a
  price or a fee — it only displays what the API returns.
- One rates module in the club API is the authority. The main site keeps a display copy (`src/lib/shipping.ts`)
  for the estimate before payment; a parity test keeps the two identical, and once the order starts the checkout
  shows the club's own numbers.
- **Address:** country picker; postcode rules per country (Switzerland/Liechtenstein 4 digits, others 2–10
  letters/digits/spaces/hyphens). No PO boxes (stated on the page, not validated).
- **Experience Card** threshold uses the goods subtotal (CHF 500), not the total with shipping.
- Checkout, done page, order mails and the admin order view show the delivery line (amount or "Free") and the country.
- Existing tests extended; new tests for zone lookup, thresholds, postcode rules and totals.

## Defaults I chose (owner may overrule)

- **Europe** = EU-27, EEA (Norway, Iceland), United Kingdom, Andorra, Monaco, San Marino, Vatican City.
  Liechtenstein counts as Switzerland. Every other country is "Outside Europe".
- **Countries allowed:** every country Stripe accepts, except those under Swiss sanctions (list kept in the rates
  module).
- **Prices and VAT:** the same CHF prices for every country; import duties and taxes abroad are paid by the
  recipient, and the Shipping page and checkout say so. Whether Swiss VAT should come off export orders is a
  question for zai's accountant; this phase does not change prices.
- **Copy taken from the design as zai's own** and ported unchanged, listed for the owner to check: the social
  handles, the dealer list, the ski-service lines ("Montana machine", "touch up acetate"), the Experience page's
  "weekend getaway for two … mystery box".
- Unused v2 parts (tweaks panel, card quiz) are not ported.

## Out of scope

- Multiple product images in the club API/admin.
- Event end dates and venues in the club's event model.
- Dealer management in the admin (static file for now).
- Currencies other than CHF.

## Owner inputs needed

- Terms and Privacy texts (any format; they go in as files).
- Optional: confirm the Europe list, sanctions handling and the copy items above.

## Testing

- API: unit + DB tests for rates and order totals (`tests/api`).
- Main site: Vitest for rates display helpers, postcode rules, dealers data shape; `next build`.
- Visual check of every page in the browser pane against the v2 export (`localhost:4311`), desktop and phone widths.
- Deploy to the preview (zai-main.qwilon.com + zai-expe for the API) and run the checkout up to the payment step for
  CH, an EU country and a non-European country (no real payment).
