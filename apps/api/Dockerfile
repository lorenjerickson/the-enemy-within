# The new API (apps/api, NestJS) as its own service (G7). Built from the repository root:
#   docker build -f apps/api/Dockerfile .
# The workspace's packages are TypeScript source and NestJS needs decorators, so it runs through tsx, as locally.
# Settings come from the environment (Fly secrets; docs/deploying.md); the start refuses with any missing (settings.ts).
# Migrations: Fly's release command runs `node --experimental-transform-types packages/db/src/migrate.ts` (fly.toml).

FROM public.ecr.aws/docker/library/node:24-bookworm-slim
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages packages
COPY apps/api apps/api
# Only the API and the workspace packages it uses (not the frozen app's).
RUN pnpm install --frozen-lockfile --filter "@wanderlust/api..."
ENV NODE_ENV=production API_PORT=3001
EXPOSE 3001
WORKDIR /app/apps/api
CMD ["node", "--import", "tsx", "src/main.ts"]
