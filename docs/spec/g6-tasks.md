# G6 task list: media in object storage

The green-field plan's G6 ([greenfield-plan.md](../greenfield-plan.md)), Phase 6 of the productization plan: images,
audio and video in object storage, an asset library in the API, existing media moved with every reference checked.
The signed-off spec: G0b M26 (a media asset, referenced by artifacts), G0d D22b (`media_asset` as an artifact, the
bytes in object storage, the row what everything references) and D22a (usage: media bytes per world per day), G0e
API-21 (a signed upload URL, the browser uploads directly, then the asset is registered; downloads are signed URLs
too). **This list is G6's scope: anything not on it goes to BACKLOG.md.** Drafted 2026-12-12, approved by Loren 2026-12-12 (Tigris).

Today the frozen app keeps its media as files on the server's disk (`/data/images` on the Fly volume, 254 files,
about 360 MB locally: portraits, tokens, backgrounds, map images, tiles and ambient audio), served by the app itself.
G6 gives the new app a media library per world whose bytes live in object storage, and copies the old files across,
checked, so the importer (F8) can point the imported world at them.

## What Loren can try at the end

In the new app (`pnpm dev`, signed in as a world's GM):

1. **A world's media library.** A **Media** tab beside Items shows the world's images, audio and video as a card
   grid, filtered by kind and by use (portrait, token, background, map, tile, ambient). **Upload** takes a file from
   the computer (dragged in or picked), shows its progress, and adds it as a card; images show as thumbnails, audio
   and video play in place. Each card has its name, kind, size and who added it; **Rename** and **Remove** (with the
   app's own dialog).
2. **Media in use.** An item's **Image** is picked from the library (or uploaded from there), and shows on the item.
   Removing an asset something uses is refused with what uses it.
3. **Only the world's.** Another GM can't see, upload to or link to the world's media; a direct link to a file
   expires after a while (a signed URL), so a copied link doesn't leak the library.
4. **The old media, copied and checked.** `pnpm media:copy` copies the frozen app's files into object storage as a
   world's assets and writes a report: every file copied (with its size and checksum), and every reference in the
   old database (items, creatures, characters, maps, levels, tiles, ambient sounds) checked against them: found, or
   missing, by name. Run twice, it copies nothing new.
5. `pnpm test`, `pnpm typecheck` and `pnpm build` pass; `pnpm api:demo` gains the media story.

Not deployed (G7): production's copy is run at cut-over, by the same command. Production keeps running the frozen app.

## Decisions I've taken (say if you want any changed)

1. **Where the bytes live: Tigris**, Fly.io's own S3-compatible object storage (made with `fly storage create`, billed
   with Fly, no egress charges), since the app deploys to Fly. Locally, **MinIO** in `docker-compose.yml` beside
   PostgreSQL, so development needs no account. The API talks S3 through the AWS SDK, so the provider is a setting,
   not code (Cloudflare R2 or AWS S3 would work the same). *This is the one choice I'd like your word on.*
2. **One private bucket**; each asset's key is `worlds/{worldId}/{assetId}`, never its file name. Nothing is public:
   the browser gets signed URLs (upload: 10 minutes; view: 1 hour), issued only after the world's rights are proved.
3. **The upload is direct** (API-21): the API checks the kind, type and size first (images up to 20 MB, audio 50 MB,
   video 500 MB; types: PNG, JPEG, WebP, GIF, SVG; MP3, OGG, WAV; MP4, WebM), then registers the asset only once
   the object is there with the size it said. An upload never registered is cleared after a day.
4. **An asset is an artifact** (D22b): it has an identity, a name and a world, and a campaign can't change a world's
   asset, only use it. Its bytes never change: a new picture is a new asset, so a replay shows the portrait a
   character had then (s:78).
5. **Usage is counted** (D22a): bytes stored and served, per world per day, for the admin's usage view later.
6. **Thumbnails** are the browser's job for now (the image scaled down in its card); generated thumbnails come later
   if the library gets slow.
7. **The copy keeps the old file names as each asset's original name** and records old name → asset id in its
   report, which the importer (F8) uses to rewrite references. G6 rewrites nothing in the frozen app.

## Screen wording (for your review with the list)

- Tab: **Media**. Empty: "No media yet. Upload images, audio or video to use in this world."
- Filters: **All**, **Images**, **Audio**, **Video**; uses: **Portraits**, **Tokens**, **Backgrounds**, **Maps**,
  **Tiles**, **Ambient sound**.
- **Upload** (or drop files here). While uploading: "Uploading {name}: {percent}%". Refusals: "{name} is too large
  (the most for {kind} is {limit})." · "{name} isn't a kind of file the library takes."
- Card: {name} · {kind}, {size} · Added by {who}. **Rename**, **Remove**.
- Remove dialog: "Remove {name}?" / "It's not used anywhere. This can't be undone." Refused: "{name} is used by
  {count} things: {first few}. Change those first."
- Item form: **Image**: **Choose from media** / **Upload new** / **No image**.

## Tasks

1. **Contracts**: media kinds, uses, limits; the upload request and answer, registration, the asset view, the list
   with its filters, rename, remove. *Review point.*
2. **Object storage**: MinIO in docker-compose (bucket made on start), the storage interface (signed upload, signed
   view, head, delete) with an S3 implementation and an in-memory one for tests; settings in `.env.example`.
3. **The store**: `media_asset` and its artifact row, migration with row-level security by world; the contract tests
   on both implementations (one world's media never seen from another; a used asset can't be removed).
4. **The API** (API-21): uploads, registration (checked against the object), list, view URL, rename, remove; usage
   counted; uploads never registered cleared.
5. **The client**: `world(w).media` (list, upload with progress, rename, remove).
6. **Screens**: the Media tab and its cards, upload with progress, the item form's image picker.
7. **The copy**: `pnpm media:copy` (from a folder of old files and the old database to a world's assets, with its
   report; run again, copies nothing new). Tried on a copy of the local data.
8. **Access end to end** on PostgreSQL and MinIO: another GM refused at every step; an expired link refused.
9. **The demo**: `pnpm api:demo` gains the media story.
10. **Journeys in the browser**: upload, filter, play audio, pick an item's image, remove (used and unused).
11. **Close-out**: full checks; `git diff main -- legacy` empty; BACKLOG updated; a report to Loren; merge on his word.

## Not in G6 (where it goes)

- Generating artwork with OpenAI into the library (A10): F2, with the catalogue's editors.
- Creatures', characters', maps' and tiles' pickers: with their screens (F2, F3, F4).
- Rewriting the old references to the new assets, and running the copy on production: F8 (the importer and cut-over).
- Making the Tigris bucket on Fly and its secrets: G7 (deployment).
- Media in export bundles (API-20): with export and import.
