# G1 task list: the foundation

The green-field plan's G1 ([greenfield-plan.md](../greenfield-plan.md)): the monorepo under `@wanderlust/`,
PostgreSQL in Docker, schema migrations, repositories behind the revised contracts passing their tests, and checks
from day one. It builds on the signed-off G0 (g0a to g0e, [g0-proofs.md](g0-proofs.md)). **This list is G1's scope:
anything not on it goes to BACKLOG.md.** Drafted 2026-12-10, waiting for Loren's approval; no code before it.

## What Loren can try at the end

G1 is a technical foundation, not a product slice: there is no new screen. What you can run:

1. `pnpm db:up` starts PostgreSQL 18 in Docker; `pnpm db:migrate` builds the schema.
2. `pnpm db:demo` plays a short script against the real database and prints what happens: two GMs each make a
   world; one authors an item, publishes a version, makes a campaign that overlays the item's weight, and reads the
   folded item from the campaign; an edit from a stale revision is refused as a conflict; a removal leaves a
   tombstone; the other world's GM can't see any of it, even with raw SQL under the application's role.
3. `pnpm check` runs types, tests (the same contract tests against the in-memory and the PostgreSQL implementations)
   and the dependency rules.
4. The frozen app (now `legacy/apps/web`) still runs and passes its tests exactly as on main.

## Decided: everything old moves under `legacy/` (Loren, 2026-12-10)

