# The zai admin app, built from the monorepo. Build context = repository root:
#   docker build -f apps/admin/Dockerfile -t zai-admin .
# Runtime env: ZAI_API_URL (club API, internal URL). Listens on 3000.
FROM node:24-bookworm-slim AS build
ENV PNPM_HOME=/pnpm COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/admin/package.json apps/admin/
RUN corepack pnpm@8.15.9 install --frozen-lockfile --filter zai-admin... \
      --reporter=append-only --config.confirmModulesPurge=false
COPY apps/admin apps/admin
ARG VITE_COMPANY_ID
ARG VITE_ENV_LABEL
# Main site's public address: product images are stored as main-site paths (/assets/...).
ARG VITE_MAIN_SITE_URL
RUN corepack pnpm@8.15.9 --filter zai-admin build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/admin ./apps/admin
WORKDIR /app/apps/admin
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
