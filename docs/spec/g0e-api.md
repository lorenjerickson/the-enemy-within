# G0e. The API

**Status: approved by Loren, 2026-12-10.** Part of G0 ([greenfield-plan.md](../greenfield-plan.md)). How the UI and the outside reach the model: addresses,
sign-in and rights, authoring, commands, queries, live updates, playback, export and import, administration, and the
typed client the UI uses. Built on the approved [g0b-domain-model.md](g0b-domain-model.md),
[g0c-run-as-events.md](g0c-run-as-events.md) and [g0d-schema.md](g0d-schema.md); NestJS is the platform (plan), and
`apps/api` already has its first gateway.

**What this is and isn't.** The API's resources, commands, queries and messages, as rules and shapes; not every
field (the contracts package holds those, API-1 below), not the screens (Tier 2), not the engine (G5).

**Reading it:** rules are numbered API-1, API-2… (G0a's capabilities are cited as G0a A3 and so on). In
brackets, where a rule comes from: G0b (M4…), G0c (EV47…), G0d (D23…), G0a (E9…), the plan. Questions for Loren are
in section 12.

## 0. The language

| Term | Meaning |
|---|---|
| Contract | The shared, typed definition of a command, a query, an update or an error, used by both the API and the client (API-1). |
| Query | A request to read: a view of state shaped for a screen, filtered for its viewer (API-15). |
| View | What a query returns: folded artifacts and run state in the UI's terms, filtered for the viewer (API-15, EV23). |
| Typed client | The UI's only way to reach the API, with methods in the UI's own terms (API-23, plan G0). |

Command, event, update, playback and the rest are as in G0b and G0c.

## 1. The shape in one page

- **Everything is addressed by scope:** `/worlds/:w/campaigns/:c/runs/:r/…`, proved on every request (EV47).
- **Sign-in is Auth0;** every request carries an Auth0 access token; the API maps it to an account and works out
  rights from authorship and scope (M3, M4), then sets the database's row-level security for the transaction (D23).
- **Authoring is resources** (drafts, revisions, versions, links), edited with optimistic concurrency.
- **Play is commands:** one endpoint per run takes a command, handles it (EV7) and answers accepted, with the
  position, or refused, with why.
- **Reading is queries** that return views shaped for screens, filtered for the viewer.
- **Live updates come over one socket per screen,** a room per run; each update carries the position it brings the
  screen to, so a reconnect catches up (EV23).
- **The UI never sees any of this directly:** it calls the typed client, whose methods are in the UI's terms.

## 2. Contracts and transport

- **API-1. One contracts package,** `@wanderlust/contracts`: every command, query, view, update and error as a zod schema with
  its TypeScript type. NestJS validates requests with it; the typed client is built on it; nothing is generated, and
  an OpenAPI description is produced from the schemas for reference only. **Contract-first** (Loren, 2026-12-10): every slice
  starts by writing its contracts (commands, queries, views, updates, errors) and their tests, reviewed before the
  handlers or screens that use them are written; the API and the client are then built to the contracts.
- **API-2. Transport:** HTTPS with JSON for authoring, commands and queries; socket.io (as `apps/api` has now) for live
  updates and playback. Commands go over HTTP, not the socket (section 12, question 2): retries, idempotency keys,
  status codes and tracing are simpler there, and the latency is the same on a kept-alive connection.
- **API-3. Errors** are contracts too: `refused` (the rules said no, with a reason code and a sentence for the screen),
  `forbidden` (rights), `not-found` (including anything outside the caller's world, so existence isn't leaked),
  `conflict` (a stale draft, API-9), `busy` (the run's queue is full or the user's rate is spent, with retry-after:
  EV8a), `invalid` (failed the contract).
- **API-4. Versioning:** the API and the client are released together from one repository, so there's one version of the
  contracts at a time; a breaking change bumps a version header that an old client is told to reload on.

## 3. Addresses, sign-in and rights

- **API-5. Addresses:**
  - `/me` (the account, its roles, its characters across worlds, its runs);
  - `/worlds/:w` and below for authoring a world; `/worlds/:w/campaigns/:c` and below for a campaign;
  - `/worlds/:w/campaigns/:c/runs/:r` and below for a run: its views, its commands, its playback;
  - `/worlds/:w/characters/:ch` for a player's character outside runs (the sheet, the journal, the Tavern);
  - `/admin/…` for administration (API-22).
  A run's address always includes its campaign and world (EV47, G0a A8).
- **API-6. Sign-in:** Auth0 passwordless one-time codes by email, delivered through Resend (M1, M2, plan G2). The UI gets
  an Auth0 access token; the API checks it (issuer, audience, expiry, signature from Auth0's keys) on every request
  and socket connection. The first sign-in links the Auth0 subject to the invited account (M1); a token whose email
  has no account is refused (J7).
- **API-6a. Bringing today's accounts across** (Loren, r:64: a shim so the existing world's artifacts are tied to an
  Auth0 identity). Today's `users` have a username and an optional contact, no verified email and no Auth0 identity,
  and every imported artifact names its author (M3). So:
  - the importer takes an **account map** from the person running it: each of today's usernames with the email it
    should become (Loren's own, each player's). Each mapped user becomes an `app_user` with that email, their roles,
    and no Auth0 subject yet, exactly as if invited (M2); everything they authored is recorded as theirs (M3), and the
    imported world's GM is Loren's account;
  - the first passwordless sign-in with that email links the Auth0 subject to the account (API-6), so Loren signs in
    and is the GM of the imported world, with every artifact as before; players likewise;
  - a username left out of the map becomes an **unclaimed account** (no email, can't sign in) that keeps its
    authorship and characters; an admin claims it later by giving it an email, which works like an invitation;
  - on a new, empty server, the first admin comes from the deployment's settings (an email named there gets the admin
    and gm roles on first sign-in), since there's no one yet to invite them (G7).
- **API-7. Rights, on every request** (M4, EV47): a NestJS guard proves the address chain (run in campaign in world),
  loads the caller's rights there (GM of the world; player with a character in the run; spectator admitted; admin
  outside worlds), and refuses before any handler runs. Then a transaction is opened with `app.world_id`,
  `app.user_id` and `app.as` set (D23), so the database enforces the same thing.
