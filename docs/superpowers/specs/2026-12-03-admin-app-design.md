# zai admin app — design

Date: 2026-12-03. Follows the shop backend (`2026-12-01-shop-backend-design.md`) and the main-site
checkout (`2026-12-02-main-shop-checkout-design.md`).

## Goal

One independent admin for both zai sites — the main site (zai-main.qwilon.com) and the Experience
Club (zai-expe.qwilon.com) — at **https://zai-admin.qwilon.com**. Everything an admin can do today
inside the club's admin moves here, in a clean back-office layout.

## Decisions (owner, 2026-12-03)

- Own app and own address; it must manage both sites. Built in this repo as `apps/admin`,
  deployed as its own Dokploy service `zai-admin` (project "zai"), Dockerfile build like `apps/main`.
- First version moves **everything** over (main-site and club sections).
- Look: clean back-office — left sidebar grouped by site, neutral surfaces, zai burgundy accent,
  tables built for daily work.
- Access: admins and owners (the API's existing `isAdmin`: `user_roles` role admin/owner, or
  `ZAI_ADMIN_EMAILS`) see everything. No new roles yet.
- Build setup stays as is (club Nixpacks, main and admin Dockerfiles).

## Architecture

- `apps/admin`: React 18 + Vite + TypeScript SPA (same stack and library versions as
  `apps/frontend`: react-router-dom 7, axios, i18next/react-i18next) so existing admin screens are
  moved, not rewritten. Its own `package.json` (workspace package `zai-admin`), no imports from
  `apps/frontend` or `api/`.
- **Serving + API proxy**: `apps/admin/server.mjs`, a small Node (express, already a root dep) server
  that serves the built files, answers unknown paths with `index.html` (SPA), and forwards
  `/api/*` to `ZAI_API_URL` (the club API's internal Docker URL, e.g. `http://zai-zaiclub-dv1x8g:3000`)
  with method, body, `Authorization`, `Content-Type`, and `X-Forwarded-For` (client IP appended) so
  the club's rate limits keep seeing real visitors. Same origin for the browser: no CORS, no API URL
  baked into the build. Upload size limit 10 MB (images are 8 MB max). Security headers:
  `X-Frame-Options: DENY`-equivalent `frame-ancestors 'none'`, `nosniff`, `no-referrer`.
- **Sign-in**: WalletTwo iframe (`https://wallet.wallettwo.com/auth/login?action=session&iframe=true&companyId=…`,
  company id from `VITE_COMPANY_ID`, fallback the club's) → `POST /api/auth/login {token, userId, wallet}`
  → `{jwtToken, refreshToken, user}`. Stored in the admin's own keys (`zai_admin_token`,
  `zai_admin_refresh`, `zai_admin_user`) so a club session on another subdomain never mixes in.
  After login the app calls `GET /api/auth/me`; role must be `admin` or `owner`, otherwise "This
  account has no admin access" and sign out. On a 401 the client calls
  `POST /api/auth/refresh {refreshToken}` once and retries; if that fails → sign-in screen (keeping
  the page the admin was on). The 7-day refresh token renews the 1-hour access token, so admins are
  not logged out every hour.
- **API**: unchanged except
  - `ADMIN_URL` env (club service): the claim-review email button links to `${ADMIN_URL}/club/claims`
    when set (fallback stays `${FRONTEND()}/admin`).
  - No other API changes; the admin uses the existing admin endpoints (inventory below).

## Layout and sections

Top bar: zai wordmark, environment label ("Preview" when `VITE_ENV_LABEL` is set), language
switch (en, de, fr, cs, zh), signed-in name, sign out. Left sidebar with groups and badges:

| Group | Section | Moved from | API |
|---|---|---|---|
| — | **Overview** | new | `/products/admin/pending-count`, `/store/admin/orders/pending-count`, `/shop/admin/products` (low stock), `/shop/admin/orders?filter=to_ship` |
| Main site | **Products & stock** | `Admin/shop/ShopManager`, `ProductEditor`, `VariantGrid`, `StockDialog`, `ListEditors` | `/shop/admin/products*`, `/shop/admin/variants*`, `/store/deals/admin/upload-image` |
| Main site | **Orders** | `Admin/shop/ShopOrders` | `/shop/admin/orders*` |
| Main site | **Events** | `Admin/shop/MainEventsManager` | `/events/admin*` |
| Club | **Claim requests** (badge) | `Pages/Admin.tsx`, `Products/ProductOrderModal` | `/products/claim-requests*`, `/products/catalog`, `/products/claimable?all=1`, `/products/experience-card`, `/products/claim-proof/:id`, `PUT /products/admin/claimable-order` |
| Club | **Deals** | `AdminStore` `DealsManager` | `/store/deals`, `/store/deals/admin*`, `/products/catalog` |
| Club | **Collectibles** (view) | `CollectiblesManager` | `/store/collectibles/series` |
| Club | **Orders** (badge) | `OrdersManager` | `/store/admin/orders*`, `/store/admin/notifications/status` |
| Club | **Points** | `PointsManager` + new history list | `/store/admin/members`, `/store/admin/points/grant`, `/store/admin/points/history` |
| Club | **Promos** | `Promo/admin/*` | `/store/admin/promos*` |
| Content | **Stories** (club updates + main-site journal; "Show on main site", slug, body) | `MediaManager` | `/store/media/admin*`, upload |
| System | **Checks** | `window.zaiCheck` report + `MintDebugPanel` | `/store/admin/diagnostics`, `/products/mint-debug/recent`, `POST /products/claim-requests/reconcile-minting` |

Badges: claim requests pending, club orders to ship, main-site orders to ship (polled every 60 s).
Overview cards link into the sections. Main-site sections show a note "Main site shop is not set up
on this server" when the shop API answers 503.

Moved screens keep their behaviour and strings; their inline styles/`alert()`/`prompt()` become the
admin's components (form fields, dialogs, inline errors, a toast for saves). Admin strings move with
them: the `admin.*`, `adminStore.*` and relevant `promo.*` keys of the 5 club locale files are copied
into `apps/admin/src/i18n/{en,de,fr,cs,zh}.json`; new strings exist in all 5.

Not moved (stays in context on the club): community moderation (block member, delete photo/comment).

## Club copy integration

`apps/frontend`: when `VITE_ADMIN_URL` is set, the sidebar's admin links ("Claim requests",
"Store content") open the new admin (same tab) instead of `/admin` and `/admin/store`. The club's own
admin pages stay in the code (the live club keeps using them until it moves). Set on the zai-expe copy
only.