Everything the frozen app uses moves under `legacy/`, keeping its `@tew/` name: `legacy/apps/web`, `legacy/apps/api`
(it serves the frozen app's live updates in production), `legacy/packages/domain`, `engine` and `services`. `apps/*`
and `packages/*` hold only the new solution's packages. The new frontend is a new **`apps/web`** (`@wanderlust/web`),
built up incrementally with `legacy/apps/web` as its reference; this replaces the name `apps/client` in G0e (API-24)
and the plan. The new `domain`, `engine`, `services` and `api` start as copies of the legacy ones and move on freely;
`vfx` has no legacy user, so it's simply renamed. A dependency rule keeps the two sides apart. The engine exists twice
until the importer (F8) retires `legacy/`.

## Tasks

Work on branch `m/g1`, a commit per task; main gets the finished, checked milestone (fast-forward).

**Layout and checks**

1. **Move the old app under `legacy/`** with `git mv` (history follows): `legacy/apps/web`, `legacy/apps/api`,
   `legacy/packages/{domain,engine,services}`, names unchanged. Then make it resolve and ship from there: the
   workspace, tsconfigs and package.json paths, turbo, root scripts, the Dockerfile and `.github/workflows/deploy.yml`
   (the next push to main deploys it), AGENTS.md files and docs that name the paths. Your local data folder
   (`apps/web/data`, untracked: `game.db` and images) moves with it, so `next dev` in `legacy/apps/web` finds the same
   campaign. Done when the frozen app's type check, tests, build and `docker build` pass unchanged.
2. **The new solution's packages from the legacy ones:** `packages/domain`, `engine`, `services` and `apps/api` as
   copies named `@wanderlust/…`; `packages/vfx` renamed to `@wanderlust/vfx`; their tests pass.
3. **Scaffold the new packages:** `@wanderlust/contracts` (zod; the error shapes of API-3 only), `@wanderlust/client`
   (empty, on contracts), `@wanderlust/ui` (empty), a new `apps/web` (`@wanderlust/web`, a bare Next.js page that
   builds), and `@wanderlust/db`, the home of the PostgreSQL repositories (Drizzle, `pg`), so `@wanderlust/services`
   stays pure.
4. **Dependency rules from day one** (`.dependency-cruiser.cjs`): nothing in `apps/` or `packages/` imports `legacy/` or
   `@tew/*`; nothing in `legacy/` imports `@wanderlust/*`; contracts import only zod; the client only contracts;
   services only domain and engine; only `db` and `apps/api` reach the database. `pnpm check` runs types, tests and
   the rules.

**The database**

5. **PostgreSQL in Docker:** `docker-compose.yml` (PostgreSQL 18; D1 asks for 17 or later), `pnpm db:up`, `db:down`,
   `db:reset`, `.env.example`; two roles (D23): a migration role that owns the schema, an application role that owns
   nothing and can't bypass row-level security.
6. **Accounts and scopes schema** (D7, D8) in Drizzle with migrations (`pnpm db:migrate`): `app_user`, `user_role`,
   `invitation`, `world`, `campaign`, `run`, `layer`, `run_spectator`; the world in every key and composite foreign
   keys (D4); game time as `bigint` seconds (D3).
7. **Artifacts, revisions, versions and links schema** (D9 to D11, D14, D15): `artifact`, `revision`, `version`,
   `manifest_entry`, `link`, `manifest_link`; the constraint triggers (a revision's layer descends from the artifact's
   origin; discoveries can't be overlaid; a campaign's pin is a version of its world's layer); the unique name
   indexes (D14) and the link indexes (D15).
8. **Row-level security** (D23, D24): a policy on every world table; grants (no update or delete where the spec says
   so); a transaction helper that sets `app.world_id`, `app.user_id` and `app.as` with `set local` from a proved
   scope; player-facing views without `gm_fields` and without GM-only links.

**Domain and contracts (contract-first: written and reviewed before the implementations)**

9. **Domain primitives:** branded UUIDv7 identities made by the server (S7, D2); world, campaign and run scopes as
   proved addresses, `SINGLE` and `assertSingle` gone (S2); versioned JSON shapes (D6) and the validator that refuses
   an identity inside fields (D14a).
10. **The revised contracts and their tests**, all async (S1), each run with two worlds side by side:
    - **accounts** (S10 without sign-in, which is G2's): users, roles, invitations as records; never fewer than one
      admin (A4);
    - **scopes**: worlds, campaigns, runs and their layers; proving an address chain (run in campaign in world);
    - **authoring** (S5, S6, D9 to D14a): make an artifact with fields and links; write a revision naming its base
      (a stale base is a conflict); tombstone instead of delete; read one folded with its links (D12); list a kind in
      the draft; overlay a world artifact in a campaign; publish a version; pin a campaign to a version.

    **Review point:** these contracts come to Loren before tasks 11 and 12 are written.
11. **In-memory implementation** passing the contracts (for the services' own tests, g0-proofs section 2).
12. **PostgreSQL implementation** in `@wanderlust/db` passing the same contracts against Docker, a fresh database per
    test run, including the fold in SQL (D12).
13. **Isolation proofs:** under the application's role, world A's scope can't read or write world B's rows even with
    raw SQL; a player's role can't read `gm_fields` or GM-only links.
14. **The demo** (`pnpm db:demo`, above).
15. **Close-out:** full checks, the backlog row and a short report (what changed, what to try, what's left), then the
    merge to main once Loren has seen it.

## Not in G1 (where it goes)

- The old services interfaces for catalogue, maps, story, tokens, calendar, hazards, sessions and the rest: kept in
  `legacy/packages/services` for the frozen app; the new app authors every kind through the generic authoring contract, with each kind's
  field shapes added by its Tier 2 slice (F2 to F5).
- Event store, command handlers, projections and run read repositories (S3, S4, S12 to S17; D19 to D22): G4.
- Auth0, sign-in, sending invitations (S10's other half; API-6): G2.
- HTTP endpoints, the typed client's contents, socket updates: G3.
- Engine changes (N1 to N11): G4, G5 and their Tier 2 slices.
- Graph walks (D16), characters (D17), knowledge and the journal (D18): F3 and F5.
- Media (D22b): G6. Usage (D22a): when its first consumer arrives.

## Check-6 items assigned to G1

| Item | Where in G1 |
|---|---|
| S1 async everywhere | 10, 11, 12 |
| S2 no `SINGLE`, proved scope, world enforced | 8, 9, 10, 13 |
| S5 revisions with a base, tombstones, fold, links | 7, 10, 12 |
| S6 never deleted, ids never reused | 7, 9, 10 |
| S7 branded UUIDv7, order as a field | 9 |
| S10 accounts without passwords | 6, 10 (sign-in in G2) |

## Usage bounds

Single agent, no subagents or model-backed evaluation. Baseline at drafting (2026-12-10 16:33 UTC): weekly limit
14% used, 5-hour limit 10% (resetting at 16:40). The per-request stop is five percentage points of the weekly limit.
