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