## Deploy

- Dokploy app `zai-admin`, Dockerfile `apps/admin/Dockerfile`, context repo root, frozen lockfile,
  `--filter zai-admin...`, runtime `node apps/admin/server.mjs` on port 3000 as the `node` user.
- Env: `ZAI_API_URL=http://zai-zaiclub-dv1x8g:3000`; build args none required
  (`VITE_COMPANY_ID`, `VITE_ENV_LABEL` optional, read at build).
- Domain `zai-admin.qwilon.com` (A record exists) with HTTPS (Let's Encrypt).
- Club copy: `ADMIN_URL=https://zai-admin.qwilon.com`, `VITE_ADMIN_URL=https://zai-admin.qwilon.com`.
- WalletTwo may restrict which sites can host its login frame; if sign-in fails on the new address,
  the owner adds it in WalletTwo's company settings.

## Error handling

- API unreachable → section-level "Could not load — Retry"; proxy answers 502 JSON
  `{ error: 'api_unreachable' }` when the club API is down.
- 403 on an admin call (role removed) → sign-out with "This account has no admin access".
- Saves show inline errors next to the form (server codes translated as today).

## Testing

- `apps/admin` Vitest: proxy server (forwards method/body/auth, appends X-Forwarded-For, 502 when
  the API is down, never proxies non-`/api` paths, SPA fallback, headers); session logic (store,
  refresh once then retry, sign-out on failure, role gate); i18n key parity across the 5 files.
- `tsc` + `vite build` for `apps/admin` and `apps/frontend`.
- API test for the `ADMIN_URL` email link.
- Browser on Dokploy: sign-in (owner), every section loads, one write per section on the preview DB
  (create + archive a draft deal; adjust stock; mark an order shipped/undo; grant 1 point and see it
  in history; create + delete a draft promo; validate nothing live — claim review checked read-only).

## Out of scope

New roles, community moderation, payment tests (owner: after everything is built), live club switch.
