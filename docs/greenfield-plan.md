# The green-field plan

Decided 2026-12-08 (Loren): the in-place migration (P5b-7d and on) stops. What was built becomes the reference
implementation; a new backend is built clean, on the domain model the migration taught us, and the parts that already
work (the rules engine, the domain, the services' contracts, the UI components) are reused rather than rewritten.

**Why.** Each P5b slice kept the app working on live data while moving it from a one-world SQLite schema to a
multi-tenant one. That cost (backups, copy checks, legacy shapes, transitional helpers, "Run 1 until 7d-6") grew with
every split, and most of it was scaffolding to be thrown away again on the move to PostgreSQL. A clean build pays for
the model once.

**Priorities (Loren, 2026-12-08), in order:** technical architecture completeness; functional completeness; quality
of life; fixes and refinements of what exists. The backlog is ordered the same way (Tiers 1–4).

## What carries over, and what doesn't

| Carries over | How |
|---|---|
| `@wanderlust/engine` (rules, rounds, effects, exposure, sight, movement) | Pure and tested; its inputs are checked against the model in G0 (what it needs from an actor, a token, an effect) before G5 changes it. |
| `@wanderlust/domain` | Reviewed against the signed-off model (G0) and changed to match it: nothing is kept because it exists. |
| `@wanderlust/services` interfaces and contract tests | Revised in G0 to the model, with every compromise SQLite forced into them taken out (below); the new repositories pass the revised contracts. |
| `@wanderlust/vfx`, the map and editor components | Moved into a shared UI package and re-plumbed to the API. |
| The decisions in [work-areas.md](work-areas.md) | The specification's starting point: four levels, versions and pins, storage and scope rules, table naming, characters as instances, placements and tokens. |
| `docs/schema-draft.prisma` | Input to G0's schema (its open questions, 29, get answered there). |
| `apps/api` (NestJS, live gateway) | The new backend's home. |

| Left behind | Why |
|---|---|
| The SQLite storage layer and its one-time migrations | Replaced by the new schema; today's data comes across once, by an importer (F8). |
| `currentScope()`, `PLAY_RUN`, `untilConvertedRun()` and every transitional helper | Scope is in every address and every API call from the first line. |
| `apps/web`'s server actions and pages | Frozen at today's main: it keeps running the current campaign until the importer moves it. |

## Tier 1: technical architecture

**G0. The specification (no code).** **Signed off by Loren 2026-12-10** (the proofs, checks 6 and 7: [docs/spec/g0-proofs.md](spec/g0-proofs.md)). One document, reviewed before anything is built:
- The domain model: worlds, campaigns, runs, players; definitions and instances (creatures and characters, placements
  and tokens, discoveries belonging to anything the players
  can interact with, a secret being a discovery not yet discovered: 43 decided); the actor and its capabilities (P2-6e, P2-D4, P2-D5), its one
  presence (27), relationships (26) and the sources it's built from (kind, profession, equipment, background: 28).
  Items' rarity and quality (25) as two fields from the start.
- The PostgreSQL schema: tiers as tables and constraints (world_, campaign_, run_, player_), versions and pins,
  identities that are never reused (52), ownership that is a constraint, not a convention (51).
- The graph of artifacts (Loren, 2026-12-09: required, missed from the first draft of this plan; must be specified
  before any code): the links between named artifacts (a discovery's subject and the artifacts its text links to, and
  the other relationships the model finds), so any artifact can be reached from what mentions it. **Held in
  PostgreSQL, as a links table** (Loren, 2026-12-09, choosing over LevelGraph, which runs on LevelDB outside the
  database, Apache AGE and a separate graph database): links live in the same transactions, versions and layers as
  the artifacts they join; walks are recursive SQL; the graph sits behind its own interface so a graph extension
  could replace it later. G0b says which relationships are links, G0d the table and its queries, G0e how the API
  exposes them.
- A run as its events (45; Loren, 2026-12-08: the scope is the whole run, not dice). Everything that happens in a
  run is an event in its event store, from when it starts to now: every move and walk (with its route and timing),
  door, light, roll and its dice, action, effect, harm, health change, discovery found, journal entry, objective,
  the clock, sessions and who was present, the GM's interventions, the pin updates it takes. The event store is the
  run's only source of truth: its current state (tokens, encounters, characters' health and gear, everything in
  `run_*` today) is a projection, and is restored, whenever needed, by replaying the store (snapshots only as a
  speed-up, never as the record). A run can be played back from the start like a film, at any pace, to any moment.
  For that the rules must be deterministic given the events (dice and anything random are recorded, never rolled
  again), and the definitions a run reads are the immutable versions its pin updates name, so a replay sees exactly
  what play saw. What replay means (undo was dropped 2026-12-10, Loren: the GM corrects with events instead, G0c section 8), and what's recorded for playback alone (timings, effects shown), are
  decided here. Authoring (the world's and campaign's definitions) stays versioned editing.
