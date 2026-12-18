# zai-main Phase 1 (visible mock-up) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the zai design artifact as a Next.js site with real images, catalogue, bag and Experience Club sign-in, ready for a Vercel deploy.

**Architecture:** Next.js 16 App Router. Each design page (`design/pages/*.jsx`) is ported to a route whose components keep the design's markup and class names; the design CSS is reused (shared CSS global, page CSS scoped). Catalogue in `src/lib/catalog.ts`, bag in `src/lib/bag.ts` + context, member session via route handlers that forward to the Experience Club API.

**Tech Stack:** Next.js 16, React 19, TypeScript, sharp, Vitest, next/font (Montserrat).

**Spec:** `docs/superpowers/specs/2026-12-01-zai-main-site-design.md` — read it first; it is binding.

## Global Constraints

- Repo `D:\OnChainLabs\zai-main`, branch `main` (new project, no other users). Never edit `D:\OnChainLabs\Zai` (read-only reference).
- The design is binding: same markup structure, class names, copy, images and CSS as `design/pages/*.jsx` / `design/shared/*`. Do not invent facts, copy or products. Montserrat only, no emoji.
- Drop the TweaksPanel and design-tool helpers; bake in tweak defaults: accent `#ffffff`, theme light, hero "video" (photo hero), type default.
- `window.*` globals and `Object.assign(window, …)` become ES imports/exports; `.html` hrefs become routes (`Home.html`→`/`, `Shop.html`→`/collection`, `Product.html?id=x`→`/collection/x`, `About.html`→`/about`, `Events.html`→`/events`, `Story.html`→`/journal`, `Home.html#quiz`→`/#quiz`).
- Interactive components are client components (`'use client'`); pages stay server components where they have no state.
- Asset paths: `/assets/<same relative path as in design/src-assets/project/assets>`.
- Prices in CHF, formatted with `toLocaleString('de-CH')`.
- No secrets in the repo. Env vars: `ZAI_API_URL` (default `https://zai.onchainlabs.ch`), `NEXT_PUBLIC_CLUB_URL` (default `https://zai.onchainlabs.ch`), `NEXT_PUBLIC_WALLETTWO_COMPANY_ID` (default `p7IH5cVirHbWy1a0hPxeKro5j9bRSJtt`). Add `.env.example` listing them.
- Verification for every task: `npx tsc --noEmit`, `npx vitest run`, `npx next build` all clean. Commit after each task with a plain-English message. Do not push.

---

### Task 1: Scaffold, images, global styles, layout shell

**Files:** `package.json`, `tsconfig.json`, `next.config.ts`, `.gitignore`, `.env.example`, `vitest.config.ts`, `scripts/optimize-assets.mjs`, `public/assets/**`, `src/app/layout.tsx`, `src/app/globals.css` (imports tokens/shared/quiz CSS copied to `src/styles/`), `src/components/site/{Nav,Footer,BackToTop,Magnetic,Marquee,Placeholder}.tsx`, `src/components/site/useReveal.ts`, `src/app/page.tsx` (temporary placeholder home using Nav+Footer), `tests/smoke.test.ts`.

