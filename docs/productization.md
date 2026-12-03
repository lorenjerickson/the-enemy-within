# Productization Plan for The Enemy Within

## Introduction

The Enemy Within is a bespoke custom RPG campaign that is loosely based on the D&D 5e game system with some important strategic departures. Tokens move in a gridless map. Combat rounds are evaluated simultaneously rather than each player taking a turn. Items must be equipped in a compatible slot. Belts and packs are containers with their own slot capacity. Beyond these and other engine differences, the game enforces a specific theme that incorporates elements from the Victorian renaissance, steampunk and gothic horror, and is set in the late 1800s in the real world. The game was created as a single monolithic solution for the sake of getting it done quickly. However, once playtesting and an initial campaign have been completed, the intent is to refactor the monolith to a highly modular solution that separates the game mechanics from the campaign content so that the same game system can be applied to other game environments. This document describes the requirements that must be satisfied and sketches out a technical solution for the end state. Content in the context of this work refers exclusively to audio, video and image assets referenced by data structures in the database.

## Current state

The current application is a Next.js/React/TypeScript/SQLite application where the Next.js server encapsulates SQLite operations behind an internal API. React/TypeScript server and client components interact with that internal API to fetch, render, and update data, both design and runtime game state. The app manages a large collection of generated and uploaded media, including audio, video and image assets. The GM has a dedicated planning interface that allows them to create game elements, like maps, creatures, items, and effects. Players join the server through a lobby and in-game player view synchronization is handled through polling. The game supports a primitive animation and effects capability. 

## Current Architecture

- Single Next.js application with internal API and SQLite database
- polling used to synchronize game state across player browsers
- Docker deployment to the cloud (fly.io)

## Refactor goals

- separate game engine mechanics from content 
- separate world building into its own function adjacent to Campaigns
- update the architecture to be more robust
- enable concurrent multi-world and multi-campaign design and play
- enable a robust content management interface
- update the deployment model to support service based deployment (Docker)

## Refactor Non-goals

- Rule changes
- Data loss
- test coverage loss
- functional regressions
- performance regressions

## Target Architecture

- Web: Next.js, React, TypeScript, Tailwind CSS/DaisyUI, Zustand for transient observable state (a proxy for game state), zod for data validation
- API: NestJS REST API, WebSocket server (WebRTC descoped: backlog)
- DB: PostgreSQL, Prisma for data migrations
- Content: Media assets (image, audio, video): object storage plus an asset library in our own API
- Auth: Auth0

## Governing Principles

The following principles must be followed during the course of the refactoring.

- Next.js is a presentation engine only. Today's server actions (used throughout) all become calls to the NestJS API: a named migration task, not a side effect.
- SSR is favored over client-rendering, where practical. If SSG can be leveraged with effect, then use it. This holds for design pages and every page's first load; the live session view is client-driven after load (WebSocket events into Zustand), since re-rendering it from the server on a timer is what today's polling does, and why changes arrive out of order.
- NestJS is an API and integration layer only.
- The API is PURE REST. NO JSON-RPC or other RPC-over-HTTP interfaces. Game commands (plan a step, ready up, roll, resolve a round) are modelled as resources created by POST (e.g. `POST /sessions/{id}/rounds/{n}/plans/{token}/steps`); their effects come back as events over WebSockets.
- Game sessions (play: rounds, plans, rolls, movement, everything that happens at the table) are event-sourced with CQRS: eventual consistency, with asynchronous state changes delivered to the frontend via WebSockets. World and campaign design (maps, creatures, items, effects, actions, media) is plain state: ordinary create / read / update / delete, no event store.
- All business logic is expressed in pure functions that operate on a shared domain model.
- Randomness enters only as recorded events: every dice result is an event (as plan dice already are), never rolled again on replay, so replaying a session's events through the pure functions always gives the same game.
- All game state is described in terms of a core domain model that determines the database schemas and API contracts. The domain model IS the contract and the API and DB adapt to changes to the domain model and not the other way around.
- The domain model's types (zod) are the source everything else follows: Prisma's schema is one adapter behind repositories, mapped from the domain, never the other way round. The database must not quietly become the contract.
- The core domain model is the ubiquitous language used by all tiers of the application.
- Domain-driven design is the driving methodology.
- All well-understood design principles (SOLID, KISS, DRY, YAGNI, etc.) are respected at all times.
- All well-understood design patterns (GRASP, Gang of Four) are aggressively leveraged where they fit, never for their own sake.
- Code smells are actively rooted out and corrected incrementally as work progresses (red, green, refactor).
- The ubiquitous language permeates all tiers of the application and should reinforce intent, if not understanding by non-technical stakeholders.
  - **Every tier, the database included** (Loren, 2026-11-30): tables, columns, code names, cookies and messages all use the domain's words (`creature_kinds`, `ranks`, `logins`). Whatever renaming that takes is part of the work, in whatever tier, even when it adds work. Spelling may follow each tier's convention (snake_case in SQL, camelCase in TypeScript); the words may not differ. No "the database keeps its old name" exceptions.
  - Renames are breaking changes: no backward compatibility with campaign archives exported before them (Loren, 2026-11-30: no export until the refactoring is wrapped up).
