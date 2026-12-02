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
- **Done (2026-11-29):**
  - `packages/domain` (13 modules, zod only): ownership (World → Campaign → Story → Discovery, `docs/domain-ownership.md`), the catalogue, effects, maps with campaign state, characters and campaign membership, tokens (`MapPosition`), hazards and triggers (activate vocabulary), story, sessions and plans. Compile-time parity checks against the app's types (`apps/web/tests/domain/parity.ts`); the words are in `docs/domain-language.md`.
  - `packages/engine` (36 modules, 4,400 lines, imports only the domain): the rules, the round engine and the actor (`actor.ts`: `ActorState`, `Capabilities`, `ActorPlan`; `Fighter`, `Combatant`, `Mover` are deprecated aliases). Its tests moved with it (80). The app's `lib/x.ts` for each is a one-line re-export (32 of them), removed as callers move in Phase 2.
  - Import cycles 8 → 0, and the known-violations list deleted: any new cycle fails `pnpm deps` and CI. Rules enforced: no cycles, packages stay pure, the domain imports only zod, the engine only the domain.
  - `docs/schema-draft.prisma` (63 models, valid for Prisma 7+): world definitions with campaign state rows, and the invariants in the database (one campaign at a time per character, one character per player per campaign, one token per individual per campaign, single owners). Its open questions are at its end and in BACKLOG.md.
  - Left for Phase 2: 90 app files and 22 lib modules still import `lib/db` directly.
  - **Play session (2026-11-29 10:26–10:38 UTC, `next dev`, 9 rounds):** `node scripts/timing-report.mjs --since 2026-11-29T10:26:17Z --compare <baseline>`. Against the baseline, everything was the same or faster: round resolution (engine p50 4.2 vs 7.5 ms, server 113 vs 135 ms, round trip 355 vs 417 ms), plan steps, readying, rolls, page renders, and the database unchanged. One shift to recheck at the end of Phase 2: polling (fxSince, walksSince, pingsSince) server p50 1.7 → 2.4 ms while their p95 fell (fxSince 21 → 9.8 ms) and their queries were unchanged; not attributable to the moves (pure re-exports, polling paths untouched), more likely a fresh dev server or machine load.

### Phase 2: Application services

- One application service per area of the domain (catalog, maps, sessions and rounds, story, media…) with repository interfaces behind it, still on SQLite.
- Server actions and pages call services, never the database. Moved one area at a time; today 89 app files import `lib/db` directly.
- Repository contract tests.
- **Ubiquitous language alignment (must not be missed; Loren, 2026-11-29):** as each area moves to services, its code, its screens' wording and its messages adopt the words in `docs/domain-language.md`, from that doc's "Where the app still differs" list. Each item is ticked off there when done, and Phase 2 isn't finished until the list is empty.

- **Plan (Loren, 2026-11-29):**
  - `packages/services` (`@tew/services`, imports only the domain and the engine): one service per area, with its repository interfaces and their contract tests. SQLite repositories stay in `apps/web/lib/db`, turning rows into domain types (camelCase, booleans). `apps/web/lib/services.ts` builds the services; server actions and pages call them.
  - Every service call carries the world id and, where it's a campaign's, the campaign id (`WorldScope`, `CampaignScope`). Until Phase 5 the SQLite repositories hold one world and one campaign and refuse any other.
  - A ratchet: as each area finishes, a dependency rule stops `app/` importing its `lib/db` module. Done when `app/` imports no `lib/db` and the language checklist is empty.
  - **Done:** calendar (the pilot, 2026-11-29: `8e4fb2f`…`3077cc9`): service, repository and contract; app/ barred from its storage; the recipe in `packages/services/README.md`.
  - **Done:** story (2026-11-30: `7ec3fee`…C6b). Discoveries, links, objectives, journals and scripts' saved state (variables, triggers) through `services.story` and `services.scriptState`; the story rules in the story service, which hands back the GM's scripts for the caller to run; `storyRules.ts` gone. app/ barred from `lib/story` and the story repositories; `lib/db/story` keeps map secrets until maps move.
  - **Done:** users and game sessions (2026-11-29: `a532060`…B7c). Users with roles (`Role`: player, gm, admin; spectator to come) and the access rules (`@tew/services/access`), prepared for Phase 5b; logins; game nights, presence, members and the log, scoped to the campaign. app/ barred from `lib/db/users` and `lib/db/sessions`.
  - Areas in order: calendar (the pilot: A1–A5), users and sessions, story, catalog, maps (maps, map things, traps, areas), tokens and effects, live play (thin: Phase 4 rewrites it), media (thin: Phase 6). Membership and the Tavern with users or tokens, wherever their screens fit.

