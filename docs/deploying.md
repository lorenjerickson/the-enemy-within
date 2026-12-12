# Deploying (Fly.io)

The app runs as one Docker container on Fly.io, with a volume at `/data` for the SQLite database and uploaded
media (`DATA_DIR`). The container runs two processes: the web app (port 8080) and the live-play API (port 3001,
`legacy/apps/api`), which play pages connect to for live updates; if it's down they refresh every 3 seconds instead. Every push to `main` is checked and deployed by `.github/workflows/deploy.yml`.

## First time

1. Install `flyctl` and sign in: `fly auth login`.
2. Create the app without deploying (keep the `fly.toml` in the repo; change `app` if the name is taken):
   `fly launch --no-deploy --copy-config`
3. Create the volume (1 GB is plenty to start; media is ~200 MB): `fly volumes create tew_data --size 1 --region sjc`
4. Optional settings: `fly secrets set APP_URL=https://<app>.fly.dev` (invite links), `SMTP_URL=…`, `MAIL_FROM=…`,
   `OPENAI_API_KEY=…` (image generation).
5. The live-play API's key, shared by the web app and the API: `fly secrets set API_KEY=<a long random string>`
   (for example from `openssl rand -hex 24`). Without it both use a development key.
6. Make a deploy token and add it to GitHub (Settings › Secrets and variables › Actions) as `FLY_API_TOKEN`:
   `fly tokens create deploy`
7. Push to `main` (or run the Deploy workflow by hand).

## Checking live updates after a deploy

Open `https://<app>.fly.dev:3001/socket.io/?EIO=4&transport=polling`: a line starting `0{"sid":` means the API is up.
On /play, DevTools' Network tab should show page refreshes (`_rsc`) only when something changes (and every 30 s),
not every few seconds, and no POST /play every second.

## Moving the campaign over

1. Locally: Campaign › Overview › **Export campaign (.zip)**.
2. On the server: open the site, create the GM account (`/setup`), then Campaign › Overview › **Import** the zip
   (tick "Replace everything"). You're logged out; log in with your local GM account.

Session data (game nights and their log, pings, rolls, round plans, encounters) isn't exported.

# The new apps (G7)

Everything above is the frozen app, which production keeps running until the cut-over. The new solution runs as
separate Fly apps. **Local** development is unchanged: `.env.local` (from `.env.example`) and `docker-compose.yml`.

| Environment | Web | API | Database | Media |
|---|---|---|---|---|
| Local | `pnpm dev`, port 3100 | port 3001 | PostgreSQL in Docker (5433) | RustFS in Docker (9100) |
| Staging | `wanderlust-staging` | `wanderlust-staging-api` | `wanderlust-staging-db`: our own PostgreSQL 18 (Loren, 2026-12-11) | its own Tigris bucket |
| Production | the frozen app until the cut-over; then `wanderlust` | `wanderlust-api` | chosen before the cut-over (Managed Postgres tried first) | the Tigris bucket made 2026-12-11 |

Settings never go in the repository: on Fly they're each app's secrets (`fly secrets set -a <app> NAME=value`). Each
service refuses to start if one is missing and names it. Non-secret settings (addresses) are in the apps' `fly.toml`.

## Staging, the first time (Loren)

These create paid resources (roughly $6 to $20 a month in all, mostly stopped when idle) and need your accounts. Keep
every password and key they print in your password manager: Fly doesn't show secrets again.

1. **The database.**
   ```
   fly apps create wanderlust-staging-db
   fly volumes create wanderlust_staging_pg -a wanderlust-staging-db -r sjc -s 1
   fly secrets set -a wanderlust-staging-db --stage POSTGRES_PASSWORD=<new> OWNER_PASSWORD=<new> APP_PASSWORD=<new>
   (cd packages/db/fly && fly deploy)
   ```
   Make each password with `openssl rand -hex 24`. The roles are made on its first start.
