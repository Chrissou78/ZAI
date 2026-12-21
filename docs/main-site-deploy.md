# Main site and shop API: deploy notes

The main site (`apps/main`, Next.js) and the club (`server.js` + `apps/frontend`)
are deployed as two services. The main site reads the club's public shop API
(`/api/shop/*`) over HTTP; the club admin edits the shop and tells the main site
to refresh its cache.

## Main site image (Dokploy)

Build with the Dockerfile, not Nixpacks, so the build is the same every time:

- Build type: Dockerfile
- Dockerfile path: `apps/main/Dockerfile`
- Build context: the repository root (`.`)
- Port: 3000

Locally: `docker build -f apps/main/Dockerfile -t zai-main .` from the root.
The image installs only `zai-main` from `pnpm-lock.yaml` (`--frozen-lockfile`),
so a dependency change in `apps/main/package.json` needs the lockfile updated
and committed. The root `.dockerignore` keeps `node_modules`, `.git`,
`apps/mobile` and the design source assets out of the build context.

The club's Nixpacks build (`nixpacks.toml`) installs every workspace package
except `zai-main`. Nixpacks reads the same root `.dockerignore`, so the club
build no longer sees `apps/mobile` either (the club never used it).

## Club frontend: main-site admin switch

`VITE_MAIN_SITE_ADMIN` (build-time, `apps/frontend`; there is no frontend env
example file, so it is documented here). Set it to `true` to show the Shop tab,
the "Events (main site)" tab and the main-site fields of a story (show on main
site, slug, body) in Admin → Store & Content. Any other value, or unset, hides
them and the story form leaves those fields untouched. Leave it unset on the
live club until the main site goes live.

## Environment variables

Club service (`server.js`; the club has no root env example file):

- `MAIN_SITE_URL`: the main site's internal Docker URL, e.g.
  `http://<main-service>:3000` (the Dokploy service name of the main site). The
  club admin POSTs to `<MAIN_SITE_URL>/api/revalidate` after a shop, story or
  event change so the main site refreshes at once instead of within 60 s.
- `MAIN_REVALIDATE_SECRET`: a long random value, sent as `x-revalidate-secret`.
  It must equal the main site's `REVALIDATE_SECRET`. With either variable
  unset the club skips the refresh call (the main site still refreshes on its
  60 s cache).

Main site service (`apps/main/.env.example`):

- `ZAI_API_URL`: the club API, server to server (on Dokploy the club's internal
  URL). It must be a club with `/api/shop`; an older club answers 404 there and
  the shop pages show the error page.
- `REVALIDATE_SECRET`: the same value as the club's `MAIN_REVALIDATE_SECRET`.
- `NEXT_PUBLIC_CLUB_URL`, `NEXT_PUBLIC_WALLETTWO_COMPANY_ID`: see the example file.
  These two are written into the pages at build time: on Dokploy set them as
  **Build-time Arguments** (then rebuild). Set only as runtime environment they
  have no effect, and every Experience Club link points at
  `https://zai.onchainlabs.ch`. On the preview: `NEXT_PUBLIC_CLUB_URL=https://zai-expe.qwilon.com`.

## Checkout (Stripe)

Main-site orders are paid with Stripe's card form on `/checkout`. The club API
creates the order, holds its stock for 30 minutes and creates the payment on the
same Stripe account and with the same fee as club purchases. Every 5 minutes the
club gives back the stock of holds nobody paid (and on each checkout and admin
order list). Paid orders appear in Admin → Store & Content → Shop → Orders.

Orders from CHF 500 (`EXPERIENCE_CARD_MIN_CHF` in `api/_lib/shopOrders.js`) ship with a
physical Experience Card: the admin's Orders page shows an "Experience Card" badge, the team
mail says to put a card in the parcel, and the buyer's mail and done page say it is included.
Every buyer's mail and done page link to the Experience Club (mail: the club's
`PUBLIC_APP_URL`; main site: `NEXT_PUBLIC_CLUB_URL`), where the card is activated and members'
features live. The main site itself awards no points and links no accounts. Keep the club's `PUBLIC_APP_URL` and the main site's `NEXT_PUBLIC_CLUB_URL` pointing at the same club, or the mail and the done page send buyers to different places.