- [ ] Scaffold Next.js 16 + TS manually or with `npx create-next-app@latest . --ts --app --src-dir --no-tailwind --eslint --import-alias "@/*" --use-npm` (folder already contains `design/` and `docs/`; move them aside temporarily if the CLI refuses a non-empty folder, then restore). Add devDeps `vitest`, `sharp`. Scripts: `dev`, `build`, `start`, `test` (`vitest run`), `assets` (`node scripts/optimize-assets.mjs`).
- [ ] `.gitignore` adds `design/src-assets/`.
- [ ] `scripts/optimize-assets.mjs` per spec "Images" (bundle/ variants win; keyed/ PNGs kept under `assets/keyed/`). Run it; check `public/assets` total size is reported and every file referenced in `design/pages/*.jsx|css` and `design/shared/*` exists in `public/assets`.
- [ ] Montserrat via `next/font/google` exposed as CSS variable and used by tokens (`--ff-sans`). Remove the Google Fonts `<link>` approach.
- [ ] Port `design/shared/Shared.jsx`: Nav (links per Global Constraints; keep "Bag (0)" text button and add an empty `<span data-slot="account" />` placeholder before it for Task 7; Experience Club link → `process.env.NEXT_PUBLIC_CLUB_URL`), Footer (newsletter form: on submit show "Thank you — you are on the list." locally, no network), useReveal (rAF loop as in design), Magnetic, Marquee (unique keys), Placeholder, BackToTop. Nav `current` derives from `usePathname()`.
- [ ] Root layout: `<html lang="en">`, metadata title "zai — the world's finest ski", body classes/data attributes the tokens expect for light theme.
- [ ] `tests/smoke.test.ts`: asserts `public/assets/zai-logo.svg` and `public/assets/hero-alps.jpg` exist.
- [ ] Verify (tsc, vitest, build), `npm run dev` renders `/` with nav + footer without console errors (check with `curl -s localhost:3000 | grep -c nav__`). Commit "Scaffold the zai main site with the design's styles and images".

### Task 2: Catalogue module

**Files:** `src/lib/catalog.ts`, `tests/catalog.test.ts`.

- [ ] Implement the `Product` type and `getProducts(group?)`, `getProduct(slug)` exactly as in the spec, transcribing every ski from `design/pages/Product.jsx` (incl. `STONE_TABLE`, packages, notes, extra), every soft good from `design/pages/ProductSoft.jsx`, and list membership/order/families/"soon" items/new flags from `design/pages/Shop.jsx` (`SKIS`, `SKIS_SOON`, `APPAREL`, `APPAREL_SOON`, `ACCESSORIES`, `ACCESSORIES_SOON`). Slugs = the design's ids. Image paths rewritten to `/assets/...`; Shop's card image choices (e.g. `keyed/` PNGs for accessories) kept as a separate `cardImg` field when they differ from the product page image.
- [ ] Parse `sizes` / `colours` for soft goods from their spec rows (`sizes`: split on "/", `colours`/`colour`: split on "·"), trimmed.
- [ ] Tests: unique slugs; every `img`/`cardImg` file exists under `public/`; `price > 0` for non-soon items; every ski has a non-empty `table`; `getProduct('titan')?.name` matches the design; group counts match the design lists.
- [ ] Verify, commit "Add the product catalogue from the design".

### Task 3: Bag

**Files:** `src/lib/bag.ts`, `src/components/bag/{BagProvider,BagDrawer}.tsx`, `src/app/bag/page.tsx` (+ `src/app/bag/bag.css`), Nav update, `tests/bag.test.ts`.

- [ ] `bag.ts` pure functions: `addLine(bag, {slug, variant, qty})` (merges same slug+variant, caps qty at 9), `setQty`, `removeLine`, `subtotal(bag, getProduct)` (CHF), `validVariant(product, variant)` (ski: one of its table lengths as "`<l> cm`"; soft goods: size required if sizes exist, colour required if colours exist, joined "`M · black`"), `loadBag(json)` (drops unknown slugs/invalid lines).
- [ ] `BagProvider` (client, in root layout) persists to `localStorage` `zai_bag_v1` (guard SSR, try/catch); exposes `lines, count, add, setQty, remove, open, close, isOpen`.
- [ ] Nav "Bag (n)" shows live count and opens `BagDrawer` (right-side panel styled with design tokens: ink/ivory, Montserrat, mono labels; lines with image, name, variant, qty −/+, remove, line price; subtotal; buttons "View bag" → `/bag`, "Checkout" → shows the phase-1 note from the spec with the prefilled mailto).
- [ ] `/bag` page lists the same with larger layout; empty state "Your bag is empty." + link to `/collection`.
- [ ] Tests cover every bag function incl. qty bounds and variant rules.
- [ ] Verify, commit "Add the bag".

### Task 4: Collection and product pages

**Files:** `src/app/collection/page.tsx`, `src/app/collection/[slug]/page.tsx`, components under `src/components/shop/` and `src/components/product/`, `src/styles/pages/{shop,product}.css` (scoped).