- The API: resources by scope (`/worlds/:w/campaigns/:c/runs/:r/…`), how auth and access are checked (roles, own
  worlds, a GM playing as a character: 49 designed out).
- The UI's plumbing: a typed client, the only way the UI reaches the API. Its interface is in the UI's own terms
  (what a screen shows and what a person does on it: "the party's tokens on this level", "open this door", "roll
  for Milo"), never storage's or the API's shapes; inside, it's implemented with the commands and queries the API
  and the event engine understand, and it holds every mapping between the two. A screen never sees a table, an
  event or a projection's shape, and storage never shapes a screen. Which components move to a shared package.
- What each later milestone builds, and the order.

**G0 is not done until the model is proved, and no code is written until it is.** Everything new is built on the
domain model, so it's checked from every side we know before G1 starts:
1. **Every feature that exists.** An inventory of what the app does today (from its tests, the engine, the screens
   and the playtest notes), each traced to where it lives in the model. Anything that has no place is a gap to fix in
   the model, not later in code.
2. **Every item waiting in Tiers 2–4.** Each (25, 26, 27, 28, 32, 38, 42, 43, 44, 50, M, S, Y, P2-D13, P2-D14…)
   checked to fit the model without reshaping it, or the model changes now.
3. **Worked scenarios, on paper, end to end:** every scenario in the catalogue,
   [greenfield-scenarios.md](greenfield-scenarios.md) (78 so far, gathered from the project's history: versions and
   pins, characters and the actor, maps and tokens, hazards, rounds, rolls and items, the story, sessions, replay).
   Each written as the commands, events and rows it produces. The catalogue grows during G0 as the inventory (1) and
   the waiting items (2) turn up cases it doesn't cover.
   Every way play changes a run today (from the inventory in 1) is checked to be an event, with nothing changed
   behind the store's back.
4. **Today's data, mapped completely.** Every table and column of the current SQLite database mapped to the model
   (the importer's specification, F8): nothing unmapped, nothing invented to fit.
5. **The schema derived from the model, and checked back against it.** Every entity, relationship and rule is a
   table, key or constraint; every table traces to the model. The draft's open questions (29) answered.
6. **The services' contracts, freed of SQLite.** An audit of every compromise SQLite led to, each removed from the
   contracts unless the model needs it for its own reasons. Known so far: every call synchronous (better-sqlite3
   answers at once); one world and campaign assumed (`assertSingle`, `SINGLE`); transactions that rely on nothing
   running between their steps; reads with side effects (health rolled and saved the first time it's read, 46);
   values packed as JSON where the model has relations (a character's own values, equipment, effects on tokens);
   ids reused after a delete (52). The audit finds the rest.
7. **The engine's needs.** What the rules read and write (actors, tokens, effects, rolls) matches the model's shapes
   and the event model's commands and events.
8. **Your review and sign-off.** The model, the scenarios, the mappings, the schema and the contracts reviewed
   together; what you change goes back through 1–7. G1 starts only after you sign it off, and a change to the model after that is a
   deliberate decision recorded in the spec, not a fix made in code.

**G1. Foundation.** Monorepo layout for the new app, with every package in the final architecture under the **`@wanderlust/`** scope (Loren, 2026-12-10: `@tew` is tied to one campaign): `@wanderlust/engine`, `domain`, `services`, `vfx`, `api`, and the new `contracts`, `client`, `ui` and the `apps/client` frontend; the frozen app moves under `legacy/apps` and `legacy/packages` with its `@tew/` names, and the new frontend is a new `apps/web` (Loren, 2026-12-10, replacing `apps/client`); PostgreSQL in Docker; schema migrations; repositories behind
the revised contracts (G0), passing their tests; checks (types, tests, dependency rules) from day one.

**G2. Auth and access.** Auth0 (from P7), passwordless email sign-in; invitations (G0a A3); roles; every API call
checks scope and access (absorbs P5b-9). **Email goes through Resend** (Loren, 2026-12-09): the app sends its own mail
(invitations, and anything later) with Resend's API, and Auth0 is set to deliver its one-time codes through Resend as
its email provider (Auth0 supports Resend as an SMTP provider), so all mail comes from one provider and one sending
domain. The API key is a secret of the deployment (G7).

**G3. The API.** NestJS resources and commands for each area as it's ported; the typed client, in the UI's own
terms, holding every mapping to the API's commands and queries; the live gateway pushes changes.

**G4. An event-sourced run (45, required).** Command handlers and an event store that is a run's only record;
everything that happens in it an event; its state a projection, rebuilt by replaying the store; playback of a whole
run, like a film; changes pushed over the gateway as they're recorded, so nothing polls (12). Built on NestJS, not a
separate platform (Loren, 2026-12-08): its CQRS module (`@nestjs/cqrs`: commands, queries, events, aggregates rebuilt
from their history) is the pattern. It doesn't store events itself, so the store is ours, in PostgreSQL beside
everything else, or a maintained library on top of `@nestjs/cqrs` that stores them there; G0 picks which. **Picked (Loren, 2026-12-10, G0c question 1): our own**, behind its own interface, revisited if it grows too complex or an offering in the existing stack appears (Loren prefers buy over build).

**G5. The actor (P2-6e, with P2-D4 and P2-D5).** `Actor` with capabilities gathered from its sources, in the engine
and on the new base; presence (27) and the background source (28) have their place in it.

**G6. Media in object storage (P6).** Images, audio and video in object storage, an asset library in the API;
existing media moved with every reference checked.

**G7. Deployment (P7).** Separate services in Docker, environments, the cut-over script.

## Tier 2: functional completeness

Parity first, area by area on the new base (each a vertical slice: schema, repositories, API, screens, tests):

- **F1.** Worlds, campaigns, runs; publishing versions and updating pins.
- **F2.** The catalogue: items (with rarity and quality, 25), creatures, effects, actions, professions and ranks,
  scripts.
- **F3.** Characters as instances (campaign, player, run), with inventory and equipment redesigned simpler (44).
- **F4.** Maps: locations, levels, walls and doors, lights, sounds, triggers, hazards, placements (no separate secrets:
  discoveries belong to whatever they're found with, F5).
- **F5.** The story: discoveries and objectives, with secrets folded in (43; Loren: a secret is just a discovery that
  hasn't been discovered yet), and what they grant (42). A discovery can belong to anything the players can interact
  with (Loren): an item on a dungeon floor, a lever on a wall, an ornate door, a villager, a craftsman or shopkeeper,
  a well, a location, a map trigger, or a spot on a map.
- **F6.** Live play on events: sessions and the lobby, encounters, rounds, rolls (with roll visibility, Y), effects
  and hazards in play.
- **F7.** The Tavern and membership (P2-T); joining and leaving runs.
- **F8.** The importer: today's campaign from the frozen SQLite database into the new model; the cut-over.

Then the features waiting on the new base: several encounters on a level (50), reactions that watch others (S),
item damage (M), no-code objective conditions (32), longer durations and "while in use" (P2-D13, P2-D14), editing
mid-session from the scope switcher (38).

## Tier 3: quality of life

The action definition form reworked (O); action VFX on the `@wanderlust/vfx` baseline (31) with softer hazard edges (30).

## Tier 4: fixes and refinements

Bug 48 (the map revealed at the end of a walk before it happens) designed out in F6 and checked; the test gaps (13);
the hazard and level cleanups (P2-D6, P2-D7, P2-D11); the missing tests (P2-D9, P2-D10); splitting the map view as it
moves (8, 5).

## How we work

The working agreement changes with the plan: milestones are vertical slices that end in something you can use,
sized to the slice (not a fixed time box), each with its task list approved first, its contracts written and reviewed before its handlers and screens (contract-first, Loren 2026-12-10, G0e API-1), a self-assessment before tests,
and one line in the backlog. Nothing migrates live data until the importer (F8); the current app stays frozen and
playable until then. To settle at G0's review: where the new frontend lives (a new Next.js app on the API, with the
shared components in a package, is the proposal), and the database toolkit (Prisma, from the draft, or another; **decided 2026-12-10, Loren: Drizzle**, G0d). NestJS
is the platform for the API and the event engine.