Payment is one setup for both sites: the same Stripe variables, values and
behaviour as the club (direct charges on zai's connected account, OnChain Labs'
fee as an application fee).

Club service (unchanged from the live club):

- `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLIC_KEY`
- `STRIPE_CONNECTED_ACCOUNT_ID`, `STRIPE_DIRECT_CHARGES=true`
- `PLATFORM_FEE_PERCENT` (default 5)
- `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`: the existing webhook
  `…/api/store/stripe/webhook` (`payment_intent.succeeded`) also completes
  main-site orders. Without a webhook the buyer's order page and the 5-minute
  sweep still complete them.

Main site service:

- `VITE_STRIPE_PUBLIC_KEY`: the same value as the club's. On the main site it is
  read when `/checkout` is served, so a change needs a restart, not a rebuild.

Live keys only work on HTTPS pages (Stripe refuses them on plain HTTP), so a
copy on a temporary `http://` address needs HTTPS first.

Who may start a checkout:

- The club starts checkouts only for callers sending `x-main-site-secret` equal
  to its `MAIN_REVALIDATE_SECRET` (other callers get 403). The main site sends
  its `REVALIDATE_SECRET`, so the two must match (see above). With
  `MAIN_REVALIDATE_SECRET` unset the club accepts any caller and logs a warning
  once: local and dev only.
- The main site allows 10 checkout starts per visitor address per 15 minutes
  (429 after that), so one visitor cannot hold the whole stock.

Before taking real money:

- One Stripe mode per database. Never point a club with test keys and a club
  with live keys at the same database. Before going live, delete the test orders
  (`shop_orders`, `shop_order_lines` and their `shop_stock_moves` rows) and check
  the stock.
- Run the checkout on the long-lived server (`server.js` on Dokploy), not on
  Vercel functions: the 5-minute sweep and the order mails need a running
  process.
- Live keys need HTTPS on both sites, and `COOKIE_SECURE=false` removed from
  the main site.
- The logs mark what needs a person with `[shop] ALERT` (a paid order whose
  mails failed, a sweep that could not release some holds): watch for it.
## Admin app (`apps/admin`)

A standalone back office for both sites (overview, main-site shop and orders,
club claims, deals, orders, points, promos, stories, and a checks page). It
replaces the admin pages inside the club frontend once it is live; the club's
own admin pages keep working until then.

- Dokploy service: Dockerfile build, Dockerfile path `apps/admin/Dockerfile`,
  build context the repository root (`.`), port 3000.
- Runtime env `ZAI_API_URL`: the club service's internal URL on the Dokploy
  network, `http://zai-zaiclub-dv1x8g:3000` (the club's Dokploy app name, port
  3000). The admin's own server serves the built files and forwards `/api/*` to
  it, so the browser only talks to the admin's origin (no CORS, no API address
  in the build). It refuses to start without it.
- Optional build args: `VITE_COMPANY_ID`, `VITE_ENV_LABEL`.
- Build arg `VITE_MAIN_SITE_URL`: the main site's public address
  (`https://zai-main.qwilon.com`). Product (and some story) images are stored
  as main-site paths such as `/assets/ski-onza.png`; the admin loads them from
  this address. Unset, those thumbnails stay blank.
- Domain: `zai-admin.qwilon.com`. Add an A record for `zai-admin` in the
  `qwilon.com` zone at OVH pointing to `188.245.100.184`, then add the domain
  to the service in Dokploy with HTTPS on and Let's Encrypt as the certificate
  provider. If the certificate does not appear (the browser gets Traefik's
  default certificate), save the domain again or reload Traefik in Dokploy so
  it retries.
- WalletTwo: sign-in runs in WalletTwo's frame, so the admin's domain must be
  added to WalletTwo's allowed sites for the company.
