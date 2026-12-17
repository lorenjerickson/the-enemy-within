# The new web app (apps/web, Next.js) as its own service (G7). Built from the repository root:
#   docker build -f apps/web/Dockerfile .
# A standalone Next.js server (next.config.ts): only what it needs is copied into the image it runs from.
# Settings come from the environment at start (Fly secrets; docs/deploying.md); the start refuses with any missing
# (instrumentation.ts). It reaches the API through API_URL, on Fly's private network.

FROM public.ecr.aws/docker/library/node:24-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages packages
COPY apps/web apps/web
# Only the web app and the workspace packages it uses (not the frozen app's).
RUN pnpm install --frozen-lockfile --filter "@wanderlust/web..."
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @wanderlust/web build

FROM public.ecr.aws/docker/library/node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3100 HOSTNAME=0.0.0.0
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
EXPOSE 3100
CMD ["node", "apps/web/server.js"]
