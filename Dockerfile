# The Enemy Within: a self-contained Next.js server (output: "standalone") and the live-play API (apps/api, NestJS),
# both started in the one container.
# The database and uploaded media live in DATA_DIR (/data), a persistent volume on the host (see fly.toml).

FROM public.ecr.aws/docker/library/node:22-bookworm-slim AS deps
WORKDIR /app
# Tools to compile better-sqlite3 if no prebuilt binary matches.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY legacy/apps/web/package.json legacy/apps/web/
COPY legacy/apps/api/package.json legacy/apps/api/
# The workspace's packages (domain, engine, services…) have dependencies of their own (zod): pnpm installs those only
# for the packages it can see, so they come in whole (a new package needs nothing here).
COPY packages packages
COPY legacy/packages legacy/packages
RUN pnpm install --frozen-lockfile

FROM public.ecr.aws/docker/library/node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY --from=deps /app ./
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# The build must not touch the real data: give it a scratch data folder.
RUN DATA_DIR=/tmp/build-data pnpm --filter @tew/web build
# The API: compiled, then its production packages gathered into one folder (it uses no workspace packages).
RUN pnpm --filter @tew/api build && pnpm --filter @tew/api deploy --prod --legacy /app/api-out

FROM public.ecr.aws/docker/library/node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=8080 HOSTNAME=0.0.0.0 DATA_DIR=/data API_PORT=3001 API_URL=http://127.0.0.1:3001
# The monorepo's standalone output: the app's server under legacy/apps/web, the root's node_modules beside it.
COPY --from=build /app/legacy/apps/web/.next/standalone ./
COPY --from=build /app/legacy/apps/web/.next/static ./legacy/apps/web/.next/static
COPY --from=build /app/legacy/apps/web/public ./legacy/apps/web/public
COPY --from=build /app/api-out ./api
COPY --from=build /app/legacy/apps/api/dist ./api/dist
EXPOSE 8080 3001
# The API in the background: if it stops, play pages fall back to refreshing every 3 seconds.
CMD ["sh", "-c", "node api/dist/src/main.js & exec node legacy/apps/web/server.js"]