- [ ] Port `design/pages/Shop.jsx` (hero, jump bar, section headers, filters, sort, grids, PGCard with hover zoom, soon bands) using `getProducts`. Card links → `/collection/<slug>` (soon items not linked).
- [ ] Port `design/pages/Product.jsx` (ski: hero, length pills, live readout, story, tech table with row select, included, related; soft goods: `HeroSoft`, spec list) using `getProduct`; `generateStaticParams` over all non-soon products; unknown slug → `notFound()`. Replace every "Enquire" (hero CTA and sticky `BuyBar`) with "Add to bag" that requires a valid variant (show a short inline prompt "Choose a length" / "Choose a size" when missing; size/colour pills for soft goods styled like `.pd-pill`), then adds and opens the drawer.
- [ ] Verify (incl. build generating all product pages), commit "Add the collection and product pages".

### Task 5: Home and quiz

**Files:** `src/app/page.tsx`, `src/components/home/*`, `src/components/quiz/Quiz.tsx`, `src/styles/pages/home.css` (scoped).

- [ ] Port `design/pages/Home.jsx` with the photo hero ("video" variant), ticker, collections, philosophy sticky steps, arrivals, featured ski, stats with CountUp, journal, experience; drop `HeroSplit`, `HeroType`, `AlpinePainting`, `_AlpineOld` unless HeroVideo needs them. Port `design/shared/Quiz.jsx` (`#quiz` anchor) with its result linking to `/collection/<slug>`. Links follow Global Constraints.
- [ ] Verify, commit "Add the home page and the ski finder".

### Task 6: About, events, journal

**Files:** `src/app/{about,events,journal}/page.tsx`, components, `src/styles/pages/{about,events,story}.css` (scoped).

- [ ] Port `design/pages/About.jsx`, `Events.jsx` (modal with Escape; "Register" mailto unchanged), `Story.jsx`. Links per Global Constraints.
- [ ] Verify, commit "Add the about, events and journal pages".

### Task 7: Profile button and Experience Club sign-in

**Files:** `src/app/api/member/session/route.ts`, `src/app/api/member/me/route.ts`, `src/lib/member.ts`, `src/components/account/{AccountButton,AccountPanel}.tsx`, Nav update, `tests/member.test.ts`.

- [ ] Implement exactly the spec section "Profile and sign-in". `src/lib/member.ts` holds the upstream calls (`clubLogin(body)`, `clubMe(jwt)`) using `fetch` with a 10 s `AbortSignal.timeout`, so route handlers stay thin and tests can mock `fetch`. Cookie `zai_member`: httpOnly, `secure` in production, `sameSite: 'lax'`, `path: '/'`, max-age from the JWT `exp` (decode payload without verifying; fallback 3600).
- [ ] `AccountButton` (person line icon, 16 px, aria-label "Account", dot when signed in) placed where Task 1 left the account slot; `AccountPanel` per spec; on open it calls `/api/member/me`; sign-out calls `DELETE /api/member/session`.
- [ ] Tests: session POST forwards body to `${ZAI_API_URL}/api/auth/login` and sets the cookie with the right flags on success; returns 401 when upstream says not successful; 502 when fetch throws; `me` returns 401 without cookie, maps upstream data to `{name,email,points,tier}`, clears cookie on upstream 401.
- [ ] Verify, commit "Add the profile button with Experience Club sign-in".

### Task 8: Deploy on Dokploy (controller)

- [ ] Create GitHub repos `OC-Labs/zai-main` (deploy source) and `Chrissou78/zai-main` (mirror), push `main` to both.
- [ ] Dokploy (dpc.onchainlabs.ch, project "zai"): application from GitHub `OC-Labs/zai-main` branch main, Railpack, port 3000, generated temporary domain, env vars from `.env.example`; deploy, open the domain; check every route at desktop and 390 px, bag flow, product variants, profile panel loads the WalletTwo iframe and a sign-in round-trip works (or record what blocks it, e.g. WalletTwo domain allow-list).
