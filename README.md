# zai

The digital home of [zai](https://zai.ch), the Swiss maker of handcrafted skis, founded in Disentis in 2003.

This repository holds two public sites and the back office that runs them both:

- **The main site** presents the brand, sells apparel and accessories, and takes requests for skis.
- **The zai Experience Club** is the members' platform: owners register their products, join events and earn rewards.
- **The admin** is where the zai team manages products, orders, events, stories and members.

![The zai main site](docs/images/main-home.jpg)

| Collection | Events | Experience Club |
| --- | --- | --- |
| ![Collection page](docs/images/main-collection.jpg) | ![Events page](docs/images/main-events.jpg) | ![Experience Club home page](docs/images/club-home.jpg) |

## What it does

### Main site

- Collection with filters, detailed ski pages and a ski matchmaker quiz
- Bag and card checkout for apparel and accessories, with delivery fees by destination and stock held for 30 minutes while the buyer pays
- Ski requests: skis are not sold online, so buyers send a request and the zai team follows up
- Free and paid events, which members register for with their club account
- Journal, dealer list and pages about the brand

### Experience Club

- **Products:** members claim their skis and gear with proof of purchase, and the team reviews each claim. Approved products are recorded on the Polygon blockchain. Recent ski purchases can activate insurance.
- **Points and tiers:** 1 point per CHF, EUR or USD spent on physical zai goods. Each point is worth CHF 0.01. The tiers are White, Blue, Red, Black and Diamond, and each one unlocks an event voucher.
- **Deals and collectibles:** member offers paid by card, with points, or both.
- **Events and community:** registration, member profiles, a photo gallery and news.
- Available in English, German, French, Czech and Chinese

### Admin

- Main-site products, stock, orders and ski requests
- Club claims, deals, collectibles, orders, points and promotions
- Stories and events, each published on the club, the main site or both
- Admin accounts and a page that checks the server's configuration

## How it fits together

```mermaid
flowchart LR
  visitor([Visitors]) --> main[Main site<br/>Next.js]
  member([Members]) --> club[Experience Club<br/>React]
  team([zai team]) --> admin[Admin<br/>React]

  main --> api[Club API<br/>Node.js, Express]
  club --> api
  admin --> api
  api -. refreshes pages .-> main

  api --> db[(PostgreSQL)]
  api --> stripe[Stripe<br/>payments]
  api --> wallet[WalletTwo<br/>sign-in, product records]
  api --> mail[E-mail]
  api --> ipfs[Pinata<br/>images]
```

There is one API and one database. The main site never talks to the database: it reads products, events and stories from the API, and the API tells it to refresh when something changes in the admin.

## What's in the repository

| Folder | Contents | Built with |
| --- | --- | --- |
| [`apps/main`](apps/main) | Main site and shop | Next.js 16, React 19, TypeScript |
| [`apps/frontend`](apps/frontend) | Experience Club | React 18, Vite, TypeScript |
| [`apps/admin`](apps/admin) | Admin | React 18, Vite, TypeScript |
| [`apps/mobile`](apps/mobile) | Mobile app for the club, not deployed with the sites | Expo, React Native |
| [`api`](api) and [`server.js`](server.js) | API for all of the above; also serves the built club | Node.js, Express, PostgreSQL |
| [`packages/shared`](packages/shared) | Types and constants used by the mobile app | TypeScript |
| [`scripts`](scripts) | Shop seed and Stripe account tools | Node.js |
| [`tests`](tests) | API and club tests | Vitest |
| [`docs`](docs) | Deployment notes, designs and plans | |

## Run it locally

You need Node.js 24, pnpm 8 (through Corepack) and Docker for a local database. The commands are for PowerShell.

**1. Install**

```powershell
corepack pnpm@8.15.9 install
```

**2. Start a database**

```powershell
docker run -d --name zai-dev-db -e POSTGRES_USER=zai -e POSTGRES_PASSWORD=zai -e POSTGRES_DB=zai -p 127.0.0.1:5432:5432 postgres:16-alpine
```

**3. Fill the shop and start the API** on port 3001. The seed creates the tables and adds the catalogue, sample events and stories.

```powershell
$env:DATABASE_URL = "postgres://zai:zai@localhost:5432/zai"
$env:JWT_SECRET = "any-long-random-text"
$env:PORT = "3001"
node scripts/seed-shop.mjs
node server.js
```

Only run the seed on a local database, never on a live one.

**4. Start the site you want to work on**, each in its own terminal.

Main site, on http://localhost:3000:

```powershell
$env:ZAI_API_URL = "http://localhost:3001"
corepack pnpm@8.15.9 --filter zai-main dev
```

Experience Club, on http://localhost:5173:

```powershell
$env:VITE_API_URL = "http://localhost:3001"
corepack pnpm@8.15.9 --filter zai-frontend dev
```

Admin, on http://localhost:5174:

```powershell
corepack pnpm@8.15.9 --filter zai-admin dev --port 5174
```

This is enough to browse the main site. Signing in, paying, sending e-mail and uploading images each need the keys below.

## Configuration

Secrets are set as environment variables on the server and never committed.

| For | Variables | Set on |
| --- | --- | --- |
| Database and sessions (required) | `DATABASE_URL`, `JWT_SECRET`; `DATABASE_SSL=true` if the database needs SSL | API |
| Sign-in and product records | `WALLETTWO_API_KEY`, `CHAIN_ID` | API |
| Payments | `STRIPE_SECRET_KEY`, `STRIPE_CONNECTED_ACCOUNT_ID`, `STRIPE_DIRECT_CHARGES`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `PLATFORM_FEE_PERCENT` | API |
| Payment form | `VITE_STRIPE_PUBLIC_KEY` | API, club, main site |
| Images | `PINATA_JWT`, `PINATA_GATEWAY` | API |
| E-mail (Microsoft 365 or SMTP) | `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `SMTP_*`, `MAIL_FROM` | API |
| Ski insurance | `SAS_API_URL`, `SAS_USERNAME`, `SAS_PASSWORD`, `SAS_PARTNER_ID` | API |
| Refreshing the main site | `MAIN_SITE_URL`, `MAIN_REVALIDATE_SECRET` | API |
| Where the API is | `ZAI_API_URL` | Main site, admin |
| Main site | `REVALIDATE_SECRET` (same value as `MAIN_REVALIDATE_SECRET`), `NEXT_PUBLIC_CLUB_URL` | Main site |

Variables starting with `VITE_` or `NEXT_PUBLIC_` are normally fixed when a site is built, so changing one means building again. The [deployment notes](docs/main-site-deploy.md) cover the exceptions and the optional settings.

## Tests

```powershell
corepack pnpm@8.15.9 test
```

```powershell
corepack pnpm@8.15.9 --filter zai-main test
```

```powershell
corepack pnpm@8.15.9 --filter zai-admin exec vitest run
```

The first command covers the API and the club. Its database tests are skipped unless `TEST_DATABASE_URL` is set. They delete rows, so they only accept a local database whose name ends in `_test`.

## Deployment

The main site, the club with its API, and the admin run as three services on Dokploy, next to a PostgreSQL database. Pushing to the `shop-backend` branch updates the preview:

| | Preview |
| --- | --- |
| Main site | https://zai-main.qwilon.com |
| Experience Club | https://zai-expe.qwilon.com |
| Admin | https://zai-admin.qwilon.com |

The main site and the admin are built from their own Dockerfiles, and the club with Nixpacks. When a change touches both the API and the main site, deploy the API first. Everything else is in the [deployment notes](docs/main-site-deploy.md).

---

Built by [OnChain Labs](https://onchainlabs.ch) for zai. The code is public to read; all rights reserved.
