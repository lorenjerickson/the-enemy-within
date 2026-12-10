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
