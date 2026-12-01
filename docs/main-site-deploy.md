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