- On the club copy in Dokploy, set two environment variables to the admin's
  address, `https://zai-admin.qwilon.com`:
  - `ADMIN_URL` (read by the club API at run time): the claim-review email's
    "Review Claims" button then opens `${ADMIN_URL}/club/claims`; unset, it
    opens the club's `/admin` as before.
  - `VITE_ADMIN_URL` (read when the club frontend is built, so redeploy the
    club after setting it): the sidebar's "Claim requests" and "Store content"
    links then go to the admin app (`/club/claims` and `/`) as plain links in
    the same tab; unset, they stay the club's own pages.

Client addresses and the club's per-IP limits: the admin's server forwards
`X-Forwarded-For` with the connecting address appended (it adds its own hop to
whatever it received). Traefik, with Dokploy's default of not trusting
forwarded headers from clients, replaces any `X-Forwarded-For` a visitor sends
with the real address, so the club's per-IP rate limits see real visitors and
a visitor cannot spoof an address. Do not enable trusting forwarded headers
from all IPs in Traefik: that would let anyone choose the address the club
rate-limits on.

## Design v2 (2026-12-14)

The main site was rebuilt to design v2. The design source is kept in
`apps/main/design-v2/` (`CHANGES.md` is the checklist).

Deploy order: deploy the club API first, then the main site straight after.
The new main site needs `subtotal`, `shipping` and `country` from the API; the
old site would show "Free" delivery while the new API charges it.

New routes: `/experience` (Experience Club), `/dealers`, `/shipping`, `/terms`
and `/privacy`. The nav and footer were rebuilt too.

Legal texts: `apps/main/content/legal/terms.md` and `privacy.md`. Use `##`
headings, plain paragraphs and `- ` lists. A missing file gives a 404 on the
page and the footer hides its link. The Docker image copies `apps/main`, so
adding or changing a text needs a new deploy.

Delivery fees (CHF), by destination:

| Destination | Fee | Free from (goods subtotal) | Time | Carrier |
| --- | --- | --- | --- | --- |
| Switzerland and Liechtenstein | 9 | 500 | up to 7 days | Planzer / Swiss Post |
| Europe | 35 | 500 | up to 7 days | Würth Logistik |
| Outside Europe | 50 | 1200 | up to 14 days | Würth Logistik |

- Blocked countries (Swiss sanctions): BY, IR, KP, RU, SY.
- The club API decides the fee: `api/_lib/shippingRates.js`. The main site's
  `apps/main/src/lib/shipping.ts` is only a display mirror. The test
  `tests/api/shippingParity.test.js` fails if the two differ, so change both
  together.
- The Experience Card threshold (CHF 500) uses the goods subtotal, not the
  total with delivery.
- Orders store country, subtotal, shipping and total. The mails and the admin
  show the delivery and the country.
- Import duties outside Switzerland are paid by the recipient.

Dealers: the list is `apps/main/src/lib/dealers.ts` (74 entries copied from
design v2).

Owner checks still pending:

- Social handles: Instagram and Facebook `zaiski`, LinkedIn `zai-ski`, YouTube
  `ZaiDisentis`.
- The dealer list, including a possible duplicate "Skiis & Biikes".
- Ski-service copy ("latest Montana machine", "touch up acetate").
- The "mystery box" copy.
- Experience Club claims on `/experience`: tiers, vouchers, insurance and the
  getaway draw.
- The Europe country list.
- VAT on exports.
- The Terms and Privacy texts are copied word for word from zai.ch
  (`/terms-conditions`, `/privacy-policy`). They predate this site:
  - Terms name zai AG at Crott 4, 7603 Vicosoprano; the privacy policy and
    zai.ch's legal information give Kesselstrasse 15, 8957 Spreitenbach.
  - Terms ask for payment within 10 working days; the shop takes payment by
    card (Stripe) at checkout.
  - The privacy policy describes Google Analytics, Facebook and Instagram
    plugins, YouTube, Google Maps, Google Web Fonts, a contact form and a sign-up,
    none of which this site has, and does not name Stripe. It points to the
    German data protection authority rather than the Swiss FDPIC.
  - zai.ch also has a Legal information (imprint) page; this site has none.
- The Shipping page says buyers get "an email with a tracking number", but no
  shipped or tracking mail exists in code. Confirm who sends it.
- The Stripe platform percentage now also applies to the delivery fee, because
  the charged amount includes shipping. Confirm that is intended.
