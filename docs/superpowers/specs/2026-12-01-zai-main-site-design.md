# zai main website (zai-main) — design

Date: 2026-12-01. Source design: claude.ai artifact "zai" (Design type), copied into `design/`
(page JSX + CSS in `design/pages`, shared components/tokens in `design/shared`, notes in
`design/DESIGN-NOTES.md`, original images in `design/src-assets/` — not committed).

## Goal

zai's public brand site and shop (zai-ski.com successor), separate from the zai Experience Club
(the member platform at zai.onchainlabs.ch, repo `D:\OnChainLabs\Zai` — never edited from here).
The site must look exactly like the design, sell skis, apparel and accessories, and share members
with the Experience Club.

## Phases

1. **Visible mock-up (this spec's build):** all pages from the design, real images, catalogue from a
   data module, working bag, subtle profile button with Experience Club sign-in. Deployed on Dokploy.
2. **Admin:** Payload CMS admin + Postgres + media volume on the Dokploy server (as Only Swiss Products); products, stock, events, journal move from
   the data module into the CMS (the data module is the swap point).
3. **Checkout:** Stripe card payment on zai's existing Stripe connected account; orders in the admin;
   order emails.
4. **Experience Club link:** paid orders recorded against the member; orders from CHF 500 include the
   Experience Card.

Only phase 1 is specified in detail here; phases 2–4 get their own specs.

## Decisions (owner, 2026-12-01)

- "Engage" = the zai Experience Club.
- Buying = real Stripe checkout (phase 3). Phase 1 has the bag; its checkout button says card payment
  opens soon.
- Sign-in = the Experience Club's WalletTwo login, same accounts. No visible "Sign in"/"Register"
  buttons: a subtle profile icon top right, next to the bag.
- Hosting: Dokploy (dpc.onchainlabs.ch), project "zai", from the mock-up on: a temporary generated
  domain until zai's real domain is pointed. Phase 2 adds Postgres and the media volume on the same
  server. Deploy source `OC-Labs/zai-main` (branch main, autodeploy); mirror `Chrissou78/zai-main`.

## Stack

Next.js 16 App Router + TypeScript, no Tailwind (the design ships its own CSS), Montserrat via
`next/font/google` (weights 200–700, italics 200–500), `sharp` for build-time image optimisation,
Vitest for unit tests. Node 24.

## Pages and routes

| Route | Design source | Notes |
|---|---|---|
| `/` | `pages/Home.jsx` + `shared/Quiz.jsx` | Hero uses the photo variant ("video" tweak default); ticker, collections, philosophy, arrivals, featured ski, stats, journal, experience, quiz |
| `/collection` | `pages/Shop.jsx` | Skis, apparel, accessories sections, filters, sort, jump bar, "coming soon" bands |
| `/collection/[slug]` | `pages/Product.jsx` + `pages/ProductSoft.jsx` | Ski variant (length pills, tech table, live readout) and soft-goods variant (spec list, size/colour) |
| `/about` | `pages/About.jsx` | |
| `/events` | `pages/Events.jsx` | Event modal; "Register" stays a mailto to info@zai.ch in phase 1 |
| `/journal` | `pages/Story.jsx` | Featured article + archive |
| `/bag` | new, styled with the design's tokens | Full bag page (the drawer links here) |

Design-tool only and dropped: TweaksPanel (bake in defaults: accent `#ffffff`, theme light, hero
"video"/photo, type default), `PDF Gallery.html`, `hero-mocks*.html`, standalone export.
Nav links map: Home `/`, Collection `/collection`, Events `/events`, About `/about`, Journal
`/journal`; "zai Experience Club" → `https://zai.onchainlabs.ch` (env `NEXT_PUBLIC_CLUB_URL`).
Footer link lists become real links where a page exists; others stay text.

The design's look is binding: same markup structure, class names, CSS, copy and images. Facts in
`design/DESIGN-NOTES.md` are real; nothing may be invented. Lower-case display style, Montserrat
only, no emoji, no gradient fills beyond the design's own overlays.

## CSS

`design/shared/tokens.css`, `shared.css`, `quiz.css` are global (imported by the root layout). Each
page's CSS is imported by that page and scoped under the page's root class, because several pages
define the same class names differently (e.g. `.exp` in home.css and about.css). Scoping uses CSS
nesting (`.page-about { … }`) with `@keyframes` kept at top level. Asset URLs in CSS point to
`/assets/...`.

## Images

`scripts/optimize-assets.mjs` (sharp) reads `design/src-assets/project/assets/**` and writes
`public/assets/**` with the same relative paths: JPEG photos resized to ≤ 2400 px wide, quality 80,
progressive; PNG product shots (transparent) resized to ≤ 1800 px on the long side, compressed,
alpha kept; SVG copied. Where `assets/bundle/<name>` exists it is the source for `<name>` (already
web-sized). Output committed; originals are not (`design/src-assets/` is git-ignored). Components use
`next/image` where the layout allows (fixed-ratio frames), plain `<img>` where the design depends on
intrinsic sizing (ski PNGs, hover zoom).

## Catalogue (swap point for phase 2)

`src/lib/catalog.ts` exports:

```ts
type Group = 'ski' | 'apparel' | 'acc'
interface Product {
  slug: string; name: string; group: Group; family: string; price: number /* CHF */;
  tagline: string; img: string; surface: string; core: string; lead: string; body: string[];
  // ski only
  table?: { l: number; w: [number, number, number]; r: [string, string, string]; g: number }[];
  extra?: { k: string; v: string }[]; binding?: string; note?: string;
  // soft goods
  specs?: { k: string; v: string }[]; strip?: string[] | null; sizes?: string[]; colours?: string[];
  pack?: string; soon?: boolean; isNew?: boolean;
}
getProducts(group?: Group): Product[]; getProduct(slug: string): Product | undefined
```

Data is transcribed from `pages/Product.jsx` (ski data and tables), `pages/ProductSoft.jsx`
(apparel/accessories), and `pages/Shop.jsx` (lists, families, order, "soon" items). Sizes and colours
for soft goods are parsed from their spec rows. Ski prices are those in the design; four are marked
estimates in the design notes — kept as is and listed in the phase 2 admin hand-over.

## Bag

Client-side, `localStorage` key `zai_bag_v1`: lines `{ slug, variant /* "172 cm" | "M · black" | "" */,
qty }`, max qty 9 per line. Product pages replace "Enquire" with "Add to bag" (ski: chosen length
required; apparel: size required when sizes exist, colour when colours exist). Nav "Bag (n)" opens a
drawer with lines, qty, remove, subtotal in CHF (`de-CH` grouping) and "View bag" / "Checkout".
Checkout (phase 1) shows the note "Card payment opens soon — for an order now, write to
info@zai.ch" with a mailto prefilled with the bag contents. Bag logic lives in `src/lib/bag.ts`
(pure functions, unit-tested) with a React context in `src/components/bag/`.

## Profile and sign-in (Experience Club accounts)

- Nav right: a 16 px line icon (person) button, aria-label "Account", next to the bag. No text.
- Signed out: click opens a small panel (same styling as the bag drawer, narrower) with one line
  ("Your zai Experience Club account") and the WalletTwo iframe
  `https://wallet.wallettwo.com/auth/login?action=session&iframe=true&companyId=<id>`
  (`NEXT_PUBLIC_WALLETTWO_COMPANY_ID`, default the Experience Club's id `p7IH5cVirHbWy1a0hPxeKro5j9bRSJtt`).
  The `message` handler accepts only `wallettwo.com` / `*.wallettwo.com` origins from that iframe
  and takes `token`, `user/userId`, `wallet` exactly as the Experience Club does
  (`D:\OnChainLabs\Zai\apps\frontend\src\components\Auth\WalletConnectButton.tsx`).
- The browser posts them to `POST /api/member/session` on zai-main, which forwards server-to-server
  to `${ZAI_API_URL}/api/auth/login` (default `https://zai.onchainlabs.ch`), stores the returned JWT
  in an httpOnly, Secure, SameSite=Lax cookie `zai_member` (max-age = the JWT's remaining life), and
  returns `{ user: { name, email } }`. No CORS change on the Experience Club is needed.
- `GET /api/member/me` reads the cookie, calls `${ZAI_API_URL}/api/users/me` and
  `/api/store/rewards/balance` with the JWT, and returns `{ name, email, points, tier }` or 401
  (cookie cleared on 401 from upstream). `DELETE /api/member/session` clears the cookie.
- Signed in: the icon shows a small filled dot; the panel shows the display name, points balance and
  tier, a link "Open the Experience Club" and "Sign out".

## Error handling

- Unknown product slug → Next `notFound()`.
- Member routes: upstream unreachable → 502 `{ error: 'club_unavailable' }`, panel says the club
  cannot be reached right now; invalid body → 400.
- Bag tolerates unknown/removed slugs in storage (dropped on load).

## Testing

Vitest: catalogue integrity (unique slugs, every product has image file in `public/assets`, prices
> 0, ski tables non-empty), bag functions (add/merge/qty bounds/remove/subtotal/variant rules),
member routes with `fetch` mocked (forwarding, cookie flags, 401/502 paths). `tsc --noEmit` and
`next build` clean. Browser check on the Dokploy deployment at desktop and 390 px.
