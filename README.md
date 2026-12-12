# Wanderlust

A bespoke virtual tabletop for one campaign. A pnpm + Turborepo monorepo: the new apps are in `apps/` (`api`, NestJS on
port 3001; `web`, Next.js on port 3100), their packages in `packages/`, and the frozen old app in `legacy/` (see
`AGENTS.md` and `BACKLOG.md`).

## Starting from a clean slate

You need:

- **Node 22.9 or newer** (`.nvmrc` says 22; `nvm install && nvm use`). Older Node fails with
  `bad option: --experimental-transform-types` or `--env-file-if-exists`, and `pnpm install` refuses it.
- **pnpm 10.12.4** (`corepack enable` picks up the version in `package.json`).
- **Docker** with Compose, for the local PostgreSQL 18 (port 5433).
- An **Auth0 development tenant** for sign-in (see `docs/spec/g2-tasks.md`), and optionally a Resend key for mail.

Then:

```bash
git clone <repository> wanderlust && cd wanderlust
nvm install && nvm use
corepack enable
pnpm install
cp .env.example .env.local     # then fill in the Auth0 values, FIRST_ADMIN_EMAIL and APP_BASE_URL
pnpm dev                       # starts the database, runs the migrations, then the API and the web app
```

`pnpm dev` runs `pnpm db:up` (Docker; the first start creates the database roles from `packages/db/docker`),
`pnpm db:migrate`, then both apps. Open http://localhost:3100 and sign in with `FIRST_ADMIN_EMAIL`: that account
becomes the first admin and GM, and invites everyone else. There is no seed data; make a world from the home page.

`.env.local` at the root is the only settings file; it is git-ignored, so never commit it. The database values in
`.env.example` match `docker-compose.yml` and are for development only.

## Everyday commands

| Command | What it does |
|---|---|
| `pnpm dev` | Database, migrations, API and web app |
| `pnpm test` / `pnpm typecheck` / `pnpm build` | Every package (the database tests need `pnpm db:up`) |
| `pnpm db:migrate` | Apply new migrations |
| `pnpm db:reset` | Throw the local database away and start it empty (then `pnpm db:migrate`) |
| `pnpm api:demo` | The API's story on a fresh throwaway database, in the terminal |
| `pnpm dev:legacy` | The frozen old app |

On Windows, use WSL 2 (Ubuntu) with Docker Desktop's WSL integration, and clone inside WSL's file system.