- **API-8. Acting as** (M55): a command names the actor it's for. A player may name only their own character's actor (or
  one lent to them, s:17); the GM any actor in their run, or none (a GM intervention). While the GM is acting as a
  character, authoring requests are refused (b:49, s:18): the client sends the acting-as state with each request,
  and the guard checks it.

## 4. Authoring

- **API-9. Artifacts and drafts** (D9–D14a):
  - `GET /worlds/:w/artifacts?kind=item` lists the draft's folded artifacts of a kind (the GM; others see the
    version their scope pins);
  - `GET …/artifacts/:id` returns one, folded, with its links (D14a), and the revision number it was folded from;
  - `POST …/artifacts` makes one (kind, fields, links); `PATCH …/artifacts/:id` writes a new revision with the fields
    and links changed, naming the revision it was based on (`If-Match`); a stale base is `conflict` (API-3);
  - `DELETE …/artifacts/:id` writes a tombstone (D11);
  - the same under `/worlds/:w/campaigns/:c/…` writes in the campaign's layer, overlaying world artifacts (M13);
    discoveries can't be overlaid (M42).
- **API-10. Versions and pins:** `POST /worlds/:w/versions` publishes the draft as a version (D10);
  `POST /worlds/:w/campaigns/:c/rebase {to}` moves the campaign's pin; `POST …/runs/:r/rebase {to, choices}` moves a
  run's (a command, EV37). `GET …/rebase-preview?to=` returns what would change and the conflicts (M10a), for the
  conflicts view when it's built (question 9 of G0b).