- **Catalogue (section D), re-planned 2026-11-30 (Loren):** concept by concept, each concept in one short series of steps in which the engine adopts the domain's type directly (camelCase, the domain's words), the callers move to the services, and the stored data moves to the domain's shape, so nothing is converted twice. (This merges the earlier D6b, engine onto the domain's catalogue types, and D7, callers.) Done so far: the repositories and contracts for items, creature kinds, professions and ranks, what ranks grant, actions and the effect catalogue (D1–D5a), and the effects glossary and domain types (D5b-0, D5b-1).
  1. **Effects** (E1–E5): E1 the lifecycle's fields in camelCase everywhere (engine `Lifecycle` = the domain's); E2 modifiers likewise (engine `Modifier` = the domain's); E3 one rule list: the engine's `Condition` becomes the `Effect` it snapshots and `Affliction` becomes `EffectInstance` (`effect`, `roundsLeft`); E4 the words: `conditions` → `effects` in every tier (Status, Hazard, Action; `actions.conditions`, `characters.conditions` columns; `token_afflictions` → `effect_instances`; `lib/conditions` and its functions); E5 the effect pages and actions onto the services, the ratchet, and `lib/db/effectShape.ts` gone. Stored effect JSON (copies on actions, items, creature kinds, hazards; instances) is rewritten once, at start-up, in the step that changes its shape.
     - **Progress:** E1 `8f993c0`; E2a–E2d `f6c3e8e`…`08977a1` (`effectShape.ts` gone, so E5 no longer removes it); E3a `5b05086`; E3b-1 `1bf8d1e`; E3b-2 `6479882`; E3b-3 (the app's `Condition` is the engine's `Effect`; `asCondition` → `withLifecycleDefaults`). E4 done 2026-12-01: E4a-1 `13942d1` … E4f. E5 done 2026-12-01: E5a `593cd73` (services.effects), E5b `0bf3f8a`, E5c (lib/db/effectCatalog.ts, ratcheted).
     - **E4 split (measured 2026-12-01, ~330 uses):** E4a storage (`actions.conditions` → `actions.effects` after dropping the retired first-version `actions.effects`; `token_afflictions` → `effect_instances`; `aura_passes.condition_id` → `effect_id`; the retired `conditions` table dropped); E4b what a trigger or aura puts on someone, domain included: `condition` → `effect`, `conditionOn` → `effectOn` (Loren), `MADE_CONDITION`, `MadeCondition`; E4c lists: `Status`, lasting areas' and hazards' `conditions` → `effects`; E4d files and functions (`conditions.ts` → `effects.ts`, `builtinConditions.ts`, `lib/conditions`, `getCondition`, `describeCondition` after `describeEffect` → `describeRules`, `conditionStatus`, `conditionName`, `conditionOf`, `BUILTIN_CONDITIONS`); E4e effect instances (`afflictions` names; `EffectInstance.saved`, unread, removed; `id` stays the row's); E4f scripts' character `conditions` (free word tags) → `tags` (Loren), column `characters.tags`; the script language changes, so its examples change with it and Loren sees them in the step's report. Each slice measured again before it starts.
     - **E4d split (measured 2026-12-01):** E4d-1 files and imports: engine `conditions.ts` → `effects.ts`, `builtinConditions.ts` → `builtinEffects.ts`, the app's `lib/conditions.ts` and `lib/builtinConditions.ts` likewise, test files named for conditions (~66 imports in 56 files). E4d-2 the engine's and lib's function names: `describeEffect` (rules) → `describeRules`, then `describeCondition` → `describeEffect`; `getCondition` → `effectToApply`; `conditionStatus` → `effectStatus`; `conditionName` → `effectName`; `conditionOf` → `effectOf`; `effectOfCondition` → `tunableCopy`; `BUILTIN_CONDITIONS` → `BUILTIN_EFFECT_PIECES` (~75). E4d-3 the play side: `applyConditionNow`, `rollConditionSaveFor`, `recordConditionSave`, `openConditionSaveRequest`, `gmRollConditionSave`, `gmConditionCatalog`, `gmApplyCondition`, `GmConditions`, `conditionParts`, `conditionInWords`, and the roll request kind `conditionSave` → `effectSave` (domain included; stored requests rewritten once) (~45). E4d-4 the effect sentences' code names: `conditionId`, `CONDITION_SENTENCE` → `LIFECYCLE_SENTENCE`, the builder's `"condition"` grammar and slot kind, the `condition` blank, `MadeEffect.effect` → `modifiers` (deferred 2's code part; the snake_case blank names stay grammar-internal, decided then) (~40). E4d-5 the sweep: props, parameters and locals naming effects `conditions` / `condition` (~190, by hand, file by file: the type checker can't help with local names) and comments (~120); may split by tier. Out of E4: the route `campaign/conditions/[id]` and the screens' few "condition" words → Wording, including what the engine writes for players: "a condition" in rule descriptions (`describeRules`), Shake off's description (`playerActions.ts`), the effect builder's note on damage as it's applied (`effectGrammar.ts`), and Shake off's "no condition on you allows it" (`PickLock.tsx`). Kept: `readableCondition`, `hazardConditions`, `inCondition` (script and hazard conditions: what must be true).
     - **E5 plan (measured 2026-12-01):** 21 files in `app/` import `lib/db/effects.ts`, but only the catalogue's effects belong to E5; effects on tokens (instances, aura passes, strain) are the tokens-and-effects area's, and standing effects (on items and creature kinds) the items and creature kinds steps'. E5a `EffectsService` (`packages/services/src/effects.ts`): list, get, save, remove over the existing `EffectRepository`, with the catalogue's rules (a built-in keeps its rules, its lifecycle is the GM's; a built-in can't be deleted) and `effectToApply` (the lifecycle defaults filled in: deferred 1 until E6); memory tests; wired as `services.effects`. E5b the callers of the catalogue's effects move to it: the effect pages and their actions, the action and map pages, the play page, the GM's actions, improvising (~13 files); `rulesToModifiers` stays in the app (it needs the effect sentences, which the services can't import) and saves made effects through the service. E5c `lib/db/effects.ts` splits: the catalogue's functions into `lib/db/effectCatalog.ts`, which the ratchet bars `app/` from; instances, aura passes and strain stay, for the tokens-and-effects area.
     - **E6 Duration and activation (Loren, 2026-12-01; design approved 2026-12-02):** no implied interpretation: an effect's duration says exactly how long it lasts: instant (no duration), permanent, or N of seconds / minutes / hours / days / weeks / months / years (a round is 6 seconds). Activation is separate from duration and belongs to whatever applies the effect, not to the effect: while equipped, while in use, innate (a creature kind's), while within an aura or an area. "While in use, the pipe applies Smoky, which lasts 3 minutes." Replaces today's `duration: rounds | equipped | always` plus `rounds`. Decided (Loren, 2026-12-01): rounds are a unit of their own (stored as the GM wrote them; 6 seconds each outside encounters); when activation ends, each grant says whether the effect ends at once or runs its own duration; E3b-3 goes first, with landed effects carrying today's duration explicitly (written onto every stored copy once, no default), and E6 replaces the form. The screens' words wait for Wording.
       - **E6 split (2026-12-02):** the effect's `duration`: `"instant" | "permanent" | { n, unit }` (rounds, seconds … weeks), replacing `duration` and `rounds`; an instance's `roundsLeft` becomes `number | null` (permanent), instant ends as it lands, clock units count in 6 s rounds rounded up, and passing time ticks the first 600 rounds then takes off the rest. Rounds and the old kinds: "rounds" → `{ n, unit: "rounds" }`, "equipped" and "always" → `"permanent"` (their activation is the grant's: an item's while equipped, a creature's innate). E6-1 the `Duration` type and helpers (`durationRounds`, `describeDuration`; the old enum is `DurationKind` until E6-2). E6-2 effects carry it (stored effects and copies rewritten once; engine, storage, lib, app; may split). E6-3 instances (null rounds left, instant, long durations). E6-4 grants say what happens when activation ends (`ends` | `runs`; items, auras, hazards), and items and creatures may grant any effect. E6-5 `runs`: unequipped, or left the aura or area, the effect stays on with its own duration. E6-6 the screens' words (shown to Loren first). E6-2 split (measured: the type swap alone breaks 126 places): E6-2a reads go through the engine's `wearsOff` and `landingRounds` (on today's fields); E6-2b swaps the type, rewrites stored effects and copies once, and the writers follow (the effect form, wizard and sentence, copies, seeds, fixtures). E6-2b-1 effects lasting rounds are written through `forRounds(n)` (fixtures, contracts), so the swap changes the helper. Progress: E6-1 `812de91`, E6-2a `ff34e28`, E6-2b-1 `8da27f1`, E6-2b-2 (the swap: `effects.duration` JSON, `effects.rounds` dropped, copies rewritten once; on a copy of the real data 57 effects: 52 rounds, 5 permanent). Left for later E6 steps, each recorded: the effect form and sentence still ask rounds / while equipped / always (`lib/effectLasts.ts`, a permanent effect reads back as "always") → E6-6; a permanent effect landing counts `Number.MAX_SAFE_INTEGER` rounds (`landingRounds`) → E6-3 (null); an action's greyed-out permanent effects say "permanent: for items and creatures" → E6-6; items and creatures both list every permanent effect (they listed "while equipped" and "always" apart) → E6-4. E6-3 split (2026-12-02, 5 min steps): E6-3a storage lets rounds left be null (`effect_instances` rebuilt once); E6-3b instances count `number | null` (null permanent; aura and area ones too); E6-3c instant: lands, not kept; E6-3d passing time: 600 rounds ticked, the rest taken off at once; E6-3e halving rounds down (min 1) everywhere. Progress: E6-3a `439bc95`, E6-3b (the sheet says "permanent" for a permanent effect on someone: new screen words, to confirm in E6-6), E6-3c (`lingers` is false for an instant effect: in a round, out of one, on cards. Found: an instant effect from an aura is still kept while within it (`auraEffectInstance` doesn't ask `lingers`), one from an area isn't → E6-4, where grants say what activation does), E6-3d (`takeOffRounds`: passing time ticks the first 600 rounds, then takes the rest off every countdown at once), E6-3e (`halved`: in rounds, rounded down, at least 1, in a round and out of one; it also fixes E6-2b-2's `halved`, which halved in the duration's own unit, so 1 minute stayed 1 minute: not reachable yet, as only rounds can be set). E6-3 done. E6-4 split (2026-12-02; decided by Loren: only items and creatures widen to any effect, actions / the GM / hazards / Improvise keep offering effects that wear off; a hazard has one setting for all its effects): each grant whose activation can end says `whenEnds: "ends" | "runs"`, written explicitly onto existing grants as "ends" (today's behaviour); creatures' are innate (no field). E6-4a items and creatures may grant any effect; E6-4b item grants; E6-4c aura rules (and an aura's instant effect isn't kept); E6-4d hazards (the rules module; the interview's question waits for E6-6). Progress: E6-4a (the effect list's empty message still says "No effects that last while equipped / always yet", now shown only with an empty catalog → E6-6), E6-4b (item grants: `EffectUse.whenEnds`, written "ends" onto existing ones once; the real data has no item with effects, so it changed nothing there; tested on a planted item. Not checked: whether importing an archive exported before E6-4b re-runs the migration → to check in E6-5), E6-4c (aura rules: `whenEnds`, "ends" written once into the catalog's rules and every copy: on a copy of the real data, 1 aura rule in the catalog and 1 in a creature's copy; an aura's instant effect isn't kept while within, out of a round (a round already checked). Until E6-6 the aura sentence says nothing about leaving, so re-saving an effect from its sentences writes "ends": nothing can say "runs" before then). E6-4d split (2026-12-02, Loren approved: a hazard's effects sit on its lasting area, shared with area actions' and Improvise's): E6-4d-1 storage: `effectsWhenEnds` written onto every stored hazard once (real data: 18 of 18) and by both writers (`addLastingArea`, `updateLastingArea`), optional on `LastingArea` and the domain's hazard for this step only (the seam, with a `?? "ends"` in the two writers); E6-4d-2 makes it required and drops the `??`. Progress: E6-4d-1 `ecd809a`, E6-4d-2 (required on `LastingArea` and the domain's hazard, seam closed; every maker says "ends": a drawn hazard, Improvise's settings, an action's lasting area, fire spreading, traps moved to hazards; three test fixtures hid behind casts and were found by searching). E6-4 done. E6-5 split (2026-12-02, Loren approved; a consumable used up counts as leaving its slot): E6-5a instances from an aura or area remember their grant's `whenEnds` (`effect_instances.when_ends`); E6-5b the places that create them set it; E6-5c leaving with "runs" keeps the effect with its own duration (and whether switching off or removing a hazard counts as leaving, checked and reported); E6-5d-1 unequipping: the rule; E6-5d-2 its call sites; E6-5e importing an older archive. Progress: E6-5a `5d32a20`, E6-5b (a round's aura and area effects, the aura sync, landing in an area out of a round; tested for an aura in a round only), E6-5c (`afterLeaving`: a "runs" effect stays as they leave, with its own duration, in a round (aura and area), the aura sync, and leaving an area out of a round; nothing is said about a kept effect yet: its words wait for E6-6; tested in a round for an aura, and the helper. Found, not fixed: switching a hazard off (`setLastingAreaOff`) or removing it (`removeLastingArea`) doesn't touch the effects it put on people inside: nothing in `lib/db/areas.ts` does; whether a round or a walk releases them afterwards is not checked → to check and decide (whether that counts as activation ending) after E6), E6-5d-1 (`unequipped` in the engine, `afterUnequipping` in `lib/unequipping.ts`: an item's "runs" effects land on the tokens given; tested: 3 minutes lands as 30 rounds), E6-5d-2 (called where an item leaves its slot: `saveRefit` (refits after a round, a used-up consumable), inventory's `saveEquipment`, the GM's character form; tested through `saveRefit` on a creature token only; no cycles (`pnpm coupling`)), E6-5e (checked 2026-12-02 by trying it: an archive exported with the code from before E6-2b (from the B2 test database), imported with today's: the effects catalog can't be read ("rounds" is not valid JSON), and a restart doesn't mend it: import replaces `migrations_done` with the archive's and drops columns that no longer exist (`effects.rounds`), so the E6-2b migration finds nothing to convert. No backward compatibility is agreed, but this breaks the catalog instead of losing data → decision for Loren: refuse older archives (bump `ARCHIVE_FORMAT`), or make import migrate them). E6-6 (Wording, rows approved by Loren 2026-12-02; old archives: refused completely with a clear message, no migration): W2 first (the form posts its answers as sentences), then W1a, W1b, W3, W4, W5a, W5b, W6, W7, W8. Progress: W2 (the sentence: "It lasts 3 minutes." / "It is permanent." / "It is instant.", singular units read and render; seeds say "It is permanent"; until W1a the form still reads a duration back as rounds / always), W1 (W1a and W1b together: the screen only follows the rules module's types; Instant / Permanent / For a while with a number and unit, saves and endings asked for anything not instant, the answer line and card; `lib/effectLasts.ts` gone). Also found: the real database (`data/game.db`) was already migrated up to E6-4c, most likely by Loren's dev server; every check in this work used copies. Found: a save that halves an effect rounded its rounds up in a round (`resolveRound`) but down out of one (`halved`, landing.ts) → done in E6-3e (down, at least 1).
     - **Deferred, each with its home (recorded so none is lost at the end):**
       1. Lifecycle defaults filled in when read (`DEFAULT_LIFECYCLE`, `asCondition`, the domain's zod defaults): the same implied interpretation; stored effects get every field explicitly → E6.
       2. The effect sentences' own blank names (`save_dc`, `save_pct`, `stack_limit`, `condition`), `conditionId` and `CONDITION_SENTENCE` (the lifecycle's sentence), and `MadeEffect` (named in E4b; its `effect` field holds modifiers, its `stack_limit`) → E4d (code names) and Wording (what the GM reads).
       7. Found in E4b: the pending save's `condition` (the effect's name: `SaveNeeded`, the save-wait screen, the session log) → E4e; the auras' working field `condition` (`auras.ts`) → E4d.
       8. Found in E4c: props and parameters naming lists of effects `conditions` (the effect builder and interview, the action interview, `readRule`), and comments that still say condition for an effect → E4d (with the files and functions).
       9. Found in E4d-1: a second meaning of "effect": the map's animated effects (`lib/effects.ts`, the Effects layer, `EffectKind`, `map_fx`; the engine already calls their kinds looks). Two concepts under one word. Decided (Loren, 2026-12-01): visual and audio effects are **VFX** and **SFX** (common enough not to be confused with effects): `lib/effects.ts`, the Effects layer, `EffectKind` / `EFFECT_KINDS` and `map_fx` take VFX names (`lib/vfx.ts` exists already); sound effects (ambient sounds, clips) take SFX where they're called effects → its own step after E4, the screens' words with Wording. Progress: V1 `c8fffaf` (map_vfx, MapVfx, the map functions); V2 (outcomes `{ kind: "vfx" }`, the script language's `L.vfx`); V3 (looks, drawing, the editor). SFX: nothing is called an effect (sounds are sounds). For Wording: the Effects layer (its name, its stored layer id `effects` in `lib/maps.ts` and hidden layers, and the map view's `effects` prop and state, renamed together), the trigger picker's "a map effect", the script picker's "Choose an effect".
       3. `damage_type` and other snake_case fields outside effects: the engine's `Extra`, traps, hazards' own fields, actions, items → items (2) and actions (4).
       4. The modifier field `condition` and `MADE_CONDITION`, `afflictions` names (`tickAfflictions`, `listAfflictions`, `data-remove-affliction`), `token_afflictions` → E4.
       5. `EffectInstance`'s app-only `id` (the row) and `saved` (an old save count) → decide in E4.
       6. Order of the one-time migrations: the E steps now run in the order written (E3b-3 relies on E3b-2; found and fixed in E3b-3), but as a group they still sit before the older steps in `migrations.ts`; harmless for the one current database, to be checked against an old export before Phase 5 → Phase 5.
       10. Found in E6 (Loren, 2026-12-02): durations in months and years wait until the calendar defines them (it only knows days) → when the calendar gets months and years.
       11. Found in E6: "while in use" activation (the pipe: "while in use, applies Smoky, which lasts 3 minutes"): items have no in-use state yet → when items are used over time (backlog).
  2. **Items and equipment:** the engine's `Item` and `Equipment` = the domain's (`maxStack`, `rangeFt`…); containers and stacks; item pages onto the services. Done 2026-12-01: I1 `44b0654` (the engine's `Item` = the domain's), I2 `4b22c97` (`services.items`; every item caller), I3 (`lib/db/items.ts`, ratcheted). `Equipment` was already the domain's shape. Moved on: a character's containers and stacks (`characterContainers`, `addToContainer`, `takeFromStack`, `takeCarried`) are campaign state, not the catalogue → the characters area (with tokens); a rank's starting items → step 4.
  3. **Creature kinds (renamed 2026-12-02: Bestiary and creatures, Loren):** the engine's catalogue creature = the domain's `CreatureKind`; creature kind pages onto the services. Done 2026-12-01: C1 `65470ae` (the engine's `CreatureKind`, `tokenOverhead`, `tokenSide`; characters follow), C2 `d8ad255` (`services.creatureKinds`), C3 (`lib/db/creatureKinds.ts`, ratcheted). Characters stay in `lib/db/catalog.ts` for the characters area; map tokens keep `token_overhead` / `token_side` for the tokens area. **Bestiary rename (Loren, 2026-12-02):** "-kind" is too pedantic; as with items, "creature" names both the catalogue entry and one on a map, and the catalogue is the Bestiary. B1: code names (`CreatureKind` → `Creature`, `CreatureKindId` → `CreatureId`, grantor kind `creatureKind` → `creature`, `services.creatureKinds` → `services.creatures`, `lib/db/creatureKinds.ts` → `lib/db/creatures.ts`, `creatureKindForm` → `creatureForm`); B2: storage (`creature_kinds` → `creatures`, `creature_kind_id` → `creature_id` everywhere, back from R4); B3: Wording with the revised rows (Bestiary). Done 2026-12-02: B1 `ac50844`, B2 `8d2d688` (verified on a copy of the real data), B3.
  4. **Actions, professions and ranks:** the engine's actions, gear actions and fighters on the domain's `Action`; the catalogue service's rules (rank chains, starting ranks); their pages onto the services; the ratchet covers all of the catalogue. Done 2026-12-01: A1 `6badc8f` (the action's fields in camelCase), A1b `0aee46b` (its flags booleans), A2 `c2901a5` (`services.actions`, pages by grantor), A3 `06ad31e` (`services.professions` with the rank chain rules), A4 `5240dc2` (callers; `Rank.professionId`), A5 (`lib/db/actions.ts`, `lib/db/professions.ts`, ratcheted). Left for later: the app's `Action` still carries the three owner columns inside lib (the repository maps them to `grantedBy`); the round engine (`lib/combat`) reads actions and ranks through lib storage; a character's rank stays in `lib/db/catalog.ts` with characters, and the catalogue's types stay there too (pages import them).
  5. **Wording (was D8):** the screens' words and URLs (creature kinds, professions and ranks, effects), shown to Loren before they change. Done 2026-12-02 (B3): the Bestiary (`/campaign/bestiary`, old links redirected), "choose a creature", "Add a creature to the bestiary first.", "no Human in the bestiary", "Profession and rank", `/campaign/conditions` removed, "an effect" for "a condition" (rule descriptions, Shake off, the effect builder's note), the VFX layer (id `vfx`, hidden layers carried over once), "a VFX", "Choose a VFX".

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
