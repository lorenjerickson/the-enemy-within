# G7 task list: deployment

The green-field plan's G7 ([greenfield-plan.md](../greenfield-plan.md)), Phase 7 of the productization plan: separate
services in Docker, environments, the cut-over script. **This list is G7's scope: anything not on it goes to
BACKLOG.md.** Drafted 2026-12-11, approved by Loren 2026-12-11 (after questions on the cost of separate apps and on local settings: local development keeps .env.local).

Today one Fly machine (`the-enemy-within`) runs the frozen app (Next.js and its live-play API) on a SQLite volume, and
every push to main runs the checks and deploys it. The new apps (apps/web, apps/api) run only on Loren's Mac. G7 puts
them on Fly as their own services in a **staging** environment, deployed on every push like the frozen app, and builds
the script that will switch production over once the importer (F8) exists. Production keeps running the frozen app.

## What Loren can try at the end

1. **Staging, live.** The new app at its own address (`wanderlust-staging.fly.dev`), signing in with Auth0 (email code
   through Resend), making a world, items, and uploading media to its own Tigris bucket. Its API is a separate Fly app
   on the same private network, with PostgreSQL behind it.
2. **Deploys by push.** `git push origin main` runs the checks, then deploys the frozen app (as now) and staging's two
   apps. Database migrations run before the new API starts; a failed migration stops the deploy and leaves the
   running version up.
3. **Health.** Each new service answers a health check, and refuses to start with a setting missing, naming it.
4. **The cut-over, rehearsed.** `pnpm cutover --target staging --dry-run` lists each step and checks it can run;
   without `--dry-run` it does them against staging: back up the frozen app's SQLite database and media from its
   volume, copy the media into the target's bucket (`media:copy`), import (F8's step: until F8 it stops here and says
   so), and finally point the address at the new app. Production's cut-over is the same command, run after F8.
5. `docs/deploying.md` says what each environment is, every setting and where it comes from, and what Loren runs once.
6. `pnpm test`, `pnpm typecheck` and `pnpm build` pass; CI also builds the new apps' Docker images.

## Decisions I've taken (say if you want any changed)

1. **Separate Fly apps per service**: `wanderlust-staging` (web, Next.js standalone) and `wanderlust-staging-api`
   (NestJS), each with its own Dockerfile and `fly.toml` in its app folder, built from the repository root. The web
   app calls the API over Fly's private network; browsers reach the API's live gateway on its public address.
2. **PostgreSQL: Fly Managed Postgres** (backups, high availability and pooling included), the cheapest plan for
   staging. Fly announced a development plan at about $4 a month in November 2026; Basic is $38. I haven't confirmed
   today's price, so check it when you create it.
3. **Environments: local, staging, production.** Production stays the frozen app until the cut-over; its new apps
   (`wanderlust`, `wanderlust-api`) are made at cut-over, from the same files.
4. **Buckets:** the Tigris bucket you made goes to production. Staging gets its own, so rehearsals never touch it.
5. **Secrets stay with Fly.** You set them with `fly secrets set` (the docs list each one); I never see them. The
   frozen app's deploy, Dockerfile and fly.toml stay as they are.
6. **Migrations** run as each API deploy's release command, using the database owner's connection; the app itself
   connects as the restricted role, as locally.

## What Loren runs once (it costs money or needs your accounts)

Create the two staging apps, the staging Postgres cluster and the staging bucket (`fly apps create`, `fly mpg create`,
`fly storage create`); set their secrets; add staging's address to the Auth0 application's callback and logout URLs.
I'll give the exact commands when the files are ready.

## Tasks

1. Health checks and settings checks at start (API and web).
2. Dockerfiles for apps/api and apps/web; built in CI beside the frozen app's.
3. `fly.toml` for the two staging apps; migrations as the API's release command.
4. CI deploys staging after the checks, beside the frozen app's deploy.
5. `docs/deploying.md`: environments, settings, one-time steps.
6. The cut-over script (`pnpm cutover`), with `--dry-run`, tests for its steps, the import step left to F8.
7. Staging up (after your one-time steps) and journeys in a browser there; a rehearsal on staging.
8. Close-out: checks, BACKLOG, report.
