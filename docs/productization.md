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

The phases' work, what's done and what's next, is tracked in [BACKLOG.md](../BACKLOG.md) (the P rows); this section is the plan.

| Phase | Goal |
|---|---|
| [0](#phase-0-preparation) | Preparation: push, timing baseline, monorepo, CI |
| [1](#phase-1-domain-model-and-engine) | Domain model and engine as packages |
| [2](#phase-2-application-services) | Application services over repositories |
| [3](#phase-3-nestjs-api-alongside) | NestJS API alongside |
| [4](#phase-4-live-play) | Live play over WebSockets, event-sourced |
| [5](#phase-5-postgresql) | PostgreSQL |
| [5b](#phase-5b-multiple-gms) | Multiple GMs (the bake-off) |
| [6](#phase-6-media) | Media in object storage |
| [7](#phase-7-platform) | Platform: Auth0, separate services |

**How the work is done:**
- **Milestones you can see (Loren, 2026-12-03):** work goes in milestones of 30–60 minutes, each ending in something Loren can open or click, on a branch merged to main when the milestone is done. Inside a milestone, tasks of about 5 minutes, all listed up front.
- **Strangler pattern:** the game stays playable after every step, and each phase ends with a play session.
- **Tests:** tsc, the full test suite, the coupling checks and the build pass before every merge to main, so no coverage is lost along the way. Each milestone's tasks are approved before work starts.

**Why PostgreSQL comes late:** the domain model is the contract. The schema is designed from it once the domain model and repositories exist, so switching databases becomes one adapter behind a flag. Moving the data first would make today's SQLite schema the contract by default.

**Making the late move safe:**
- **Phase 1:** a draft Prisma schema is written from the domain model, including world and campaign ownership, and reviewed but not used.
- **Phase 2:** repositories behind services get contract tests, run against SQLite; in Phase 5 the PostgreSQL adapter must pass the same tests.

### Phase 0: Preparation

- Push everything to origin.
- Timing at the critical boundaries (browser ↔ server, server ↔ database, full round trips for common requests, resolving a round), written as structured logs behind a flag.
- At least one play session with the timing on, to capture a performance baseline.
  - **Recorded:** `docs/baseline-2026-11-28T06-12-30.293Z.json` (06:12–06:57 UTC, 2026-11-28; `next dev`, so later comparisons run under `next dev` too, like for like). Compare with `node scripts/timing-report.mjs --since <start> --compare <baseline>`. Polling actions are named only from about 06:45 on; earlier samples show as `action:<id>`.
- Convert the repository to a Turborepo monorepo on pnpm, with the app moved to `apps/web` unchanged.
- CI on every push: tsc, the tests, dependency-cruiser (no import cycles; the engine imports nothing from web, API or database code).

### Phase 1: Domain model and engine

- `packages/domain`: the domain model as zod types, in the ubiquitous language. That includes the engine, world and campaign split above, and where each kind of data belongs.
- `packages/engine`: the pure rules moved in (`resolveRound`, `hazards`, `aoe`, `effectCopy`, `exposure`, `auras` and the rest already checked as pure), depending only on the domain.
- Break the remaining import cycles.
- A draft Prisma schema from the domain model, reviewed but not yet used.

### Phase 2: Application services

**Goal:** application services over repositories, still on SQLite, for the areas Phase 3's API needs first. Narrowed 2026-12-03 (Loren): the original goal (every area behind a service, every area in the domain's words) was too broad, and live play and media would have been moved only to be rewritten in Phases 4 and 6.

**How:**
- `packages/services` (`@tew/services`) imports only the domain and the engine: one service per area, its repository interface and the contract tests its repository must pass (no in-memory repositories: services are tested against SQLite). SQLite repositories live in `apps/web/lib/db/<area>Repository.ts`; `apps/web/lib/services.ts` builds the services.
- Every call carries the world (`WorldScope`) and, for a campaign's data, the campaign (`CampaignScope`). Until Phase 5 the SQLite repositories hold one of each and refuse any other.
- A ratchet: when an area is finished, a dependency rule (`app-uses-services-not-db` in `.dependency-cruiser.cjs`) stops `app/` importing its storage. The recipe is in `packages/services/README.md`.

**Done when** the areas below are behind services and stay there (the ratchet), and Phase 2 ends with a play session. Words from `docs/domain-language.md` are adopted only in code being changed anyway.

**Areas:** done: calendar (the pilot), users and game sessions, story, the catalogue (effects, items, creatures, actions, professions and ranks), maps (locations and levels, structures, map things, triggers, hazards), characters, tokens. Done since: the in-memory repositories removed (P2-C). Moved to P5b: campaign membership and the Tavern, inferred from campaigns that have ended (nothing to build while there's one ongoing campaign). Not in Phase 2: effects on tokens and live play (Phase 4 rewrites them), media (Phase 6 rewrites it), the actor rename (after productization).

**Work and progress:** the P rows in [BACKLOG.md](../BACKLOG.md); the history of each step in [the log](productization-log.md).

### Phase 3: NestJS API alongside

**Narrowed 2026-12-04 (Loren):** only what live play needs. As first written, every service would have moved behind REST routes with Next calling a typed client area by area: another all-areas pass, starting with pulling the SQLite layer out of the web app, before anything live play needs.
- `apps/api`: NestJS, hosting the live-play WebSocket gateway and only the routes live play uses.
- Design pages stay in Next and keep calling services in-process. Moving them behind the API waits for a reason (an SPA front end, Phase 7's separate services).
- Each milestone changes something visible in play: first, the play page updating when something changes instead of every 3 seconds.

### Phase 4: Live play

**Narrowed 2026-12-04 (Loren):** event-sourcing live play (session commands as events, CQRS, every die an event) is architectural overreach for one campaign's app; it's kept in the backlog (45), not planned. Phase 3 already put play on the WebSocket gateway (pages refresh when told; walks, pings and effects arrive when recorded).
- Play stops rebuilding the whole page on every change: find what the ~230 ms server render of /play spends its time on and cut it, then send only what changed where that's still needed (backlog 37).
- What polling remains (the presence check-in every 3 s) goes only if it's still worth it after that.

### Phase 5: PostgreSQL

**Deferred 2026-12-05 (Loren): not done before 5b.** Everything above storage is synchronous (better-sqlite3 answers at once): moving to PostgreSQL means making every service, server action and page that reads data async (141 files), porting about 500 queries in 213 storage functions, and 33 transactions that rely on nothing running between their steps; a rewrite instead of a migration would save none of that. The bake-off (5b) needs world and campaign ownership, not PostgreSQL: it's done on SQLite. PostgreSQL waits for a concrete reason (more than one server, managed hosting: Phase 7); backlog 47. If it comes, the async conversion can go area by area while still on SQLite, the database swap last. As first planned:
- PostgreSQL in Docker Compose, with a Prisma adapter behind the repositories, using the schema from Phase 1 with world and campaign ownership.
- Migrate the data from SQLite: today's data becomes one world and one campaign. Verify the migration, then optimise the indexes.
- The switch sits behind a flag, with SQLite kept for rollback until a play session confirms it.
- Export and import carry worlds and campaigns.

### Phase 5b: Multiple GMs

Brought forward from Phase 7 (Loren, 2026-11-29) for a **bake-off**: two GMs each build their own world and campaign from scratch, and compare how they play. It happens once the backlog paused for productization is resolved, so this comes straight after PostgreSQL, where every table already knows its world and campaign (nothing is built twice in SQLite). **Changed 2026-12-05 (Loren): on SQLite.** With PostgreSQL deferred, 5b adds the worlds and campaigns, and the ownership columns, to the SQLite tables, and the repositories accept more than one world and campaign (today `assertSingle` refuses any but `SINGLE`).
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