- The final solution must be: human-readable, highly modular, exhibit very high cohesion and low coupling.
  - Coupling is judged by the surface area between modules, which should be as small as possible: each module exposes a narrow public interface and hides the rest. Indicators, checked by tooling in CI (e.g. dependency-cruiser): imports across packages (the engine package imports nothing from web, API or database code); no import cycles; how many modules each module imports and how many import it (a module everything depends on, or one that depends on everything, is a smell); and how many exports a module has (a module with hundreds, like today's `lib/db.ts`, is many modules in one).

## Real-time updates: polling today, and what it costs

How browsers learn about changes now (2026-11-25):

- **The play page** re-renders from the server every 3 s (`app/(app)/AutoRefresh.tsx`, `router.refresh()`), every 1 s while the player has an improvisation open or agreed. It carries tokens' positions, plans, the round, rolls, everything on the page.
- **The map** polls every 1 s for script effects and for walks recorded by other browsers (`MapView.tsx`: `fxSince`, `walksSince`), to animate them.
- **Heartbeat** checks in every 5 s (presence); the lobby every 3 s; the join prompt every 10 s.

Symptoms seen in play, all from separate polls arriving in either order:

- A player's smooth walk shows on another browser as the token jumping straight to its destination: the page refresh (final position) landed before the map's walk poll (the path to animate).
- In a round replay, an area's overlay (a smoke bomb) shows as the round starts instead of when it's used (at 5 s).
- Generally: state from "the future" (an end state) reaching a browser before the animation that leads to it.

For productization: push changes from the server over WebSockets instead of polling. Ordering still matters with one channel: send events (a walk, an area placed) before, or with, the end state they lead to, and have the client hold an end state until its animation has played. The near-term fix for the jump does the same holding without WebSockets (backlog T).

## Worlds and campaigns

One engine, many worlds, many campaigns per world (Loren, 2026-11-27). This shapes the domain model from Phase 1 and the PostgreSQL schema in Phase 5, even though the UI for several of each comes last.

- **Engine:** the rules (rounds, movement, saves, hazards, effects…), the same for every world. Owns no content.
- **World:** what's built for a setting. Its maps and locations, creatures, items, effects, actions, professions, media and script library. A world can be played by many campaigns.
- **Campaign:** one group's play in a world. Its characters and party, sessions, story (objectives, discoveries, journals, vars, triggers), game time, and the live state of the world's maps as this campaign has left them (token positions, doors opened, hazards sprung or spent, secrets found).
- **Map things that are both** (settled, Loren, 2026-11-27): designed in the world (a door, a trap, a secret, a light), with their state kept per campaign (open, sprung, found, switched on). The world owns the definition; each campaign keeps an overlay holding that thing's state in its play. Phase 1 sorts every table's rows into world, campaign, or a world definition with a campaign overlay.

Today's database has exactly one world and one campaign. The migration in Phase 5 makes both explicit, and nothing changes for the campaign being played.

## Phased Implementation

| Phase | Goal | Status | Done |
|---|---|---|---|
| [0](#phase-0-preparation) | Preparation: push, timing baseline, monorepo, CI | Done | 2026-11-28 |
| [1](#phase-1-domain-model-and-engine) | Domain model and engine as packages | Done | 2026-11-29 |
| [2](#phase-2-application-services) | Application services over repositories | **In progress**: 5 of 8 areas done | |
| [3](#phase-3-nestjs-api-alongside) | NestJS API alongside | To do | |
| [4](#phase-4-live-play) | Live play over WebSockets, event-sourced | To do | |
| [5](#phase-5-postgresql) | PostgreSQL | To do | |
| [5b](#phase-5b-multiple-gms) | Multiple GMs (the bake-off) | To do | |
| [6](#phase-6-media) | Media in object storage | To do | |
| [7](#phase-7-platform) | Platform: Auth0, separate services | To do | |

**How the work is done:**
- **Trunk-based:** small steps merged to main (or branches merged within a day), each one tested and deployable.
- **Strangler pattern:** the game stays playable after every step, and each phase ends with a play session.
- **Tests:** tsc, the full test suite and the coupling checks pass on every commit, so no coverage is lost along the way. Each phase's steps are planned at about 5 minutes each and approved before work starts.

**Why PostgreSQL comes late:** the domain model is the contract. The schema is designed from it once the domain model and repositories exist, so switching databases becomes one adapter behind a flag. Moving the data first would make today's SQLite schema the contract by default.

**Making the late move safe:**
- **Phase 1:** a draft Prisma schema is written from the domain model, including world and campaign ownership, and reviewed but not used.
- **Phase 2:** every repository gets contract tests, so the PostgreSQL adapter must pass the same tests as the SQLite one.

### Phase 0: Preparation

- Push everything to origin.
- Timing at the critical boundaries (browser ↔ server, server ↔ database, full round trips for common requests, resolving a round), written as structured logs behind a flag.
- At least one play session with the timing on, to capture a performance baseline.
  - **Recorded:** `docs/baseline-2026-11-28T06:12:30.293Z.json` (06:12–06:57 UTC, 2026-11-28; `next dev`, so later comparisons run under `next dev` too, like for like). Compare with `node scripts/timing-report.mjs --since <start> --compare <baseline>`. Polling actions are named only from about 06:45 on; earlier samples show as `action:<id>`.
- Convert the repository to a Turborepo monorepo on pnpm, with the app moved to `apps/web` unchanged.
- CI on every push: tsc, the tests, dependency-cruiser (no import cycles; the engine imports nothing from web, API or database code).

### Phase 1: Domain model and engine

- `packages/domain`: the domain model as zod types, in the ubiquitous language. That includes the engine, world and campaign split above, and where each kind of data belongs.
- `packages/engine`: the pure rules moved in (`resolveRound`, `hazards`, `aoe`, `effectCopy`, `exposure`, `auras` and the rest already checked as pure), depending only on the domain.
- Break the remaining import cycles.
- A draft Prisma schema from the domain model, reviewed but not yet used.
- **Done 2026-11-29.** The domain (13 modules, zod only), the engine (36 modules, imports only the domain), import cycles 8 → 0 with CI failing on any new one, and `docs/schema-draft.prisma` (63 models). A play session afterwards was the same or faster than the baseline everywhere. Details: [the log](productization-log.md#phase-1-domain-model-and-engine-done-2026-11-29).

### Phase 2: Application services

**Goal:** one application service per area of the domain, with repository interfaces and contract tests behind it, still on SQLite. Server actions and pages call services, never the database, and every area adopts the words in `docs/domain-language.md` (code, screens and messages) as it moves.

**How:**
- `packages/services` (`@tew/services`) imports only the domain and the engine: one service per area, its repository interface and the contract tests every repository must pass. SQLite repositories live in `apps/web/lib/db/<area>Repository.ts`; `apps/web/lib/services.ts` builds the services.
- Every call carries the world (`WorldScope`) and, for a campaign's data, the campaign (`CampaignScope`). Until Phase 5 the SQLite repositories hold one of each and refuse any other.
- A ratchet: when an area is finished, a dependency rule (`app-uses-services-not-db` in `.dependency-cruiser.cjs`) stops `app/` importing its storage. The recipe is in `packages/services/README.md`.

**Done when** `app/` imports no `lib/db` module and the "Where the app still differs" list in `docs/domain-language.md` is empty.

#### Areas

| # | Area | Status | Done | Steps | What it covered | Left / deferred |
|---|---|---|---|---|---|---|
| 1 | Calendar (the pilot) | Done | 2026-11-29 | A1–A5 (`8e4fb2f`…`3077cc9`) | Service, repository and contract; the recipe | — |
| 2 | Users and game sessions | Done | 2026-11-29 | B1–B7c (`a532060`…) | Users with roles and the access rules (ready for Phase 5b); logins; game nights, presence, members, the log | — |
| 3 | Story | Done | 2026-11-30 | C1–C6b (`7ec3fee`…) | Discoveries, links, objectives, journals, scripts' saved state; the story rules in the service | Map secrets still in `lib/db/story` (8 app imports) |
| 4a | Catalogue: effects | Done | 2026-12-02 | E1–E6 | The effect in the domain's words; its duration and activation (E6); archive format 2 | See [Deferred](#deferred) |
| 4b | Catalogue: items and equipment | Done | 2026-12-01 | I1–I3 (`44b0654`…) | The engine's `Item` = the domain's; `services.items` | A character's containers and stacks → tokens |
| 4c | Catalogue: creatures (the Bestiary) | Done | 2026-12-02 | C1–C3, B1–B3 (`65470ae`…) | `Creature`, `services.creatures`; storage renamed; the Bestiary wording | Map tokens' `token_overhead` / `token_side` → tokens |
| 4d | Catalogue: actions, professions and ranks | Done | 2026-12-01 | A1–A5 (`6badc8f`…) | The action's fields in camelCase; rank chains; `services.actions`, `services.professions` | Characters and their ranks still in `lib/db/catalog` (19 app imports) → tokens |
| 4e | Catalogue wording | Done | 2026-12-02 | D8 / B3 | Bestiary, "an effect" for "a condition", the VFX layer | — |
| 5 | Maps: locations and levels, structures, map things, triggers, hazards | Done | 2026-12-03 | M-A to M-E, 61 steps (2h 44m) | Five services (`maps`, `structures`, `mapThings`, `triggers`, `hazards`); activate / deactivate for triggers and hazards; archive formats 3 and 4 | See [Deferred](#deferred) |
| 6 | Tokens, and effects on tokens | **Next** | | | | 41 app imports of `lib/db/tokens`, 9 of `lib/db/effects` |
| 7 | Live play: encounters, rolls, rounds | To do (thin: Phase 4 rewrites it) | | | | 11, 10 and 8 app imports |
| 8 | Media | To do (thin: Phase 6 rewrites it) | | | | 12 app imports |

Step-by-step history, timings and audits for every area: [the log](productization-log.md#phase-2-application-services).

#### What's left

| What | Where it is now | Goes with |
|---|---|---|
| Rename "area save" to "hazard save" in code and messages | `docs/domain-language.md`, open; was planned in maps (M-E) and missed | First, before tokens |
| `app/` still imports storage: `lib/db/tokens` (41 files), `catalog` (19), `media` (12), `encounters` (11), `rolls` (10), `effects` (9), `story` (8), `rounds` (8), `connection` (2) | 54 app files (2026-12-03) | Areas 6–8; map secrets and the two direct `connection` imports with tokens |
| The language list's open items: token (one per individual, its position as one `MapPosition`), actor (`Fighter` / `Combatant` / `Mover` → `Actor`), capabilities from their sources, camelCase and booleans, actor names in the app, usable action (`GearAction`), roll purpose, hazard save, characters are their players' (membership, the Tavern) | `docs/domain-language.md` | Mostly tokens (6); roll purpose with live play (7); the Tavern is new screens |

#### Deferred

Cleanups and checks put off while an area moved, each with where it will be picked up. The effects area's own deferred list (items 1–5 and 7–9) is done; its audit is in [the log](productization-log.md#phase-2-application-services).

| # | What | Found in | Picked up | Status |
|---|---|---|---|---|
| 1 | A character's containers and stacks (`characterContainers`, `addToContainer`, `takeFromStack`, `takeCarried`): campaign state, not the catalogue | Items (4b), 2026-12-01 | Tokens (6) | Open |
| 2 | Map tokens' `token_overhead` / `token_side` (snake_case) | Creatures (4c), 2026-12-01 | Tokens (6) | Open |
| 3 | A character's rank, and the catalogue's types, still in `lib/db/catalog` (pages import them) | Actions (4d), 2026-12-01 | Tokens (6) | Open |
| 4 | The app's `Action` still carries the three owner columns inside lib (the repository maps them to `grantedBy`) | Actions (4d), 2026-12-01 | Tokens (6), with the actor | Open |
| 5 | The round engine (`lib/combat`) reads actions and ranks through lib storage | Actions (4d), 2026-12-01 | Tokens (6): capabilities from their sources | Open |
| 6 | Levels fill in defaults when read (`DEFAULT_GRID`, `DEFAULT_BACKGROUND`, `DEFAULT_MAP_IMAGE`, `DEFAULT_TEMPLATE_COLORS` in `listLevels`) | Maps (M-A), 2026-12-02 | Not yet placed (Loren) | Open |
| 7 | A hazard's fields required, with the domain's defaults: 64 fill-ins when read, about 34 places that make hazards (mostly tests) | Maps (M-E2d), 2026-12-03 | Later | Open |
| 8 | The domain's `place` (location and level stored with a hazard's or trigger's area) and `owner` (world or campaign) | Maps (M-D, M-E), 2026-12-03 | Phase 5 | Open |
| 9 | Tests through a GM login for how the item form and the hazard interview save their answers | Effects (E6), 2026-12-02 | Later | Open |
| 10 | Tests for the "still …" messages out of a round, and for "runs" effects landing through inventory changes and the character form | Effects (E6), 2026-12-02 | Later | Open |
| 11 | Hazard edge cases: a once-only hazard spent mid-catch; a run-out hazard whose effects stay until the next hazard is made | Effects (E6), 2026-12-02 | Later | Open |
| 12 | The order of the one-time migrations (the E steps sit before older ones in `migrations.ts`), checked against an old export | Effects (item 6), 2026-12-01 | Phase 5 | Open |
| 13 | Durations in months and years | Effects (E6, item 10), 2026-12-02 | When the calendar has months and years | Open |
| 14 | "While in use" activation (a pipe: "while in use, applies Smoky…") | Effects (E6, item 11), 2026-12-02 | When items are used over time (backlog) | Open |
| 15 | Polling's server p50 rose (1.7 → 2.4 ms) in Phase 1's play session while its p95 fell; recheck | Phase 1 play session, 2026-11-29 | End of Phase 2 | Open |

### Phase 3: NestJS API alongside

- `apps/api`: NestJS. The application services move in behind pure REST routes that show ownership (worlds, campaigns, sessions…), with zod validation (JSON Schema generated from it where needed).
- Next calls the API through a typed client, one area at a time, design data first. Areas not yet moved stay in-process meanwhile.

### Phase 4: Live play

- A WebSocket gateway. Session commands become events (CQRS, event-sourced), with every die an event (as plan dice already are).
- Polling is replaced through a client abstraction: walks and script effects first, which fixes the out-of-order jumps, then the play page.

### Phase 5: PostgreSQL

- PostgreSQL in Docker Compose, with a Prisma adapter behind the repositories, using the schema from Phase 1 with world and campaign ownership.
- Migrate the data from SQLite: today's data becomes one world and one campaign. Verify the migration, then optimise the indexes.
- The switch sits behind a flag, with SQLite kept for rollback until a play session confirms it.
- Export and import carry worlds and campaigns.

### Phase 5b: Multiple GMs

Brought forward from Phase 7 (Loren, 2026-11-29) for a **bake-off**: two GMs each build their own world and campaign from scratch, and compare how they play. It happens once the backlog paused for productization is resolved, so this comes straight after PostgreSQL, where every table already knows its world and campaign (nothing is built twice in SQLite).
- Users carry a set of roles (`Role`: player, gm, admin; spectator coming), each granted, never implied by another (the domain has them from Phase 2). SQLite stores them already (`user_roles`, R3), so this phase adds the screens and the ownership, not the storage. The first GM, created at first start, gets admin; only an admin grants admin, to at most 3 users; any GM grants the GM and player roles, only an admin revokes the GM role (a revoked GM's worlds stay theirs, out of reach).
- A GM authors only the worlds they created and runs campaigns only in them; as GM they see only their own work. Anyone plays where their character is. The rules are `@tew/services/access` (pure, tested from Phase 2); services check them on every call.
- One login for every role; the current world and campaign are chosen per login, and `currentScope()` reads them.
- Pages that pick between the GM's and a player's view or rights check `has(user, "gm")` / `has(user, "player")` (Phase 2, B4a). Today the two never overlap; once someone holds both, those checks must also ask where they are (GM of this campaign, or playing in it): `canRun` / `canPlay`.
- Screens: granting and revoking the GM role; a GM's worlds and campaigns (create, switch); a player's campaigns (switch, if in more than one).

### Phase 6: Media

- Object storage for images, audio and video, plus an asset library in the API. Existing media is migrated, with every reference checked.

### Phase 7: Platform

- Auth0.
- (Several worlds and campaigns in the UI, and multiple GMs: moved to Phase 5b.)
- Deploying as separate services (Docker), with a migration script that orchestrates the switch.

### Checked at the end of every phase

- Basic create, read, update, delete and list for what moved.
- Export and import.
- Live map updates (from Phase 4).
- Performance against the Phase 0 baseline at each boundary.
- A play session.

### Descoped

- WebRTC (voice or video at the table): in the backlog, after productization.