2. **The two apps, their addresses, and the bucket.**
   ```
   fly apps create wanderlust-staging-api
   fly apps create wanderlust-staging
   fly ips allocate-v4 --shared -a wanderlust-staging-api && fly ips allocate-v6 -a wanderlust-staging-api
   fly ips allocate-v6 --private -a wanderlust-staging-api
   fly ips allocate-v4 --shared -a wanderlust-staging && fly ips allocate-v6 -a wanderlust-staging
   fly storage create -a wanderlust-staging-api -n wanderlust-staging-media
   ```
   The private address is how the web app reaches the API (Flycast). `fly storage create` sets the bucket's secrets
   (`AWS_*`, `BUCKET_NAME`) on the API. The cut-over needs those keys on your Mac: save what it prints, or read them back later (see the cut-over below).
3. **The API's secrets.**
   ```
   fly secrets set -a wanderlust-staging-api --stage \
     DATABASE_URL=postgres://wanderlust_app:<APP_PASSWORD>@wanderlust-staging-db.internal:5432/wanderlust \
     DATABASE_OWNER_URL=postgres://wanderlust_owner:<OWNER_PASSWORD>@wanderlust-staging-db.internal:5432/wanderlust \
     AUTH0_DOMAIN=<tenant> AUTH0_AUDIENCE=<API identifier> \
     RESEND_API_KEY=<key> MAIL_FROM=<sender on the Resend domain> FIRST_ADMIN_EMAIL=<your email>
   ```
4. **The web app's secrets** (the same Auth0 application as locally, or a new one for staging):
   ```
   fly secrets set -a wanderlust-staging --stage AUTH0_DOMAIN=<tenant> AUTH0_AUDIENCE=<API identifier> \
     AUTH0_CLIENT_ID=<id> AUTH0_CLIENT_SECRET=<secret> AUTH0_SECRET=<openssl rand -hex 32>
   ```
5. **Auth0**, in the application's settings: add `https://wanderlust-staging.fly.dev/auth/callback` to Allowed Callback
   URLs, and `https://wanderlust-staging.fly.dev` to Allowed Logout URLs and Allowed Web Origins.
6. **GitHub**, in the repository's settings: a secret `FLY_STAGING_TOKEN` (from `fly tokens create org`, or skip it if
   `FLY_API_TOKEN` is already an organisation token), then a variable `STAGING_ENABLED` set to `true`.
7. Push `main` (or run the Deploy workflow by hand). CI deploys the API (its release command runs the migrations), then
   the web app. Check https://wanderlust-staging.fly.dev/health and https://wanderlust-staging-api.fly.dev/health.

After that, every push to `main` deploys staging after the checks, beside the frozen app.

## The cut-over (`pnpm cutover`)

`pnpm cutover --target staging --dry-run` checks every step and changes nothing. A real run backs up the frozen app's
database and media into `data/cutover/<target>-<time>/` (ignored by git), copies the media into the target's bucket
as a world's library, and then, until the importer (F8), stops before importing: nothing is switched.

The target's settings come only from your shell, never from `.env.local`, so a production run can't use local
values. For staging, in one terminal `fly proxy 15432:5432 -a wanderlust-staging-db`, then in another:
```
export DATABASE_URL=postgres://wanderlust_app:<APP_PASSWORD>@localhost:15432/wanderlust
export DATABASE_OWNER_URL=postgres://wanderlust_owner:<OWNER_PASSWORD>@localhost:15432/wanderlust
export AWS_ENDPOINT_URL_S3=https://fly.storage.tigris.dev BUCKET_NAME=wanderlust-staging-media \
  AWS_ACCESS_KEY_ID=<saved> AWS_SECRET_ACCESS_KEY=<saved> AWS_REGION=auto
pnpm cutover --target staging --world <world id>
```
The bucket's values are the staging API's own secrets, not the ones in `.env.local` (those are the local RustFS's). If
you didn't save what `fly storage create` printed, read them from the API (they print in your terminal only):
```
fly ssh console -a wanderlust-staging-api -C "printenv AWS_ENDPOINT_URL_S3 BUCKET_NAME AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY"
```
The world must exist on staging (made in the app, by its GM). Production's cut-over is the same, after F8.
