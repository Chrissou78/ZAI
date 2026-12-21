# The main site (zai-main), built from the monorepo.
# Build context = repository root:
#   docker build -f apps/main/Dockerfile -t zai-main .
# Runtime env: ZAI_API_URL (club API with /api/shop), REVALIDATE_SECRET,
# NEXT_PUBLIC_* (see apps/main/.env.example). Listens on port 3000.

FROM node:24-bookworm-slim AS build
ENV PNPM_HOME=/pnpm \
    NEXT_TELEMETRY_DISABLED=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app

# Manifests first so the dependency layer is cached until they change. Only
# zai-main's manifest is needed: it has no workspace dependencies.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/main/package.json apps/main/
RUN corepack pnpm@8.15.9 install --frozen-lockfile --filter zai-main... \
      --reporter=append-only --config.confirmModulesPurge=false

COPY apps/main apps/main
# NEXT_PUBLIC_* values are written into the pages at build time, so they must be
# build arguments (Dokploy: Build-time Arguments); set only at run time they are
# ignored and the defaults in src/lib/club.ts and AccountPanel.tsx are used.
ARG NEXT_PUBLIC_CLUB_URL
ARG NEXT_PUBLIC_WALLETTWO_COMPANY_ID
RUN corepack pnpm@8.15.9 --filter zai-main build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
WORKDIR /app
# pnpm links apps/main/node_modules into /app/node_modules/.pnpm, so both go.
# Owned by node: at run time Next writes its fetch cache and revalidated pages
# under apps/main/.next (cache/fetch-cache, server/route-cache).
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/main ./apps/main
WORKDIR /app/apps/main
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000"]