- **API-11. Generated names and artwork** (M27a, G0a A10): `POST /worlds/:w/generate/name {theme, creature}` and
  `POST /worlds/:w/generate/artwork {artifact, prompt}` call OpenAI from the server and return the result, counted in
  usage (EV52). They run before any command that uses them, never inside the run's queue (EV8a, EV17).

## 5. Play: commands

- **API-12. One command endpoint per run:** `POST /worlds/:w/campaigns/:c/runs/:r/commands` with `{type, actor,
  payload, idempotencyKey, expectedPosition?}`. The command types are G0c section 13's, each a contract (API-1). The
  answer is `accepted {position, events: count}` or an error (API-3). The updates themselves arrive over the socket
  (API-17), to every screen including the asker's, so there's one path for showing a change.
- **API-13. The Tavern:** `POST /worlds/:w/characters/:ch/commands` for the character stream (levelling, buying, selling,
  mending, upgrading: question 2a of G0b), refused while the character is in a run (EV2).
- **API-14. Rolls:** a roll request reaches the player as an update; the player's click is a command (`roll`, naming
  the request) carrying the faces the 3D dice landed on in their browser (`@3d-dice/dice-box`, as today); the server
  checks, scores and records them (EV16) and the update shows the roll per the request's visibility (M57). Authorized
  viewers see the dice in their browsers too, with the same 3D dice showing the recorded faces; whether dice-box can
  be made to land on given faces (or replay the roller's throw) is to be checked before that screen is built
  (backlog 58). A double click is one roll (EV9).

## 6. Reading: queries and views

- **API-15. Views, shaped for screens:** queries return what a screen shows, already folded and filtered for the viewer
  (EV23, M16): never a table, an event or a projection's shape (plan G0). The first set, grown with Tier 2's slices:
  - the **run view** for a viewer: the level they're on, tokens they can see, fog, map parts as they know them,
    encounters and rounds they're in, roll requests waiting for them, the clock;
  - the **GM's run view**: all of that unfiltered, plus the roster, the queue indicator (EV8a) and the GM's log;
    selecting any token opens that **character's sheet** for the GM (any character in their run: a player's, a
    campaign's or one made in the run), with the GM-only facets and the GM's controls on it (Loren, r:130);
  - the **character sheet** (the same anywhere: J6), the **journal** with notes, grouped and filterable by scope
    (M47);
  - **catalogue and map views** for authoring (folded drafts with links);
  - **graph queries**: `GET …/artifacts/:id/related?kinds=` (what links to or from it, within the stack, filtered
    to what the viewer may know: M17, D16);
  - **`/me`**: a player's dashboard across worlds (their characters, runs, memorials: J4), by their account only
    (EV50).
- **API-16. Every view says what position it reflects,** so a screen that then joins the socket asks only for updates
  after it (API-17).

## 7. Live updates

- **API-17. The socket** (socket.io, `apps/api`'s gateway): a screen connects with its access token and joins a run's
  room with `{run, since: position}`; the join is authorized like a request (EV50). The server sends every update
  after `since`, then each new one as commits happen. An update is `{run, position, changes: [...], looks: [...]}` in
  the UI's terms, filtered for that viewer (EV23). If `since` is older than the server can replay cheaply (before the
  latest snapshot), the server sends a fresh view instead.
- **API-18. What isn't an update:** what's only being shown while someone works (a token dragged, a path previewed, a
  template sized, a ping's cursor) travels on the socket as **presence messages** to the run's room, never stored,
  never a command (EV8a).

## 8. Playback

- **API-19. Playback over the socket:** `playback.start {run, from, to, pace}` returns a playback session that streams
  the span's updates for that viewer (their witnesses and facets, their fog and knowledge then: EV35), at the pace
  asked; `seek`, `pause`, `speed` control it; scrubbing a round is the same for the GM and players (EV36). "Previously
  on…" is `playback.start {run, span: last-session, pace: recap}` (EV34a, b:56). How round playback is presented is
  checked at integration (b:57).

## 9. Export, import, media and administration

- **API-20. Export and import** (G0a A9): `POST /worlds/:w/campaigns/:c/export` builds a bundle (the campaign's latest
  version, its pinned world version, their media) and returns a download; `POST /import` takes one and adds what the
  server doesn't have, recognizing artifacts by identity (D2).
- **API-21. Media** (G6): `POST /worlds/:w/media/uploads` returns a signed upload URL for object storage; the client
  uploads directly; `POST /worlds/:w/media` registers the asset (D22b). Downloads are signed URLs too.
- **API-22. Administration** (M4, EV55): `/admin/users`, `/admin/roles`, `/admin/invitations` (GMs make invitations
  under their own worlds too: M2), `/admin/usage`, `/admin/operations` (sizes, queue metrics, costs per world). No
  admin endpoint returns a world's content.

## 10. The typed client

- **API-23. `@wanderlust/client`** is the UI's only way to the API (plan G0). Its interface is in the UI's terms: `party.tokensOn
  (level)`, `door.open(door)`, `rolls.rollFor(character, request)`, `journal.entries({scope})`, `run.subscribe(onUpdate)`.
  Inside, it calls the commands, queries and socket above, holds every mapping between the two, keeps the position
  it has seen, rejoins with `since` after a dropped connection (API-17), shows commands as pending until accepted (EV8a),
  and turns `busy` into a retry. A screen never imports `@wanderlust/contracts` directly.
- **API-24. Where the new frontend lives** (plan, "to settle at G0's review"; section 12, question 1).

## 11. Coverage: every G0a capability's way in

| G0a | API |
|---|---|
| G0a A1–A5 people, invitations, roles, rights | API-6, API-7, API-22, `/me` |
| G0a A6–A7 worlds, campaigns, runs, versions | API-5, API-9, API-10 |
| G0a A8 explicit scope | API-5, API-7 |
| G0a A9 export and import | API-20 |
| G0a A10 artwork generation | API-11 |
| B1–B8 the catalogue | API-9 |
| C1–C3 characters, creation | API-9 (campaign characters), API-13 and `/worlds/:w/characters` (a player's) |
| C4–C7 health, inventory, strain, journal | commands (API-12), the sheet and journal views (API-15) |
| D1–D14 maps | API-9 (authoring); run values by commands (API-12) |
| E1–E13 play out of encounters | commands (API-12), run views (API-15), updates (API-17) |
| F1–F12 encounters and rounds | commands (API-12), updates (API-17), playback (API-19) |
| G1–G3 story | API-9 (authoring), commands (API-12), journal and graph views (API-15) |
| H1–H4 scripts | API-9 (the library), commands that run them (API-12), `ask()` answers as commands |

## 12. Questions for Loren

1. **Where the new frontend lives** (plan). *Proposed:* a new Next.js app, `apps/client`, talking only to the API
   through `@wanderlust/client`; the components worth keeping move from `apps/web` into a shared `packages/ui` as each Tier 2
   slice needs them; `apps/web` stays frozen and playable until the importer (F8). The Next.js server is used only to
   serve the app and handle the Auth0 sign-in redirect, never to reach the database.
   *Answered (Loren, 2026-12-10):* approved. With it, every package in the final architecture takes the
   `@wanderlust/` scope instead of `@tew/` (renamed in G1; the frozen `apps/web` keeps its name until it's retired).
   *Changed (Loren, 2026-12-10, G1 task list):* everything the frozen app uses moves under `legacy/apps` and
   `legacy/packages`; the new frontend is a new `apps/web` (`@wanderlust/web`), not `apps/client`.
2. **Commands over HTTP, updates over the socket** (API-2). *Proposed:* as written. The alternative, commands over the
   socket with acknowledgements, saves little on a kept-alive connection and loses HTTP's status codes, retries and
   tracing.
   *Answered (Loren, 2026-12-10):* approved.
3. **Contracts as shared zod schemas, nothing generated** (API-1). *Proposed:* as written, with an OpenAPI description
   produced from the schemas only for reference (and for anyone scripting against the API later).
   *Answered (Loren, 2026-12-10):* approved, **contract-first**: see API-1.
