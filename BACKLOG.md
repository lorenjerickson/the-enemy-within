# Backlog

All work, done and to do, is tracked here: one row per item, its write-up under [Details](#details) by ID. [docs/productization.md](docs/productization.md) holds the productization strategy only; its work is the **P** rows here.

**IDs:** P0–P7 are the productization phases, P2-1… Phase 2's areas, P2-D… cleanups deferred during Phase 2. Letters are features added from 2026-11-13; 1–13 the code review of 2026-11-06; R1–R19 the playtest notes of 2026-11-25; 20 and up items that had no ID when the backlog became tables (2026-12-03).

**Statuses:** Tier 1–4 (Next marks the one being worked on), Stopped, Superseded, Descoped; before 2026-12-08: In progress, Next, Queued, After productization, Later. **Tracks:** Green-field, Productization, Feature, Code health, Maintenance, Art, Docs. **IDs:** G… and F… are the green-field plan's milestones.

## Open

Rows in the order work is done. **Since 2026-12-08 (Loren) the work is the green-field plan ([docs/greenfield-plan.md](docs/greenfield-plan.md)):** a clean backend on the domain model the migration taught us, reusing the engine, the domain, the services' contracts and the UI components. Priorities, in order: **Tier 1** technical architecture, **Tier 2** functional completeness, **Tier 3** quality of life, **Tier 4** fixes and refinements. Finished, superseded and descoped items are under [Done](#done); "(in F5)" and the like mean the item is to be done as part of that row. The in-place migration (P5b) stopped; what it made obsolete is **Superseded**.

| ID | Item | Track | Status | Added | Summary |
|---|---|---|---|---|---|
| [P5b](#item-p5b) | Phase 5b: multiple GMs (the bake-off) | Productization | Stopped | 2026-11-29 | **Stopped 2026-12-08 at P5b-7d-4 (Loren): replaced by the green-field plan ([docs/greenfield-plan.md](docs/greenfield-plan.md)).** What it decided is the specification's starting point. Two GMs each build a world and campaign, on SQLite (Loren, 2026-12-05): worlds and campaigns, ownership columns, repositories accepting more than one; roles; a GM authors only their own worlds. |
| [54](#item-54) | Design review: discoveries and what the GM knows versus what players know or can learn | Green-field | Tier 1 | 2026-12-09 | Loren (G0a review, J5): the current discovery definition is too narrow and needs a thorough design review; most things should support GM knowledge versus player knowledge, including what a skill roll can reveal. Feeds G0b. |
| [55](#item-55) | Isometric maps | Green-field | Tier 2: fast-follow after the first release | 2026-12-09 | Loren (G0b review): a fourth map perspective beside overhead, portrait and scenic. The model keeps positions in feet in the level's own coordinates, so isometric is a way of drawing them (G0b M36). |
| [56](#item-56) | "Previously on…": last session replayed as a session begins | Green-field | Tier 2: fast-follow after the first release | 2026-12-09 | Loren (G0b review): show players what happened last session, at an accelerated pace, as a new session begins. Playback of the last session's events (G0b M53), each player seeing only what their character saw. |
| [57](#item-57) | Check round playback's presentation against playback from events | Green-field | Tier 2 (in F6, where rounds and rolls come to the new app) | 2026-12-10 | Loren (G0c review, EV33): when the new frontend is wired to the API, check in on how playback read from the run's events changes the way round playback is presented today (the second-by-second replay, how the GM and players scrub through a round's playback today, each player's story). |
| [58](#item-58) | Dice seen only by the roller; a blind roll's dice by the GM | Green-field | Tier 2 (in F6, where rounds and rolls come to the new app) | 2026-12-10 | **Qualified by Loren 2026-12-15:** only the player who rolls sees their dice. The GM sees a report of the result, not the dice. A blind roll (the player told to roll for the GM only): the GM sees the dice and the report, and the player sees nothing. No one else ever sees dice a player rolls. So 'others' rolls with the 3D dice' is narrowed to the GM seeing a blind roll's dice. Loren (G0e review, API-14): rolls must be visible to authorized viewers in the browser with the 3D dice already in the product. Today only the roller sees them (`RollPrompt`, `PlanRollPrompt`). Check whether `@3d-dice/dice-box` can land on given faces or replay a throw, and choose how before the roll screens are built. |
| [F4](#item-f4) | Maps and placements | Green-field | Tier 2 | 2026-12-08 | Locations, levels, walls and doors, lights, sounds, triggers, hazards, placements (no separate secrets: discoveries belong to whatever they're found with, F5). |
| [F5](#item-f5) | The story | Green-field | Tier 2 | 2026-12-08 | Discoveries and objectives, with secrets folded in (43: a secret is just a discovery that hasn't been discovered yet), and what they grant (42). A discovery can belong to anything the players can interact with: an item on the floor, a lever, an ornate door, a villager, a shopkeeper, a well, a location, a map trigger, a spot on a map. |
| [F6](#item-f6) | Live play on events | Green-field | Tier 2 | 2026-12-08 | Sessions and the lobby, encounters, rounds, rolls (with roll visibility, Y), effects and hazards in play; bug 48 designed out. |
| [F7](#item-f7) | The Tavern and membership | Green-field | Tier 2 | 2026-12-08 | P2-T on the new base; joining and leaving runs. |
| [F8](#item-f8) | The importer and cut-over | Green-field | Tier 2 | 2026-12-08 | Today's campaign from the frozen SQLite database into the new model, checked, then the switch. |
| [59](#item-59) | Granting actions at play time | Green-field | Tier 2 (after F2, with F5 and F6) | 2026-12-13 | Loren (F2d planning): campaigns can already author their own actions, but nothing grants an action to actors or to an item during a campaign, e.g. an end game that gives every actor "Surrender" and "Resist", or a discovery that gives a catalog item a new action. Needs who gets it, when, and for how long. Not planned yet. |
| [43](#item-43) | Fold secrets into discoveries | Feature | Tier 2 (in F5) | 2026-12-04 | Map secrets and discoveries overlap a lot; decided 2026-12-07 (Loren): secrets fold into discoveries, one concept. Includes what finding one writes to journals (41) and pairs with grants (42). |
| [42](#item-42) | Discoveries grant things: items to take, effects and more | Feature | Tier 2 (in F5) | 2026-12-04 | A hidden item secret can be takable or not (a rusty dagger with a gem in the pommel vs. an old size 9 boot: a clue worth nothing taken). More generally any discovery can grant: items (takable is one way of saying it), effects, other grants. |
| [Y](#item-y) | Roll visibility | Feature | Tier 2 (in F6) | 2026-12-02 | When the GM asks a player for a roll, they choose who sees it: public (everyone), GM only, GM and player, or player only. This changes the earlier… |
| [P2-T](#item-p2-t) | Campaign membership and the Tavern (new screens) | Productization | Tier 2 (in F7) | 2026-11-29 | Membership is inferred: a character is bound to its campaign until it ends or the character dies; the Tavern is whoever's campaign has ended. With one ongoing campaign nothing to build until campaigns can end (Loren, 2026-12-04). |
| [27](#item-27) | One presence per character and creature | Feature | Tier 2 (model in G5) | 2026-11-28 | Today a character can have a token on every level (placing them on a level only replaces their token on that level), so with encounters open on two… |
| [26](#item-26) | Relationships, not sides | Feature | Tier 2 (model in G5) | 2026-11-28 | Today each token has one of three sides (party, hostile, neutral), and how two tokens stand is worked out from those alone, the same both ways: a… |
| [28](#item-28) | Backgrounds | Feature | Tier 2 (source in G5) | 2026-11-28 | A character's background (upbringing, trade, social standing) as a capability source of its own, beside professions, equipment and a creature's kind:… |
| [50](#item-50) | Several encounters at once on one level | Feature | Tier 2 | 2026-12-07 | Loren: more than one encounter can take place on a level. P5b-7d-4 gives encounters their own id so storage allows it; the rules (initiative, rounds) still assume one per level. |
| [S](#item-s) | Reactions that watch others | Feature | Tier 2 | 2026-11-25 | A reaction readies an effect whose trigger does the reacting, and triggers today only watch whoever has the effect (hit, attacked, would be hit,… |
| [M](#item-m) | Item damage | Feature | Tier 2 |  | Effects that damage certain materials (durability goes down; at 0 the item breaks). Equipped gear is exposed; anything put away in a belt or pack is… |
| [32](#item-32) | No-code objective conditions, alongside scripts | Feature | Tier 2 | 2026-11-29 | Today an objective's success and failure conditions are scripts (success_check, failure_check), evaluated only when the GM presses Check; the GM then… |
| [P2-D13](#item-p2-d13) | Durations in months and years | Productization | Tier 2 | 2026-12-02 | When the calendar has months and years (it only knows days). |
| [P2-D14](#item-p2-d14) | "While in use" activation | Productization | Tier 2 | 2026-12-02 | When items are used over time (a pipe: "while in use, applies Smoky…"). |
| [38](#item-38) | Editing the campaign mid-session without switching modes | Feature | Tier 2 | 2026-12-04 | As GM, Loren often has to switch from the session to campaign editing to make or fix something on the fly (map fixes, library scripts), and switching is slow. Idea (Loren, 2026-12-04): layer the session's state and UI on top of the campaign interface. To solve later. |
| [O](#item-o) | Rework the action definition form | Feature | Tier 3 | 2026-11-25 | The action editor is confusing and suits attacks, not other actions: to-hit, damage and the area's save sit at the top for everything; area, lasting,… |
| [31](#item-31) | Action VFX on the @wanderlust/vfx baseline | Feature | Tier 3 | 2026-12-01 | Revise the visual effects of actions (mostly attacks, and weapon effects stacked on them) using the new packages/vfx package (VfxManager, particle… |
| [30](#item-30) | Softer edges on hazard areas | Feature | Tier 3 (with 31) | 2026-11-29 | Two sources, both in drawLasting (app/(app)/campaign/locations/[id]/mapLayers.tsx, ~line 329): the area is clipped to what's visible past walls… |
| [48](#item-48) | BUG: free movement reveals the map at the destination before the walk | Code health | Tier 4 (designed out in F6) | 2026-12-05 | Out of combat, a player's map shows what's around the end point as soon as they click, before their token walks there; a trap or trigger on the way may stop them short. The map should be revealed as they move. |
| [13](#item-13) | Gaps the tests found | Code health | Tier 4 |  | Two gaps the tests found are still open (each a { todo } test): an effect rule that renders badly, and script ternary branches that can't assign. |
| [P2-D6](#item-p2-d6) | Levels stop filling in defaults when read | Productization | Tier 4 | 2026-12-02 | `DEFAULT_GRID`, `DEFAULT_BACKGROUND`, `DEFAULT_MAP_IMAGE`, `DEFAULT_TEMPLATE_COLORS` in `listLevels` (found in maps, M-A). Not yet placed. |
| [P2-D7](#item-p2-d7) | A hazard's fields required, with the domain's defaults | Productization | Tier 4 | 2026-12-03 | 64 fill-ins when read, about 34 places that make hazards (mostly tests); no change in behaviour (M-E2d, deferred). |
| [P2-D11](#item-p2-d11) | Hazard edge cases: once-only spent mid-catch; a run-out hazard's effects staying until the next is made | Productization | Tier 4 | 2026-12-02 | Found in effects (E6). |
| [P2-D9](#item-p2-d9) | Tests through a GM login for how the item form and hazard interview save | Productization | Tier 4 | 2026-12-02 | Found in effects (E6). |
| [P2-D10](#item-p2-d10) | Tests for the "still …" messages out of a round, and "runs" effects through inventory and the character form | Productization | Tier 4 | 2026-12-02 | Found in effects (E6). |
| [8](#item-8) | Split MapView.tsx | Code health | Tier 4 |  | Steps 1–3 done 2026-11-13 (2,899 → 1,591 lines); still to do: pointer handling per mode (~500 lines), with click-testing after. |
| [5](#item-5) | Six hand-rolled useSyncExternalStore stores | Code health | Tier 4 |  | (targetMode, scrub, moveMode, gmPlanner, ScriptPick, ambientPlayer): a small generic createStore<T>(). |

## Done

| ID | Item | Track | Added | Done | Summary |
|---|---|---|---|---|---|
| [F3](#item-f3) | Characters as instances; inventory | Green-field | 2026-12-08 | 2026-12-15 | Done 2026-12-15: the GM's characters (F3a), gear redesigned (F3b, 44), players' characters and the Tavern (F3c), characters and health in a run (F3d); all merged and checked on staging. Campaign, player and run characters over their creature; inventory and equipment redesigned simpler (44). |
| [44](#item-44) | Simplify inventory and equipment management | Feature | 2026-12-04 | 2026-12-14 | Done in F3 (F3b). Today: the GM fills containers on the character's page (campaign editor); in play, Move… menus on the sheet out of combat and Refit (bonus action) in rounds. Clumsy (Loren); to be reworked. |
| [F2](#item-f2) | The catalogue | Green-field | 2026-12-08 | 2026-12-13 | Items (with rarity and quality, 25), creatures, effects, actions, professions and ranks, scripts. |
| [25](#item-25) | Item rarity and quality | Feature | 2026-11-28 | 2026-12-13 | Done in F2. Today one rarity field mixes two ideas (unique, legendary, epic, fine, common, ramshackle). Split it: rarity (common, uncommon, rare, legendary,… |
| [G4](#item-g4) | Event-sourced live play | Green-field | 2026-12-08 | 2026-12-12 | Required (Loren): everything that happens in a run is an event; the event store is the run's only record, its state a projection rebuilt by replaying it, and a whole run can be played back like a film (45); nothing polls (12). Built on NestJS's CQRS module, with the event store in PostgreSQL. **Task list approved by Loren 2026-12-11: [docs/spec/g4-tasks.md](docs/spec/g4-tasks.md); branch `m/g4`.** All 12 tasks done 2026-12-11 (commits b21dd9a…b3bab97): contracts (Loren approved; a die is `{sides, rolled}`), the event store in memory and on PostgreSQL (migration 0005: stream, event, event_touch, event_witness, snapshot, run_state; append-only grants, RLS, player_event view), the run's pure rules in engine/src/run.ts (game time in seconds, G0d D3), commands through @nestjs/cqrs 11 and a per-run queue (cap 20, 30 per person per 10 s, 50 ms budget logged; busy refused), the run room with `since` and fresh views past 100 missed, playback on the server (paces as-it-happened/4x/16x/step), the typed client (`run.do` keeps one key across retries; `live().watchRun`, `playBack`), screens (campaign Runs tab with cards, run page at /play/w/c/r for the GM or an admitted spectator, the app's dialog now also asks for words). Checked: pnpm test 12/12; typecheck all but the known stale legacy .next; web build; api:demo's run story; e2e on PostgreSQL; browser journeys as GM in two tabs (live, double click rolls once, hidden roll, correction, end session with summary, playback with step/16x/stop, a refusal, End run). Not checked in a browser: the spectator view (no second signed-in account; covered by tests and the demo). Store's "time to revisit" signs: none (its own code is about 300 lines across services, memory and PostgreSQL). Usage: weekly 18% → 19%. Review fixes: spectator invitations, admitting spectators on the run page, a spectator's runs (with state) on the home page, a Watch now / Later banner. **Merged to main 2026-12-12 (Loren); Loren pushes.** Deferred: GM-only events don't change state in G4, so a spectator's playback folds only what they see, which must be revisited when hidden events change state (F3/F6); the hard 5 s limit on a command (EV8a) isn't enforced yet (needs a statement timeout; G7). Thin slice: run, sessions, clock, GM rolls (open or GM-only), corrections, playback; spectators filtered. Usage baseline weekly 18% (stop at 23%). |
| [G5](#item-g5) | The actor | Green-field | 2026-12-08 | 2026-12-12 | `Actor` with capabilities from its sources, in the engine and on the new base (P2-6e, P2-D4, P2-D5); presence (27) and backgrounds (28) have their place in it. All 5 tasks done 2026-12-12 (task list approved by Loren 2026-12-12; commits 21e8686…060337f): the sources (`engine/src/sources.ts`: kind, ranks in order, worn items, a placeholder background, effects on the character, state, at most one token), `assemble` (`engine/src/assemble.ts`; each attribute, speed, action and modifier with its source; Improvise always; strain), the round engine on `Actor` (Fighter, Combatant, Mover, GearAction and fighterOf gone; `rulesOf`), `pnpm engine:demo`. Checked: pnpm test 12/12, typecheck all but the known stale legacy .next, web build, a round resolved with assembled actors. Found and fixed: a contracts test G4's review broke (/me's watching). Actions are granted by a kind, rank or item (effects change things, grant none), as the catalogue already models it. Merged to main 2026-12-12 (Loren: "looks great, let's continue"). Usage: weekly 19% → 20%. Deferred: sources are built by F3's character service (none stored yet); backgrounds' design (28); placeholders and staging (27, F4/F6); relationships (26, F6). |
| [45](#item-45) | Event-sourced live play (CQRS), every die an event | Productization | 2026-12-04 | 2026-12-12 | Done in G4. Was Phase 4's core; deferred by Loren as architectural overreach for what this app is. Kept in case replays, undo or the GM bake-off need it. |
| [P2-6e](#item-p2-6e) | The actor | Productization | 2026-12-03 | 2026-12-12 | Done in G5. Phase 2 narrowed 2026-12-03 (Loren): an engine-wide rename nothing needs yet. `Fighter` / `Combatant` / `Mover` → `Actor`; capabilities from their sources (P2-D4, P2-D5); `GearAction` → `UsableAction`. |
| [P2-D4](#item-p2-d4) | The app's `Action` loses its three owner columns | Productization | 2026-12-01 | 2026-12-12 | Done in G5. Inside lib it still carries them; the repository maps them to `grantedBy` (found in 4d). |
| [P2-D5](#item-p2-d5) | The round engine reads actions and ranks through services | Productization | 2026-12-01 | 2026-12-12 | Done in G5. `lib/combat` reads them through lib storage (found in 4d); with capabilities from their sources. |
| [F1](#item-f1) | Worlds, campaigns, runs; versions and pins | Green-field | 2026-12-08 | 2026-12-12 | Publishing versions and updating pins, as decided in [work-areas.md](docs/work-areas.md). |
| [G2](#item-g2) | Auth and access | Green-field | 2026-12-08 | 2026-12-11 | **Done 2026-12-11, merged to main (fast-forward, waiting for Loren's push).** Task list: [docs/spec/g2-tasks.md](docs/spec/g2-tasks.md); calls and guard: [docs/spec/g2-api.md](docs/spec/g2-api.md). Loren signed in for real, invited, and approved. Added after review: display names, userinfo email fallback, admin revokes unaccepted invitations. Nothing under legacy/, the Dockerfile or workflows changed, so the push redeploys the same frozen image. Not in G2: the socket isn't token-checked yet (no play), production tenant and deployment (G7). Usage: weekly 16%→17%. |
| [G3](#item-g3) | The API | Green-field | 2026-12-08 | 2026-12-11 | **Task list approved by Loren 2026-12-11: [docs/spec/g3-tasks.md](docs/spec/g3-tasks.md); branch `m/g3`.** Task 1 done: contracts (packages/contracts/src/g3.ts) **at Loren's review** before tasks 3–8. Task 2 done (b1c572f): item type/description/picture, versions(scope) newest first with publishedAt, CampaignSummary.pinnedWorldVersionNumber, FoldedArtifact.overlaid, revert(campaign, kind, id, base) (fields only; links overlaid stay); contract suite services/src/contracts/g3.ts on both stores. Contracts approved by Loren 2026-12-11 (with value, rarity, quality and ArtifactRef added). Tasks 3–10 done: endpoints (apps/api/src/authoring.routes.ts), drafts gateway (src/drafts.gateway.ts; token checked in socket middleware; old live endpoint removed), typed client drafts/world/live (packages/client), screens under apps/web/app/worlds/[w] (item cards, item page with conflict and live, campaign cards, versions), access e2e on PostgreSQL (tests/e2e-g3.test.ts), api:demo story. API tests 19, client 4, services 33, db 32, contracts 7; web builds. Task 11 done 2026-12-11 in the browser pane (Loren signed in): items list and cards, new item, two tabs (live "Updated just now", unsaved-changes note, conflict view, Keep mine), publish, campaign card, campaign overlay with mark and revert, Update to latest. Found and fixed: the conflict view listed fields this page hadn't changed (Keep mine would have overwritten them); the socket's echo of a page's own save replaced its message. Not clicked: Remove and Take theirs (covered by tests). Close-out: all 12 test tasks pass; typecheck fails only on @tew/web's stale .next types (known); web builds; nothing under legacy/, Dockerfile, workflows or fly.toml changed since main. After Loren's review 2026-12-11: a reusable confirmation dialog (components/Confirm.tsx, useConfirm) replaces the browser's confirm (blocked in the built-in browser); the conflict view lays Yours and Saved side by side with each button under its column; both checked in the browser, with Take theirs and Remove's dialog. **Done 2026-12-11: Loren approved and main was fast-forwarded to m/g3 (Loren pushes).** Usage weekly 18% at close-out (baseline 17%). Deferred: link overlays' revert (F2); rebase preview (F1); campaign card images (F4); API_PUBLIC_URL for the browser's socket in deployment (G7). Usage weekly 17% at task 2's end. Proved on items end to end (authoring, conflicts, versions, pins, campaign overlays, live drafts over an authenticated socket). Usage baseline: weekly 17%. |
| [G6](#item-g6) | Media in object storage | Green-field | 2026-12-08 | 2026-12-11 | P6 on the new base: object storage and an asset library, existing media moved with every reference checked. |
| [G7](#item-g7) | Deployment | Green-field | 2026-12-08 | 2026-12-11 | P7's services in Docker, environments, the cut-over script. |
| [P6](#item-p6) | Phase 6: media in object storage | Productization |  | 2026-12-11 | Done in G6. Object storage and an asset library in the API; existing media migrated. |
| [P7](#item-p7) | Phase 7: platform | Productization |  | 2026-12-11 | Done in G2 and G7. Auth0; separate services (Docker) with a migration script. |
| [G0](#item-g0) | The specification: domain model, schema, events, API (no code) | Green-field | 2026-12-08 | 2026-12-10 | **Signed off by Loren 2026-12-10** (checks 6 and 7 in [docs/spec/g0-proofs.md](docs/spec/g0-proofs.md)). [docs/greenfield-plan.md](docs/greenfield-plan.md), G0. One document reviewed before anything is built; the model is proved (every existing feature, every waiting item, worked scenarios, today's data mapped, the schema traced back, the services' contracts freed of SQLite's compromises, the engine's needs) and signed off by Loren before any code (G1). Answers the schema draft's questions (29); decides the frontend's home, the database toolkit and what is event-sourced. |
| [G1](#item-g1) | Foundation: PostgreSQL, async repositories behind the contracts | Green-field | 2026-12-08 | 2026-12-10 | **Built on `m/g1` 2026-12-10, waiting for Loren to see it before the merge to main** ([report below](#item-g1)). All 15 tasks done: legacy under `legacy/`, PostgreSQL 18 with row-level security, revised contracts (authoring typed by kind) passing in memory and on PostgreSQL, isolation proofs, `pnpm db:demo`. |
| [47](#item-47) | PostgreSQL | Productization | 2026-12-05 | 2026-12-10 | Done in G1. Was Phase 5: Prisma behind the repositories. Deferred: the whole app is synchronous over better-sqlite3, so it means making 141 files async; waits for a concrete reason (more than one server, managed hosting). |
| [29](#item-29) | The schema draft's open questions | Productization |  | 2026-12-10 | Settled in G0. The schema draft's open questions (docs/schema-draft.prisma, end): for PostgreSQL (47). Ownership questions that 5b meets are settled there. |
| [53](#item-53) | The Campaign area places its characters on maps | Productization | 2026-12-08 | Superseded 2026-12-08 | **Superseded 2026-12-08: placements are designed in (F4).** P5b-7d-3a made placements definitions: a world's creatures in the World area's editor, and the campaign's characters as Campaign 1's (from today's tokens). The Campaign area's map of a world location is read-only, so there's no screen yet for a campaign to add, move or remove its own placements. |
| [52](#item-52) | A deleted catalogue entry's id can be reused | Code health | 2026-12-08 | Superseded 2026-12-08 | **Superseded 2026-12-08: identities are never reused in the new schema (G0).** Found writing P5b-7d-2b-1's tests: SQLite reuses the highest id after a delete, so a run's reference to a deleted world or campaign entry could come to mean a new one. Campaign characters never reuse ids (AUTOINCREMENT); the shared catalogue's tables still can. |
| [51](#item-51) | Shared catalogue: an explicit, checked tier column | Code health | 2026-12-08 | Superseded 2026-12-08 | **Superseded 2026-12-08: ownership is a constraint in the new schema (G0).** Loren: who owns a catalogue row (the world or a campaign) is a convention (no campaign id), not a constraint. Give items, creatures, effects, actions, professions, scripts and locations a `tier` column with a CHECK tying it to `campaign_id` (docs/work-areas.md, "Naming tables"). |
| [49](#item-49) | BUG: a GM playing as a character can still edit the world; Back to GM gives a 404 | Productization | 2026-12-05 | Superseded 2026-12-08 | **Superseded 2026-12-08: access is checked on every API call (G2).** Found in P5b-7a's click-through (Loren): playing as a character, the GM could rename an item in the World area, the Back to GM banner stayed, and clicking it gave a 404. Every page load needs an access check. |
| [P2-D16](#item-p2-d16) | Removing a character goes through the services | Productization | 2026-12-03 | Superseded 2026-12-08 | **Superseded 2026-12-08: characters' storage is new (F3).** `deleteCharacter` in `lib/db/tokens` also removes the character's map tokens, round plans, stacks and sightings (found in P2-6a-6). |
| [P5](#item-p5) | Phase 5: PostgreSQL | Productization |  | Superseded 2026-12-08 | **Superseded 2026-12-08: G1.** Deferred 2026-12-05 (Loren): PostgreSQL waits for a concrete reason (47); 5b is done on SQLite. |
| [P2-D8](#item-p2-d8) | The domain's `place` and `owner` for hazards and triggers | Productization | 2026-12-03 | Superseded 2026-12-08 | **Superseded 2026-12-08: the specification (G0).** Location and level stored with a hazard's or trigger's area; world- or campaign-owned (found in maps, M-D / M-E). |
| [P2-D12](#item-p2-d12) | Check the one-time migrations' order against an old export | Productization | 2026-12-01 | Superseded 2026-12-08 | **Superseded 2026-12-08: the importer (F8) replaces the one-time migrations.** The effects steps sit before older ones in `migrations.ts`; harmless for today's database (older exports are refused anyway). Was queued with P5 (deferred). |
| [P2-6d](#item-p2-6d) | Map secrets, and the two direct database imports | Productization | 2026-12-03 | Superseded 2026-12-08 | **Superseded 2026-12-08: maps' storage is new (F4).** Phase 2 narrowed 2026-12-03 (Loren): only if a later phase needs it. `lib/db/story`'s map secrets behind a service; the two `lib/db/connection` imports in `app/`. |
| [6](#item-6) | Route groups import each other's internals | Code health |  | Superseded 2026-12-08 | **Superseded 2026-12-08: the new app's layout.** MapView imports 8 modules from (play)/play; the play page imports 8 from (app). Move the shared pieces to private folders (app/_map/, app/_session/).… |
| [12](#item-12) | /play polls every 3 s | Code health |  | Superseded 2026-12-08 | **Superseded 2026-12-08: live play is pushed (G4).** (AutoRefresh), re-rendering the whole server tree for every client. Fine at this table size. |
| [46](#item-46) | Whole characters read 45 times per play render | Code health | 2026-12-05 | Superseded 2026-12-08 | **Superseded 2026-12-08: the new data layer (G1, G4).** Left out of P4-2's once-per-render reads: reading a character's health the first time rolls and saves it, so caching within a render could roll twice. About 6 ms per render. |
| [P4](#item-p4) | Phase 4: live play, light | Productization | 2026-11-29 | 2026-12-05 | Play stopped rebuilding everything per change: repeated lookups read once per render, the map's render 161 → 26 ms, effects animate without re-rendering (P4-1 to P4-3). Event sourcing deferred (45). |
| [P2-D15](#item-p2-d15) | Recheck polling's server p50 (rose 1.7 → 2.4 ms in Phase 1's play session, p95 fell) | Productization | 2026-11-29 | 2026-12-05 | Moot: polling replaced by the live-play API (P3); play's speed measured instead (37). |
| [37](#item-37) | Play is sluggish in both browsers | Productization | 2026-12-04 | 2026-12-05 | Production refresh 240–260 → 82–91 ms; queries per render 944 → 470; hazard effects' browser cost about a tenth (P4-1 to P4-3). |
| [P3](#item-p3) | Phase 3: NestJS API alongside | Productization | 2026-11-29 | 2026-12-04 | `apps/api` (NestJS, socket.io, a room per campaign) deployed with the web app: play pages refresh when told, walks, pings and effects arrive when recorded (P3-1 to P3-3). |
| [P2-9](#item-p2-9) | Phase 2 close-out | Productization | 2026-11-29 | 2026-12-04 | Phase 2 done 2026-12-04. Play session 2026-12-04: bugs found fixed (36, 40) or not bugs (35, 41); sluggishness (37) and the polling recheck (P2-D15) deferred to P4; containers checked (39). |
| [39](#item-39) | Containers in play: test with a character wearing one | Productization | 2026-12-04 | 2026-12-04 | Loren filled Alfonso's backpack and tool belt on his character page and moved gear with the sheet's Move… menus in play: works. Use from the belt not tried in play (covered by tests/db/use). Refit is a round action (its tooltip reworded, branch m/p2-9c). Clumsy: 44. |
| [41](#item-41) | Item secrets found on the map don't reach the journal | Productization | 2026-12-04 | 2026-12-04 | Not a bug: both secrets found had no discovery linked, and only a linked discovery writes journals. What found secrets should do goes into 43. |
| [40](#item-40) | A search roll stuck after a double click | Productization | 2026-12-04 | 2026-12-04 | A roll asked again before it's rolled keeps its place and id, so a prompt already on screen still rolls it (was: replaced, then 'Nothing to roll') (P2-9a). |
| [36](#item-36) | A token taking a level link to a level with no link back is lost | Productization | 2026-12-04 | 2026-12-04 | A level link whose target level has no link back refuses (the player is told; the GM's log says which level lacks it), instead of putting the token on the same spot, which may be outside that level's walls (P2-9a). |
| [35](#item-35) | No character sheet when playing a character | Productization | 2026-12-04 | 2026-12-04 | Not a bug: since 2026-11-24 a player's sheet and journal are in a second dock on the left edge (Actions on the right). A test now checks characters' and creatures' tokens have sheets. |
| [P2-C](#item-p2-c) | Remove the in-memory repositories | Productization | 2026-12-03 | 2026-12-04 | Service tests run on SQLite (`apps/web/tests/services/`); `packages/services/tests` keeps only the pure tests; 885 lines out, 411 in. |
| [P2-6](#item-p2-6) | Phase 2: tokens, and effects on tokens | Productization | 2026-11-29 | 2026-12-04 | Characters (P2-6a) and tokens (P2-6b) behind services. Phase 2 narrowed 2026-12-03 (Loren): 6c goes into P4, 6d waits for a phase that needs it, 6e after productization. |
| [P2-6b](#item-p2-6b) | Tokens: placing, moving, levels, labels, who's down, allegiance | Productization | 2026-12-03 | 2026-12-04 | `services.tokens`: placing, moving, levels, labels, who's down, allegiance; `lib/tokens.ts` wraps it with plain ids. |
| [P2-D2](#item-p2-d2) | Map tokens' `token_overhead` / `token_side` in the domain's words | Productization | 2026-12-01 | 2026-12-04 | `tokenOverhead`, `tokenSide` (P2-6b-1a). |
| [P2-6a](#item-p2-6a) | Characters: records, players and party, ranks, containers and stacks | Productization | 2026-12-03 | 2026-12-04 | `services.characters`: records, players and party, ranks, health, script state, containers and stacks; `lib/characters.ts` wraps it with plain ids; `lib/db/catalog` removed. |
| [P2-D1](#item-p2-d1) | A character's containers and stacks move to the tokens area | Productization | 2026-12-01 | 2026-12-04 | Containers and stacks are the characters service's (P2-6a-3, 6a-6c). |
| [P2-D3](#item-p2-d3) | A character's rank and the catalogue's types out of `lib/db/catalog` | Productization | 2026-12-01 | 2026-12-04 | Types in `lib/catalog.ts` (P2-6a-5); rank through the characters service (6a-6a). |
| [P2-HS](#item-p2-hs) | Hazard save: "area save" → "hazard save"; the script editor's hints | Productization | 2026-12-03 | 2026-12-03 | One save against a hazard (`hazardSave` with `when`); the script editor offers a door's `locked` and says `activate()` in the activate words. |
| [P2-5](#item-p2-5) | Phase 2: maps (locations and levels, structures, map things, triggers, hazards) | Productization | 2026-12-02 | 2026-12-03 | Five services; activate / deactivate; 61 steps, 2h 44m against 25–30 steps and 1½–1¾ h. [Log](docs/productization-log.md#maps-m-a-to-m-e-every-step). |
| [33](#item-33) | Restructure the backlog and scripting docs | Docs | 2026-12-01 | 2026-12-03 | The backlog as tables; scripting.md as an API reference; with docs/productization.md reorganized into tables and a log (Loren, 2026-12-03). |
| [P2-6c](#item-p2-6c) | Effects on tokens | Productization | 2026-12-03 | Descoped 2026-12-03 | Phase 2 narrowed 2026-12-03 (Loren): absorbed into P4, which rewrites live play. Was: effect instances, strain, aura passes, standing effects behind a service. |
| [P2-7](#item-p2-7) | Phase 2: live play (encounters, rolls, rounds), thin | Productization | 2026-11-29 | Descoped 2026-12-03 | Phase 2 narrowed 2026-12-03 (Loren): absorbed into P4, which rewrites live play (encounters, rolls, rounds, live play on tokens). |
| [P2-8](#item-p2-8) | Phase 2: media, thin | Productization | 2026-11-29 | Descoped 2026-12-03 | Phase 2 narrowed 2026-12-03 (Loren): absorbed into P6, which rewrites media. |
| [P2-4](#item-p2-4) | Phase 2: the catalogue (effects, items, creatures, actions, professions and ranks; wording) | Productization | 2026-11-30 | 2026-12-02 | The effect in the domain's words with its duration and activation (E1–E6); items; the Bestiary; actions and rank chains. [Log](docs/productization-log.md#phase-2-application-services). |
| [20](#item-20) | Next.js security upgrade | Maintenance |  | 2026-12-02 | — |
| [P2-3](#item-p2-3) | Phase 2: story | Productization | 2026-11-29 | 2026-11-30 | Discoveries, links, objectives, journals, scripts' saved state; the story rules in the service. |
| [P1](#item-p1) | Phase 1: domain model and engine | Productization |  | 2026-11-29 | `packages/domain`, `packages/engine`, import cycles 8 → 0, `docs/schema-draft.prisma`. [Log](docs/productization-log.md#phase-1-domain-model-and-engine-done-2026-11-29). |
| [P2-1](#item-p2-1) | Phase 2: calendar (the pilot) | Productization | 2026-11-29 | 2026-11-29 | Service, repository and contract; the recipe in `packages/services/README.md`. |
| [P2-2](#item-p2-2) | Phase 2: users and game sessions | Productization | 2026-11-29 | 2026-11-29 | Users with roles and access rules; logins; game nights, presence, members, the log. |
| [P0](#item-p0) | Phase 0: preparation | Productization |  | 2026-11-28 | Pushed; timing baseline (`docs/baseline-2026-11-28T06-12-30.293Z.json`); Turborepo monorepo on pnpm; CI. |
| [21](#item-21) | Clothing and armor tiles | Art |  | 2026-11-27 | — |
| [22](#item-22) | Placeable tile artwork set 2 (21–40) | Art |  | 2026-11-27 | — |
| [23](#item-23) | Placeable tile artwork | Art |  | 2026-11-27 | — |
| [P](#item-p) | Areas: the rest of the full design | Productization |  | 2026-11-27 | Finished on top of X (Hazards): switched-off hazards a faint outline on the GM's map; fire (a thrown torch, a lit arrow) lights the flammable hazard… |
| [W](#item-w) | Effects copied into each use | Feature | 2026-11-26 | 2026-11-27 | (lib/effectCopy.ts: tunablesOf, tune, retune, effectOfCondition; TuneEffect.tsx in the action and hazard interviews, Improvise and the item /… |
| [X](#item-x) | Hazards | Feature | 2026-11-26 | 2026-11-27 | Hazards (claude/hazards-design.md; lib/hazards.ts, lib/hazardWizard.ts, the Hazards layer and its interview; traps moved to dormant hazards at… |
| [34](#item-34) | WebRTC | Feature | 2026-11-27 | Descoped 2026-11-27 | (voice or video at the table): descoped from the productization refactoring (Loren, 2026-11-27); a feature for after it. |
| [24](#item-24) | Item artwork | Art |  | 2026-11-26 | — |
| [Q](#item-q) | A save belongs to the harm it guards against | Feature | 2026-11-25 | 2026-11-26 | A save belongs to the harm it guards against (Loren, 2026-11-25 / 26; first written as "saves belong to effects, damage unavoidable", a misreading:… |
| [V](#item-v) | Effects as an interview | Feature |  | 2026-11-26 | (lib/effectWizard.ts, EffectInterview.tsx; the rules stay in the existing sentence builder, inside the interview: common rule types as their own… |
| [U](#item-u) | Decouple pure logic from the database before the productization refactor | Feature | 2026-11-25 | 2026-11-26 | (storage split into lib/db/<area>.ts, every caller importing the module it uses, lib/db.ts gone; tables in lib/db/connection.ts, migrations at… |
| [R](#item-r) | Playtest notes (R1–R19) | Feature | 2026-11-25 | 2026-11-26 | Nineteen small fixes and checks from the playtest of 2026-11-25; each is its own row (R1–R19). |
| [R9](#item-r9) | A pursuing action moves only as far as leaves time to do the action | Feature |  | 2026-11-26 | Already so (round 12 confirmed it). |
| [R13](#item-r13) | Level transitions | Feature |  | 2026-11-26 | (2026-11-26: the "Go to …?" prompt was only in the editor's layout, never in sessions; in a round it now waits until the replay shows them reaching… |
| [R19](#item-r19) | Several move orders in one round are drawn as a trail through each waypoint, not a straigh | Feature |  | 2026-11-26 | (2026-11-26) Several move orders in one round are drawn as a trail through each waypoint, not a straight line from the token to the last one. |
| [9](#item-9) | Split lib/db.ts | Code health |  | 2026-11-26 | Done by U (storage split into lib/db/<area>.ts, lib/db.ts gone). |
| [N](#item-n) | Improvise | Feature | 2026-11-24 | 2026-11-25 | (the areas lean steps 1–10, then Improvise: ask, the GM settles how it plays out (narrative, script, map change, effect, place an area), cost and… |
| [T](#item-t) | Hold end states until their animation has played | Feature |  | 2026-11-25 | (lib/walkHold.ts; replays use Replay.newAreas; awaiting Loren's smoke test). Hold end states until their animation has played (Loren, 2026-11-25).… |
| [R1](#item-r1) | The Web action should cause no damage, only immobilize | Feature |  | 2026-11-25 | Loren rebuilds it in the action interview (an effect with its own Might save, no damage). |
| [R2](#item-r2) | Sound for remote players | Feature |  | 2026-11-25 | All players are remote; walls don't muffle yet, and one-off placed sounds aren't shared. |
| [R5](#item-r5) | Check that Dodge really works | Feature |  | 2026-11-25 | it works; R15 now says when it counts (log and stories). |
| [R8](#item-r8) | Check that weapon range overlays really work | Feature |  | 2026-11-25 | they match resolution (refits included). |
| [R11](#item-r11) | Attack bonuses are shown in action descriptions | Feature |  | 2026-11-25 | (the card shows them; Loren will reopen with a case). |
| [R17](#item-r17) | A token with no movement planned was "held up" every second | Feature |  | 2026-11-25 | When an enemy had to close in on it first; now it stops short, touching, said once. |
| [A](#item-a) | Speed as distance over time, with units (highest priority) | Feature |  | 2026-11-24 | (lib/speed.ts; start-up migration to ft/s; forms with units; rounds in ft/s; effect speed changes with units; out of combat real-time walks, Run,… |
| [B](#item-b) | Planning countdown | Feature |  | 2026-11-24 | (app/(play)/play/planClock.ts, PlanCountdown.tsx). When round planning is waiting on one player only (not the GM), a 30 s countdown shows on that… |
| [C](#item-c) | Planning timeline stays put | Feature |  | 2026-11-24 | (sticky plan header in both planning panels). The round plan timeline stays fixed at the top of the planning panel while the action lists scroll… |
| [D](#item-d) | Search box for actions | Feature |  | 2026-11-24 | A search box in the planning panel to find an action (basic or gear) quickly. |
| [E](#item-e) | Chase time as 1-second slices | Feature |  | 2026-11-24 | Pursue, Evade and Follow: the player decides how long (perhaps filling the rest of the plan by default), and the movement is laid out as separate… |
| [F](#item-f) | Refit from a pack to the belt | Feature |  | 2026-11-24 | (Refit also puts things away now). Refit can only swap something into an equipment slot (a hand) today. In rounds, Use only reaches items in a hand… |
| [G](#item-g) | GM playing as a player sees the player's interface | Feature |  | 2026-11-24 | Grown into actors: the GM clicks any token (map or turn order) to see and act as it. |
| [I](#item-i) | Wait (planning) | Feature |  | 2026-11-24 | A Wait card in the planning panel: each click adds 1 second of waiting to the plan. It uses no action, movement, bonus action or reaction; it's a… |
| [K](#item-k) | BUG: dice rolls stop being visible after the first few attempts | Feature |  | 2026-11-24 | The 3D dice (dice-box) show for the first few rolls in a session, then rolls no longer appear on screen. To investigate: the dice-box canvas /… |
| [L](#item-l) | Scripts library (GM) | Feature |  | 2026-11-24 | A Scripts section in the campaign (alongside Items, Creatures, Effects…): a library of reusable, named game scripts. Anywhere a script can be written… |
| [0](#item-0) | Collapse conditions and effects into one thing: effects | Feature |  | 2026-11-13 | An effect is a name, its rules and how long it lasts: so many rounds (with its saves and what ends it), while equipped (offered to items), or always… |
| [0a](#item-0a) | Traps | Feature |  | 2026-11-13 | Traps layer (GM): drag out a rectangle, circle or tripwire; set when it springs (coming into it, starting a round in it, ending a move in it), on… |
| [0b](#item-0b) | Triggers | Feature |  | 2026-11-13 | Triggers layer (GM only, never sent to players): zones drawn like traps; fire when someone comes into one, starts a round in one or ends a move in… |
| [11](#item-11) | No tests | Code health |  | 2026-11-12 | npm test (Node's runner, no dependencies; each file gets its own temp database), run in CI before the build. 253 tests: engine rules (tests/engine),… |
| [1](#item-1) | Player fog recomputes every frame | Code health |  | 2026-11-10 | explored polygons keyed on sightings + walls, current sight on where the viewers stand (not every frame); freeMove works out views lazily, nearest… |
| [2](#item-2) | Dead / duplicate code | Code health |  | 2026-11-10 | Unused: setTokenHp, getSecretLevel, audible. MapView has its own insidePolygon (use lib/visibility's) and a segmentDistance duplicating… |
| [3](#item-3) | Health written twice | Code health |  | 2026-11-10 | saveGame writes hp via saveCharacterState and again via saveCharacterHealth; drop hp from saveCharacterState, and the hp argument of addCreatureToken. |
| [7](#item-7) | Untracked Claude outputs/ folder | Code health |  | 2026-11-10 | gitignored (kept on disk). in the repo: delete or gitignore. |
| [10](#item-10) | Light visibility polygons recomputed per light per frame | Code health |  | 2026-11-10 | viewPast caches each spot's view (grid units) per walls array; lights, the darkness mask, sounds, lasting areas and area effects use it. while… |
| [R3](#item-r3) | Clicking a previous round's target again deselects it | Feature |  |  | — |
| [R4](#item-r4) | Targets that die in a round are deselected automatically | Feature |  |  | — |
| [R6](#item-r6) | A trap set off out of a player's sight shows no set-off marker to them | Feature |  |  | (any lasting effect it left is still seen). |
| [R7](#item-r7) | During a round replay, a large banner and no planning panel for players | Feature |  |  | — |
| [R10](#item-r10) | A planned move's length can be changed by click-dragging the end of its overlay | Feature |  |  | — |
| [R12](#item-r12) | Players can change their target at any time; targets from previous rounds don't carry over | Feature |  |  | — |
| [R14](#item-r14) | A token shows its player's name on hover | Feature |  |  | — |
| [R15](#item-r15) | A round recap with the numbers for the GM, kept after the replay ends | Feature |  |  | (every roll, modifier, DC, save and damage, as in the round log), so rules like Dodge can be checked. Dodge seems to work (R5) but can't be seen: the… |
| [R16](#item-r16) | After rolling, the 3D dice stay on the game area | Feature |  |  | (also the blur: the canvas was sized after the dice library measured it) After rolling, the 3D dice stay on the game area: clear them once the roll… |
| [R18](#item-r18) | The player's round log keeps the newest round's card in view | Feature |  |  | It was easy to miss once the log had scrolled. |
| [4](#item-4) | Health form duplicated | Code health |  |  | Done (HealthFields, parseHealthForm). Health dock tool and character page each have their own fields and number parsing: one HealthFields component… |

## Details

<a id="item-az26"></a>
### AZ26. Night shift bestiary

2026-12-13 · In progress. [The Night Shift](ai/generated/night-shift/README.md) has all 26 entries and portraits, including ten underwater revisions. Finish and inspect transparent overhead and profile tokens, then check the offline guide and JSON links.

<a id="item-g0"></a>
### G0. The specification

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G0.

<a id="item-g1"></a>
### G1. Foundation

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G1.

Task list: [docs/spec/g1-tasks.md](docs/spec/g1-tasks.md), approved by Loren 2026-12-10; decided: everything the frozen app uses moves under `legacy/apps` and `legacy/packages`, the new frontend is a new `apps/web`. Done (branch `m/g1`, 2026-12-10): all 15 tasks, plus two asked for along the way: the authoring contract typed by kind (Loren: `ARTIFACT_SHAPES` in the domain, item typed first, `FieldsOf<K>`; every call names the kind) and a fix to the frozen app's P5b-7d-4 start-up migration (`run_plan_clock` made before the copy; campaign backed up to `data/game.before-run-plan-clock.db`). Checks: `pnpm test` 11/11 packages (legacy web 579 pass, 3 todo; G1 contracts 17 in memory and 17 on PostgreSQL, isolation 5); `pnpm deps` 0 errors (1 expected orphan warning, engine calendar.ts); `docker build` passes; `pnpm typecheck` clean except Loren's stale `legacy/apps/web/.next/types` (regenerated by a dev restart or build). Merged and pushed 2026-12-10. **The deploy took production down** (500): the first deploy since Dec 4 shipped the P5b-7d start-up migrations, which crash on production's older database. Fixed so far: CI PostgreSQL service, the `production` environment's Fly token, `run_level_exposure` (81b757a) and `run_improvisations.run_id` (b159a0b), each reproduced on a database built at Dec 4's commit (9c38d01). After b159a0b the frozen app starts in production, but **it is shelved (Loren, 2026-12-10)**: links from the dashboard go to `http://0.0.0.0:8080/...` because `legacy/apps/web/app/(app)/open/[kind]/[id]/route.ts` builds its redirect from `req.url` (the server's internal address behind Fly); a relative `Location` fixes it. Not fixed, by choice. **Next:** G2.

<a id="item-g2"></a>
### G2. Auth and access

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G2.

<a id="item-g3"></a>
### G3. The API

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G3.

<a id="item-g4"></a>
### G4. Event-sourced live play

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G4.

<a id="item-g5"></a>
### G5. The actor

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G5. Task list drafted 2026-12-12 for Loren's review: [docs/spec/g5-tasks.md](docs/spec/g5-tasks.md); branch `m/g5`. Usage baseline weekly 19% (stop at 24%).

<a id="item-g6"></a>
### G6. Media in object storage

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G6. Task list approved by Loren 2026-12-12 (Tigris in production): [docs/spec/g6-tasks.md](docs/spec/g6-tasks.md); branch `m/g6`. Usage baseline weekly 20% (stop at 25%). Done: 1 contracts (`contracts/src/g6.ts`; an item's image is now a media asset id), 2 object storage (RustFS in docker-compose on ports 9100/9101 because MinIO stopped publishing images in Oct 2025; `services/src/objects.ts` ObjectStore + memoryObjects; `apps/api/src/media/s3.ts` with bucket and CORS made on start, reading S3_* or Tigris's AWS_*/BUCKET_NAME). Done: 3 the store. Per D14a (references only in links), a media asset is an authoring artifact of kind `media` (domain `MediaFields`: name, kind, use, contentType, bytes), and `media_upload` (migration 0008, RLS, players read-only) holds only its upload state; `services/src/media.ts` has beginUpload, registerUpload (checks size and type, throws away a mismatch), listMedia, getMedia, changeMedia, usersOf, removeMedia (refused while used), clearStale (a day). An item's picture is a link of kind `image` to the asset; contracts' `ItemFields.image` (an id) is mapped to and from that link by the API (task 4). Contract tests pass on both stores (5) plus a PostgreSQL RLS check. Done: 4 the API (`apps/api/src/media.routes.ts`; `OBJECTS` dependency, null refuses "no-storage"; conflicts carry `details`; usage table `usage` (migration 0009) counts media-stored and media-viewed per world per day; item `image` is the item's "image" link, checked to be an image in the world's media), 5 the client (`world(w).media`: list, get, change, remove with `inUse`, upload with progress via XMLHttpRequest and the approved refusal wording). Seen once: a full `pnpm test` hung 10 minutes in packages/db isolation.test.ts while `pnpm dev` was running; alone it passes in seconds and the rerun of the whole suite passed. Watch for it. Done: 6 screens (Media tab `apps/web/app/worlds/[w]/media`, `components/MediaLibrary.tsx`, `lib/upload.ts`, `app/media-actions.ts`; the item editor's Image: Choose from media / Upload new / No image; item cards show pictures through signed links; web build passes, browser journeys are task 10), 7 `pnpm media:copy --world <id>` (`apps/api/src/media/copy.ts`, `scripts/media-copy.ts`; reads data/game.db read-only with node:sqlite; report at data/media-copy-report.json, git-ignored). A real run copied 254 files (359 MB) into the demo world Valdris ruhsg and found all 989 references in the old database (current tables and their _v histories); the second run copied nothing. D14a's identity check refuses UUIDs in fields, and many file names are UUIDs, so an asset's exact original name is kept on its `media_upload` row (migration 0010) and its shown name shortens UUIDs to their first 8 characters. Done: 8 (`apps/api/tests/e2e-g6.test.ts`, bucket wanderlust-media-test), 9 (`pnpm api:demo` media story, bucket wanderlust-media-demo). Done: 10 browser journeys (2026-12-11, in Loren's Hello World, signed in by Loren: a dropped upload went straight to RustFS and showed its thumbnail; a PDF refused in the approved wording; Rename through the app's dialog; an empty filter; a new item's Image chosen from media and shown; removing the image refused with what uses it; the test item and image removed afterwards; no console errors. Upload new from the item form uses the same path but wasn't clicked, since the native file picker can't be driven). 11 close-out: `pnpm test` 12/12, typecheck passes except the known @tew/web, web build passes, no change to legacy, Dockerfile, .github or fly.toml. Loren, 2026-12-11: images not attached to any artifact must be imported too. `media:copy` already copies every file in data/images (57 of the 254 files, 86 MB, are referenced by nothing in the old database), and F8 must keep those assets in the imported world's library rather than only the referenced ones. Merged into main by fast-forward on 2026-12-11 (Loren: "merge it"); not pushed (Loren pushes). Loren made the Tigris bucket with `fly storage create` on 2026-12-11; it sets the app's AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION and BUCKET_NAME secrets, which `s3SettingsFromEnv` reads. Deploying the new app is G7's. New wording approved by Loren 2026-12-11: "Nothing matches these filters.", "or drop files here", an upload takes the use being filtered on. Deferred: changing an asset's use in the screens (the API takes it); players seeing pictures in runs (Tier 2). Tests need Node 22+ (`PATH=~/.nvm/versions/node/v24.18.0/bin:$PATH`; this Mac's default node is 18).

<a id="item-g7"></a>
### G7. Deployment

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), G7.

Started 2026-12-11 (Loren: "on to G7"). Usage baseline weekly 21% (stop at 26%). Task list drafted in [docs/spec/g7-tasks.md](docs/spec/g7-tasks.md), approved by Loren 2026-12-11 ("G7 is approved"). Done: 1 (e637799: apps/api/src/settings.ts checkSettings names every missing setting, deployed needs DATABASE_URL, RESEND_API_KEY, MAIL_FROM and storage by Tigris or S3_* name; apps/web/instrumentation.ts refuses a deployed start naming what's missing, warns locally; web /health, kept out of the sign-in proxy; API /health existed). Done: 2 (5b694e5: apps/api/Dockerfile runs through tsx, refuses without settings, runs migrations with `node --experimental-transform-types --no-warnings /app/packages/db/src/migrate.ts`, starts and answers /health with local settings; apps/web/Dockerfile is Next standalone (next.config output), exits 1 without settings (instrumentation-node.ts: Next.js keeps a server up after a throwing register, so it exits), answers /health and redirects to /auth/login; CI builds both images). Locally, `docker run --env-file .env.local` can't read .env.local's quotes and comments: parse it with node's util.parseEnv into a scratch file. Done: 3 (apps/api/fly.toml and apps/web/fly.toml, `flyctl config validate` passes: /health checks, migrations as the API's release_command, web reaches the API at http://wanderlust-staging-api.flycast (needs `fly ips allocate-v6 --private -a wanderlust-staging-api`, a one-time step; the API's force_https is off because Flycast is HTTP only), both stop when idle). Done: 4 (efda557: CI job deploy-staging, API then web, `if: vars.STAGING_ENABLED == 'true'`, token FLY_STAGING_TOKEN or FLY_API_TOKEN). Open question to Loren 2026-12-11: Fly Managed Postgres may not allow CREATE ROLE (fly.io/docs/flyctl/mpg-users; a community report), and the app needs wanderlust_owner, wanderlust_app (NOBYPASSRLS) and wanderlust_player (NOLOGIN, SET ROLE) from packages/db/docker/01-roles.sql. Recommended: staging on our own postgres:18 machine with a volume, MPG tested on a trial cluster before production. Done: 6 (apps/api/src/cutover.ts steps with checks, scripts/cutover.ts, tests/cutover.test.ts 5 pass; `pnpm cutover --target staging --dry-run` run for real 2026-12-11: flyctl signed in, the-enemy-within found, staging apps not yet, target settings missing, stops at F8). The target's settings come only from the shell, never .env.local (the media step runs media-copy.ts directly, not through pnpm's --env-file). Loren 2026-12-11 ("this for now"): staging runs our own PostgreSQL 18 (packages/db/fly: Dockerfile, 01-roles.sh making the roles from OWNER_PASSWORD/APP_PASSWORD secrets, fly.toml with a volume; proven locally: roles, migrations, app login); Managed Postgres to be tried on a trial cluster before production. Done: 5 (docs/deploying.md "The new apps (G7)": environments, staging's one-time steps 1–7, the cut-over). API tests 45 pass. Loren did the one-time steps 2026-12-11 (database deploy needed `cd packages/db/fly && fly deploy`; docs fixed). Claude deployed staging from m/g7 with flyctl 2026-12-11 9:46 PM PT: release_command migrated, both /health ok, sign-in works. Seen: a 500 right after deploy (web couldn't reach the API over Flycast; a minute later 5/5 calls fine, ~1 s first then <10 ms; .internal didn't resolve). API start ~6–8 s. Fly made 2 machines per app. Journeys on staging 2026-12-11 11:15 PM PT (after idle-stop; Loren signed in): admin+GM from FIRST_ADMIN_EMAIL, world "Staging check" (01a26918-2e71-7d96-b792-fc560accc48a) made, an image dropped on Media went to the Tigris bucket wanderlust-staging-media and showed through a signed link, an item "Staging lantern" saved with it; no server errors after the deploy-time one. Rehearsal 2026-12-11 11:49 PM PT, run by Loren: three tries found two bugs, both fixed (a world check before the backup, 9cc3b7e; the live database's locations have no background column, so media-copy reads only columns a table has, fa795b6) and a doc gap (the bucket keys are the staging API's secrets, not .env.local's; f20652b). Final run: backup ok, 216 new files copied into Staging check, 318/318 references found, stopped at F8; all 203 images load on staging, 14 audio/video. Close-out: pnpm test 12/12, typecheck passes except the known @tew/web, build 4/4, no change to legacy, Dockerfile or fly.toml. G7 done; merged into main by fast-forward 2026-12-11 11:52 PM PT (Loren: "merge it"); pushed by Loren 2026-12-12; both deploys green (the frozen app and staging; first run of the new CI steps, including the RustFS service). Follow-ups: Fly made 2 machines per staging app (scale to 1 with `fly scale count 1` if cost matters); the deploy-time Flycast 500 not seen again; production's database to be chosen (Managed Postgres trial) before the cut-over; production's switch comes with F8. Was: Loren names his staging account, then journeys on staging (world, item, upload to the staging bucket), watch Flycast after idle-stop, rehearse the cut-over, 8. Usage at approval: weekly 21% on branch `m/g7` for Loren's review, in the G6 list's form (what Loren can try at the end, decisions, screen wording, tasks). Inputs: greenfield-plan G7 ("separate services in Docker, environments, the cut-over script"), productization Phase 7, today's fly.toml / Dockerfile / .github/workflows/deploy.yml (one Fly machine running the frozen app on a SQLite volume; CI checks then deploys on push to main). Known needs: production PostgreSQL (research Fly's current options), the new web and API as separate services, Auth0 and Resend production settings, the Tigris bucket Loren made 2026-12-11 (secrets AWS_*, BUCKET_NAME), environments (staging and production), and the cut-over script orchestrating the switch (the importer itself is F8). Already on main 2026-12-11: CI gained a RustFS service for G6's storage test (commit 6b6c153d, unverified until Loren pushes).

<a id="item-f1"></a>
### F1. Worlds, campaigns, runs; versions and pins

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F1.

Started 2026-12-12 (Loren: "let's start tier 2"), branch `m/f1`. Usage baseline weekly 22% (stop at 27%). Task list
drafted in [docs/spec/f1-tasks.md](docs/spec/f1-tasks.md), approved by Loren 2026-12-12 ("approved, continue"), wording included. Done: 1 (packages/contracts/src/f1.ts: PublishVersion, CampaignVersion, RenameScope, Rebase, RebaseChange, RebaseConflict, RebasePreview, RunPin, Opened, Dashboard*, F1_ROUTES as path functions like G6; tests/f1.test.ts). Next: 2 the store. Found 2026-12-12: AuthoringRepository.publish(scope) and versions(scope) already take a campaign scope (services/src/authoring.ts); table version has base_version_id (check it records the campaign's world pin at publish) but no note (migration 0011: version.note text; user_opened table for last opened). Manifest entries (version_id, artifact_id, revision) give each version's artifacts, so the preview is a pure three-way comparison in services: base = the pinned upstream version's manifest, upstream = the target version's manifest, downstream = this layer's own revisions of those artifacts (overlays, tombstones). Plan: repository methods to read a version's manifest folded (kind, name, fields, removed) and a layer's own changes; services/src/rebase.ts computes RebasePreview; rebase = preview + pin (campaign) or a run event (task 3); runs.create pins the campaign's latest version (refused "no-version" without one). Then 3–9. Algorithm (decided): repository method `contents(worldId, {version} | {draft: scope})` returns that layer's own artifacts (kind, merged own fields, tombstone); memory.ts publish already records `base` = the campaign's world pin. Campaign preview: base = world pin's contents, up = target world version's, down = campaign draft's own revisions; per artifact in base∪up: added / removed (conflict removed-upstream if down has it) / changed fields by JSON compare (conflict changed-both on fields down also overlays). Run preview: fold campaign version A (with its world base) vs B; runs have no authoring overlays yet, so no conflicts until play state touches artifacts. RebaseChange.kind is z.string() (done, d0fb203). Found: a revision holds its layer's whole contribution (memory.ts revise), so a layer's contents = latest revision per artifact (draft) or the manifest (version). PG makeRun (db/src/repositories.ts ~214) already pins the campaign's latest version or null; F1 makes null refused "no-version" (ripples into tests/demo that create runs without a campaign version). Task 2 done: publish(scope, note?), PublishedVersion.note/base, contents(scope, version|null) on both stores (migration 0011: version.note, user_opened with own-row RLS, proved in isolation.test.ts); services/src/rebase.ts compare/stack/campaignPreview/runPreview; scopes.rename, repin, open, openedLast; contract services/src/contracts/f1.ts (7 tests, both stores). Task 3 done: engine RunRebased event {from,to,conflicts,choices:[]} (GM-only, folds to no state change) and rebase command (server-built only, not in the client Command union); log line "rebased" (contracts g4 LogEntry, api runs.views.ts, web runWords.ts "Updated to version N"); services rebase.ts planCampaignRebase/rebaseCampaign/planRunRebase/rebaseRun (refused "not-newer"); contract f1 has 9 tests, both stores, rebuild agrees. Open: `pnpm test` (turbo, parallel) hung 10+ min in db g4/g6 tests; every package passes one at a time (`pnpm -r --workspace-concurrency=1 test`), recheck at close-out. Task 4 done: apps/api/src/f1.routes.ts (GET /dashboard, PUT /me/opened proved as GM, PUT …/name for world/campaign/run, POST/GET campaign versions with note, GET/POST campaign rebase-preview/rebase, GET run pin, GET/POST run rebase-preview/rebase through the run queue + gateway); world publish takes a note; g3 Version gains note; RunPin numbers nullable (pre-F1 runs); New run refused "no-version" (runs.routes.ts); tests/f1.test.ts (3), API suite 49 pass. Task 5 done: client gains dashboard(), opened(), world.publish(note)/rename, campaign.versions/publish(note)/previewUpdate/update/rename, run.pin/previewUpdate/update/rename (tests/f1.test.ts, client 13 pass). Task 6 done (web builds): home is the dashboard (app/page.tsx, client.dashboard); app/f1-actions.ts; components/F1Controls.tsx (RenameButton via usePrompt, UpdatePanel with preview); campaign Versions tab (app/worlds/[w]/campaigns/[c]/versions); world publish note; Update on campaign and run cards and the run page (Pin section); run Rename on run cards (RunPage h1 holds its own state, so not on the run page); layouts and run page call noteOpened. New wording beyond the approved list: campaign publish confirm "Publish the campaign as it is now?" / "Runs can then play it or update to it.", "Plays no published version", "On world version N", "Comparing…", "Campaign version" heading — report to Loren. Task 7 done: apps/api/tests/f1.test.ts runs its 3 journeys in memory and on a fresh PostgreSQL (6 pass); `pnpm api:demo` gains the F1 chapter (world v2, campaign preview with the Lamp conflict kept, campaign v2, run update, rename, dashboard). Note: media artifacts show in previews by file name (kind media). Task 8 local done 2026-12-12 (Loren already signed in at localhost:3100; migration 0011 applied with pnpm db:migrate): published Test Campaign v1 ("Session zero") and v2, updated Night at the inn from no version to v2 with its preview (Added Lantern), run page shows "Plays version 2" and log "Updated to version 2 (only you)", renamed Test run to end and back, dashboard marks Last opened, New run refused with the approved wording. Fixes found: Update hidden for ended runs; dashboard cards widened, chips nowrap. Staging part waits for Loren's merge and push (the release command migrates). Task 9 done 2026-12-12: `pnpm test` 12/12 (parallel, 55s; the earlier hang did not recur), `pnpm typecheck` 15/15, `pnpm build` 4/4, no diff to legacy. Usage weekly 22% → 23%. Merged into main by fast-forward 2026-12-12 (Loren: "merge it"); Loren pushed, both deploys green. Staging journey passed 2026-12-12 (world "Staging check": world v1 with note, which proves migration 0011 applied; campaign "F1 check" v1 "Session zero" on world v1, run "F1 run" plays v1, v2 published, preview "Nothing changes between these versions.", updated, log "Updated to version 2 (only you)", dashboard Last opened). F1 DONE. Previously: the staging journey (deploy runs migration 0011). Follow-ups for the backlog: the conflicts choosing view (G0b q9, with change requests); a campaign rebase's record of conflicts is returned but not stored; going back to an older version; deleting/archiving worlds, campaigns, runs; Rename on the run page itself (RunPage keeps its own name state). the "no-version" refusal for New run goes in the API (task 4), since store contracts create runs without versions. Today: world versions and a
campaign's pin to the latest exist; campaigns have no versions and runs pin nothing (schema has run.pinned_campaign_version_id
and the run_pin trigger, unused by services/runs.ts); home lists worlds only; no renaming.

<a id="item-f2"></a>
### F2. The catalogue

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F2.

Split into six slices in [docs/spec/f2-tasks.md](docs/spec/f2-tasks.md): F2a effects, F2b actions, F2c items complete (with effect copies), F2d creatures, F2e professions and ranks, F2f scripts library. F2a's task list approved by Loren 2026-12-12 ("F2 is approved"; built-ins replaced by a starter library at his comment). Branch `m/f2a`. Usage baseline weekly 23% (stop at 28%). Tasks 1–8 done 2026-12-12: contracts (packages/contracts/src/f2a.ts), the grammar moved into packages/engine (effectGrammar.ts, 77 tests ported), starter library (engine starterEffects.ts; services ensureStarterEffects, claimed once per world via world.starter_effects_at, migration 0012), effects API (apps/api/src/f2a.routes.ts; a rule the game can't run refused as "Rule N: why"; revert at …/overlay), client effects calls, screens (Effects tab in world and campaign; EffectEditor with the ported sentence builder for rules and for how long it lasts), demo chapter. Local browser journey: starter library on first look, Prone read back, new effect written as text, campaign change marked and reverted (the conflict view not clicked; covered by the client test). Close-out: pnpm test 12/12, typecheck 15/15, build 4/4, no legacy diff. Merged into main by fast-forward 2026-12-12 (Loren: "merge"); pushed and deployed; verified on staging 2026-12-12 (world "Staging check": starter library of 14, effect "Staging rot" written as text and saved). The first deploy run hung 1h44m in the @wanderlust/db tests (cause not found; the re-run passed in 2 min, tests pass locally); branch `m/ci-hang` (one commit) adds a 60s per-test limit with forced exit to the db tests and a 15-minute limit on the CI test step, merged 2026-12-12 (Loren: "merge"). F2b (actions): plan drafted 2026-12-12 on branch `m/f2b` (docs/spec/f2-tasks.md, F2b section), approved by Loren 2026-12-12 ("F2b is approved"); usage baseline weekly 25% (stop at 30%). Tasks 1–5 done 2026-12-12: contracts (packages/contracts/src/f2b.ts; Kind gains "action"), engine actionCard.ts (ActionFields, NEW_ACTION, usableOf, actionSentence, actionCard) and actionInterview.ts (questions, answers ⇄ fields, answerLine) ported with their legacy tests, effectGrammar.effectFromFields (an authored effect as the engine runs it), domain ActionFields shape, store contract services/contracts/f2b.ts (memory + PostgreSQL), API apps/api/src/f2b.routes.ts (each answer carries `card`; bad dice, a non-number to-hit and unknown effect names refused), client `actions` calls. Tasks 6–7 done 2026-12-12: the Actions tab in world and campaign (card grid: name and the card; "Changed in this campaign"), the interview page (components/ActionInterview.tsx: one question at a time, answers list that jumps back, the card read live through engine actionCard over the scope's effects, effects picked from the scope's effects by name, bad answers outlined and Next/Save off, conflict view with both cards, Revert to the world's, Remove through the app's dialog), demo chapter. Also fixed: a test database's drop retries when FORCE can't end another role's background process (the full suite failed on that with the db and API suites running together). Checks: pnpm test 12/12, typecheck 15/15, build 4/4; local browser journeys (Hello World / Test Campaign): built Fire bolt through the interview, published, updated the campaign (preview listed "Added: Fire bolt"), changed damage in the campaign, reverted, bad dice refused, conflict between two tabs then Keep mine, Remove. Merged ("merge this too") and deployed 2026-12-12; verified on staging in "Staging check": built "Staging bolt" through the interview (card read live, Prone from the starter effects), saved, changed its damage by going back to that answer, and the list showed the new card. F2b done; next slice F2c. F2c (items, complete) planned 2026-12-12 in docs/spec/f2-tasks.md on branch m/f2c, approved by Loren 2026-12-12 ("approved, continue with F2c"); usage baseline weekly 26% (stop at 31%). Tasks 1–8 (local) done 2026-12-12: contracts (packages/contracts/src/f2c.ts: ItemGear, ItemEffect, ItemAction, EffectCopy, NO_GEAR; Origin/Revision moved to base.ts so g3 can hold the gear), engine effectCopy.ts (tunablesOf/tune/isTuned/retune on authored effect fields: name, duration, save DCs, the rules' number and dice blanks) and itemCard.ts (itemLine, itemActionCard at the item's reach), domain item shape checks copies, store contract services/contracts/f2c.ts (memory + PostgreSQL), API apps/api/src/f2c.items.ts (gear that doesn't fit the type dropped; a copy keeps only what a copy may change, based on the copy it had or the library's; bad dice and missing effects refused saying which; answers carry `card`), client test, screens components/ItemGear.tsx (gear by type, effects while equipped with Tune/Put back/when taken off, actions from the Actions tab or written with the interview in its item mode), demo chapter. "Copy onto this item" is done on save (the server re-bases each copy on the library's) rather than a separate call. Checks: pnpm test 12/12, typecheck 15/15, build 4/4; local journeys in Hello World: built Ember sword (weapon, Prone copy renamed Knocked flat and marked Tuned, Sweep written with the interview at "as far as the item reaches"), bad dice refused with the reason, card line in the grid, published, campaign updated, minutes tuned in the campaign then reverted (fixed: Tune kept the typed value after a revert). Merged ("merge it") and deployed 2026-12-13; verified on staging in "Staging check": built "Staging blade" (weapon 1d6 +2, Prone copied and renamed Tripped, marked Tuned; Staging bolt copied from the Actions tab), saved, and the grid card read "Deals 1d6 damage (+2 to hit) within reach. While equipped: Tripped. Actions: Staging bolt." F2c done; next slice F2d (creatures). F2d planned 2026-12-13 in docs/spec/f2-tasks.md on branch m/f2d. F2d approved by Loren 2026-12-13; usage baseline weekly 27% at 21:55 UTC (stop at 32%; the weekly window resets 00:00 UTC, so consumption after it is added to 27%). Tasks 1–8 (local) done 2026-12-13 on m/f2d: contracts (packages/contracts/src/f2d.ts; creature joins Kind), engine creatureCard.ts (creatureLine, health must be dice), domain CreatureFields (slots and copies as fields; portrait "image", "token-overhead", "token-side" and "equip:<slot>" as links), store contract services/contracts/f2d.ts on memory and PostgreSQL, API apps/api/src/f2d.creatures.ts (every reference checked in the scope: copies from the scope's effects via the shared settleCopies, items that must fit their slot, pictures that must be images; a removed item leaves its slot empty), client creatures, screens (components/CreatureEditor.tsx, CreaturePages.tsx; Creatures tabs; CopiedEffects/CopiedActions shared with items; "This campaign's" on a campaign's own items and creatures), demo chapter. Also fixed (G3's deferred "link overlays' revert"): a campaign's revert now takes back the links it changed (undo rows: a tombstone with attrs {"undo":true}, skipped by the fold, both stores; no migration), and a link-only change counts as changed here. Checks: pnpm test 12/12, typecheck 15/15, build 4/4; API f2d journeys 6 (campaign creature equipping a campaign item; campaign items copying a campaign effect). Browser, Hello World: built Cave rat (bad health hint, swims, Ember sword in main hand, Prone), published v7, updated Test Campaign (preview "Added Cave rat"), made campaign item Sewer club ("This campaign's"), equipped it on Cave rat in the campaign ("Changed in this campaign"), reverted (Ember sword back, no mark), made campaign creature Sewer king ("This campaign's" in the grid); the creature's interview has no "as far as the item reaches". Not clicked: pictures and the conflict view on creatures (same code as items'). Merged ("merge it") and deployed 2026-12-13; verified on staging in "Staging check": built "Staging wolf" (beast, 2d8+2, Staging blade in its main hand, Prone, Staging bolt from the Actions tab), saved; it read back with the blade in its slot and the card "Beast, 1.8 m. Health 2d8+2. Walks 5 ft/s, runs 10 ft/s. Always: Prone. Actions: Staging bolt." F2d done; F2e (professions and ranks) planned 2026-12-13 in docs/spec/f2-tasks.md on branch m/f2e; approved by Loren 2026-12-13 ("approved, continue"); usage baseline weekly 27% at 22:31 UTC, stop at 32% (the weekly window resets 00:00 UTC: add consumption after it to 27%). Tasks 1–3 done on m/f2e (commits c93ffcb8 contracts packages/contracts/src/f2e.ts, Kind gains profession and rank; c9d5ebc2 engine packages/engine/src/rankCard.ts: rankLine, modifierLabel, rankProblems, wouldLoop, afterRemoving, chainOrder, professionLine; e8026a74 store: domain ProfessionFields/RankFields, services/contracts/f2e.ts professionsContract on memory and PostgreSQL, 3 each; no migration, both kinds were already in artifact_kind). Links: rank→profession "profession", rank→rank it follows "follows", rank→item "starts-with". Tasks 4–8 (local) done 2026-12-13: API apps/api/src/f2e.professions.ts (professions created with a first rank, removal refused while it has ranks; ranks: add next rank = create following it, move = change follows or profession (a profession change closes the gap like removal), remove keeps the chain via afterRemoving; every link checked in the scope; loops refused; settleCopies(…, "rank")), client professions/ranks, screens (components/ProfessionPages.tsx, ProfessionEditor.tsx, RankEditor.tsx; route professions/[[...id]] serving the list, new, a profession, ranks/<id> and ranks/new?profession=&after=; Professions tab after Creatures), demo chapter. Checks: pnpm test 12/12, typecheck 15/15, build 4/4; API 76 (f2e 4), client 25, contracts 29, engine rankCard 4, store f2e 3 on each store. Browser, Hello World: made Law Enforcement with starting rank Beat Cop; Add next rank Detective (+1 Intellect, 1d4 damage, starts with Ember sword; "lots" showed "A number or dice, like +1 or 1d4."); grid card "Ranks: Beat Cop, Detective."; Remove on the profession refused naming its ranks; Beat Cop's "Comes after" offered only "Nothing: it starts the profession"; the removal warning read "Its next rank (Detective) will start Law Enforcement…" (cancelled); published v8, updated Test Campaign (preview listed all three); campaign rank Sergeant after Beat Cop starting with Sewer club ("This campaign's"); moved Detective after Sergeant in the campaign ("Changed in this campaign", chain nested Beat Cop › Sergeant › Detective), reverted (back after Beat Cop, no mark); in the world added Inspector after Detective and removed Detective: Inspector now comes after Beat Cop. Not clicked: the conflict view and actions on a rank (same code as items'/creatures'). Merged ("merge it") and deployed 2026-12-13; verified on staging in "Staging check": made profession "Staging watch" with starting rank Recruit, Add next rank "Watch captain" (+2 Charisma, starts with Staging blade); its card read "+2 Charisma. Starts with: Staging blade." and the chain showed Watch captain under Recruit. F2e done. Next in F2: F2f, the scripts library: planned in docs/spec/f2-tasks.md on m/f2f and approved by Loren 2026-12-13 ("approved, continue"); usage baseline weekly 28% at 23:16 UTC, stop at 33% (the weekly window resets 00:00 UTC 2026-12-14: add consumption after it to 28%). Script names unique case aside across the whole world (the database's artifact_name rule, G0d D14); scripts parsed, never run; run('…') to a missing script allowed and flagged. Plan corrected after approval: scripts are the frozen app's own language, not JavaScript, so the engine gets its tokenizer and parser moved verbatim (packages/engine/src/scriptLanguage.ts, from legacy/apps/web/lib/script.ts lines 179–410; the interpreter moves with play). Built on m/f2f, tasks 1–7 (contracts; engine scriptLanguage.ts; store contract suite f2f on memory and PostgreSQL; API apps/api/src/f2f.scripts.ts; client scripts block; screens ScriptsPage/ScriptPage/ScriptForm/ScriptEditor with CodeMirror in apps/web; demo chapter). Checks 2026-12-13: pnpm test 12/12, typecheck 15/15, build 4/4. Local browser journey (Hello World): editor underlines a mistake's line and a run() of a missing script; library names suggested inside run('; a taken name refused naming the existing script; a mistake refused naming the line; removal warns naming the scripts that run it; in Test Campaign (pinned before these scripts) a world draft's name is refused "in this world", and its own script shows "This campaign's". Not clicked in the browser: revert and the conflict view (covered by the API and client tests). Not ported from the frozen editor: Format, Expand, and game.… suggestions (wait for play). Merged to main on Loren's "merge it" (2026-12-13) and deployed by him ("deploys are green"). Verified on staging 2026-12-13 in world "Staging check": script "Staging alarm" saved with run('Staging lock') underlined and its card "Runs: Staging lock (not in the library)."; "staging ALARM" refused "There's already a script called Staging alarm." F2f done. (A 500 on staging pages beforehand was the browser's expired sign-in; /auth/login renewed it silently.) Granting actions at play time is item [59](#item-59). Seen in passing, not F2c: Test Campaign's update preview listed "Conflicts: your own version is kept: Fire bolt" after its overlay had been reverted and the world's Fire bolt removed; worth a look with F1's preview. Follow-ups (not in F2b): renaming an effect breaks actions that name it (until copies arrive in F2c); the older fields (roll, boosts, rollGrants, areaFires) have no screen; an area that moves with its user isn't possible. Follow-ups: a rule naming another effect holds its name (renaming that effect breaks the rule; links come with copies in F2c); shortcut sentences that make an effect of their own are refused for now (write the effect first); a campaign sees world effects only once published and updated, as items.

<a id="item-f3"></a>
### F3. Characters as instances; inventory

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F3.

Planned 2026-12-14 after Loren's "plan F3": [docs/spec/f3-tasks.md](docs/spec/f3-tasks.md), four slices (F3a the GM's characters, F3b inventory redesigned (44), F3c players' characters, F3d characters in a run), with F3a's tasks; branch `m/f3a`. Loren's answers 2026-12-14: gear moves two ways (pick then place, and place then pick from a list of items that fit the slot); the GM chooses in the world which world creatures can be a player character's basis; players make their own character when they first join a campaign by the GM's invitation (campaign invitations come into F3c). F3a under way on m/f3a: tasks 1–3 done (contracts packages/contracts/src/f3a.ts: CharacterFields {name, creature, rank, own}, ChangeCharacter own values null = back to the creature, Character answer with sheet, creatureName, rank, abilities; engine packages/engine/src/characterSheet.ts: overlay, ownKeys, ranksHeld, characterLine, sourcesOf, abilitiesOf over G5's assemble; store: domain CharacterFields (own values under the creature's names, null gives back; creature, rank, own pictures and own equip:<slot> as links, `slots` set when equipment is its own), contract suite f3a on memory and PostgreSQL). A campaign's characters are its own, so there's no revert for them. Tasks 4–5 done: API apps/api/src/f3a.characters.ts (CampaignCharactersController, registered as F3A_CONTROLLERS; reuses f2d's exported fieldsOf/PICTURES/equipLink and settleCopies with owner "character"; tests apps/api/tests/f3a.test.ts 2 pass), client `characters` block (tests 29 pass). Tasks 6–7 done: screens (campaign Characters tab after Creatures; components/CharacterPages.tsx, CharacterEditor.tsx, app/characters-actions.ts; each own-able field shows From <creature> with Change for this character, or Its own with Use <creature>'s; What it can do from the saved character), demo F3a chapter. Checked locally in the browser on Test Campaign: Old Whiskers (Cave rat, Detective, own health 2d4) saved; Intellect 11 (+1 from Detective (Law Enforcement)); health given back reads 1d6 from the rat. pnpm test 12/12, typecheck 15/15, build 4/4. Merged to main (fast-forward) on Loren's "merge it" and deployed. Verified on staging 2026-12-14: campaign F1 check got creature "Staging rat" and character "Staging Whiskers" with its own health 3d6 (card reads Health 3d6, field marked Its own). F3a done. F3b built on m/f3b (plan in docs/spec/f3-tasks.md): gear is the character's own value `gear` (contracts f3b.ts Stack/Gear), stored with items numbered and `gear:<n>` links (D14a: fields hold no ids); engine packages/engine/src/gear.ts (whyNot, put, take, move, targets, stacks, gearProblems; capacity counts stacks; containers three deep); API checks gear on save; web components/GearPanel.tsx on the character page (pick then place, place then pick, add from the catalogue, counts, take out, Use <creature>'s). Checked locally on Old Whiskers (took out the sword: Sweep left What it can do; Satchel in main hand with 10 Pebbles, kept after reload; 12 warned 'A stack of Pebble holds at most 10.'). Local Test Campaign now has items Satchel and Pebble. pnpm test 12/12, typecheck 15/15, build 4/4. Container sizes added on Loren's ask (small/medium/large, a container holds only smaller ones; replaces three deep). Merged to main (87713ee9) and deployed; verified on staging 2026-12-14: Staging rat given a main hand; Staging Whiskers' Gear panel showed it, and 'Put something here' listed Staging lantern greyed out with 'The Staging lantern doesn't go on the main hand.' F3b done. Next F3c (players' characters); F3 usage ~32% of the 34% stop, so agree a budget with Loren first. F3c planned on m/f3c (two slices; Loren's answers: invitations are to the app in a campaign's context; player picks name, creature, profession, description, background and artwork; the player rolls health with a Roll button, never the server). F3c treated as a fresh request: baseline weekly 2% at 03:26 UTC 2026-12-14, stop at 7%. F3c1 built on m/f3c (approved by Loren): creature field `playable` ('Players can start as this', world creatures only); table campaign_player (migration 0013, row security, owner-run my_campaigns() and join_campaign()); ScopesRepository invitePlayer/withdrawPlayer/campaignPlayers/invitedTo/joinCampaign (contract f3c on both stores); API apps/api/src/f3c.players.ts (/worlds/:w/campaigns/:c/players: invite by email making the account as a player if new and granting the role if missing, emails the Join link /join/<campaign>; withdraw refused once joined; /me/campaigns list and join); client players.* and myCampaigns/joinCampaign; screens: campaign Players tab, /join/[c] (sends signed-out people to sign in and back), home page 'Campaigns you play in'. Checked locally: invited ada@example.test to Test Campaign ('Invited Ada. The email is on its way.'), Join page as Loren says no invitation, Cave rat marked playable and kept after reload. The join itself is checked by API tests and the demo (signing in as a second person locally needs Loren). Typecheck 15/15, build 4/4, tests 12/12 one package at a time (pnpm test in parallel times out db contract suites at 60s while the local dev servers share Postgres; each passes alone). Weekly usage 3% at 04:12 UTC (F3c so far ~1 point). Merged to main (f8e2db3d) on Loren's 'merge it' and deployed; verified on staging 2026-12-14: on F1 check's Players tab invited staging-player@example.test ('Invited Staging Player. The email is on its way.'; Join link https://wanderlust-staging.fly.dev/join/<campaign>); the Join page as Loren reads 'There's no invitation to this campaign for you.' F3c1 done. Next: F3c2 (making a player's character) when Loren says go. F3c2 split into F3c2a (making the character) and F3c2b (the Tavern, editing, history). F3c2a built on m/f3c: a joined player proves the campaign as player (reads without GM-only parts); campaign_player gets character_id, health_dice, health_rolls (migration 0014); store myPlace/recordHealthRoll (once)/createPlayerCharacter (decision 7: the character is stored in the campaign's layer, author 'player'); API /worlds/:w/campaigns/:c/my-character (options: playable creatures, professions with first rank and its starting items, world images; roll: the player's Roll, rolled when pressed, each die kept; make: name, creature, profession, description, background, artwork; first rank's starting items go in its gear); Players tab shows 'plays <name>'; Join page shows Make your character (Roll shows each die) then the made character. Checked locally: Loren made a joined player of new campaign 'Player check' (world version 9) by a direct DB row; made Wren (Cave rat, Beat Cop, rolled 3 on 1d6, background), Players tab read 'Joined Dec 13, 2026 · plays Wren'. Usage weekly 4% at ~06:40 UTC 2026-12-14 (stop 7%). Merged to main (ac907817) on Loren's 'merge' and deployed (migration 0014). Staging 2026-12-14: F1 check's Players tab loads with the new columns (Staging Player still invited, not joined); Join page as Loren reads no invitation. Making a character on staging needs a second person signed in as the invited player (not done). Next F3c2b (the Tavern, editing, history). F3c2b built on m/f3c (Loren: 'F3c2b next'): campaign_player gains health_rolled_at and character_made_at (migration 0015); store changePlayerCharacter (only their own; If-Match; the GM's GM-only links stay), both stores; API GET my-character adds items and history (Invited, Joined, Rolled N health on dice, Made for campaign), PATCH my-character (name, description, background, artwork, gear; creature/rank/health stay the GM's); a player can't add gear: any item's count going up is refused ('Your character can only carry what it has: ask your GM for anything new.'); f3a's check exported as checkOwn; GearPanel gets catalogue={false} for players (no catalogue, no Use creature's, counts capped); screens /tavern (cards per character, 'Still to make' list) and /tavern/<campaign> (components/PlayerCharacter.tsx: sheet, Yours to change, Gear panel, What it can do, History); home links the Tavern, the Join page links the character. Checked locally on Wren (Player check): took the Ember sword out and changed the background, Saved, kept after reload; Sweep gone from What it can do. Wren's history shows only Invited and Joined (made before migration 0015, so no roll/make times). Note for Loren: what a player takes out is gone until the GM gives it back (no Tavern stash yet). Merged to main (1b3f3b6b) on Loren's 'merge it' and deployed (migration 0015). Staging 2026-12-14: /tavern as Loren reads 'You have no characters yet…'; F1 check's Players tab loads (Staging Player invited). F3c done in code; making and changing a player character on staging still needs someone signed in as the invited player. Next: F3d (characters in a run) when Loren says go; open question to Loren: a Tavern stash for what players take out. F3d planned on m/f3d (Loren: 'F3d next'; decisions 8–11 in docs/spec/f3-tasks.md: players' characters stay out of runs until F7; current health is run state; a GM character's maximum health is rolled in the run, once; a run's character changes are events (RunCharacterWritten, RunCharacterGivenBack) projected into the run's layer in the append). F3d treated as a fresh request: baseline weekly 4% at 13:04 UTC 2026-12-14, stop at 9%. F3d1 built on m/f3d: reading in a run folds its campaign version's world version, that campaign version, then the run's layer (both stores; ReadScope = AuthoringScope | RunScope); authoring in a run's scope is refused; API /worlds/:w/campaigns/:c/runs/:r/characters (list, get, make, change with If-Match, POST :id/revert gives it back; players' characters left out; own effects and actions stay the campaign's) plus run-scoped reads of creatures, professions, ranks and items; origin 'run' for one made in the run; the run's log reads 'Made/Changed X in this run', 'Gave a character back to the campaign's'; client run(r).characters and run(r).drafts; screens: Characters link on each run's card, the run's Characters page (components/CharacterPages.tsx with a run Place) with 'Use the campaign's'. Checked locally on Player check (published versions 1 and 2, run 'Character check'): Wren left out; made Inn guard, renamed Inn guard Bram (kept after reload, not in the campaign); added Mags the barkeep in the campaign, updated the run to version 2, changed Mags in the run, then Use the campaign's brought back 'Mags the barkeep'; the play screen's log shows each. Demo F3d1 chapter. Usage weekly 5% at 13:21 UTC 2026-12-14. Next: F3d2 (health in a run, the roster). Loren 2026-12-14: a Tavern stash for what players take out waits (not in F3d; deferred). F3d1 merged to main (cda6e26b) on Loren's 'merge' and deployed (no migrations). Staging 2026-12-15: F1 check's run 'F1 run' has the Characters link; its page loads and, as the run plays campaign version 2 (no creatures), New character says to update the run. Also 2026-12-14 on staging: Loren invited a player at a + alias of his address from the app-wide invitation (no campaign, so no Join link), then from F1 check's Players tab; the player 'Jimmy' joined F1 check. Playable creatures must be world creatures (Staging rat is F1 check's own). F3d1 done. F3d2 built on m/f3d: health in a run as events (engine packages/engine/src/health.ts: healthIn folds CharacterHealthRolled/CharacterHealthSet; changeHealth: damage takes temporary first, never below 0; heal to the maximum; temporary is set; restore); API on the run (GET roster: the run's characters with health, the living first, down at 0; POST characters/:id/health/roll once, the GM's Roll, each die kept; POST characters/:id/health {how, amount}), decided in the run's queue at the expected position; contracts RunHealth/RosterEntry/Roster/ChangeHealth; the run's log words; client run(r).roster/rollHealth/changeHealth; a run's Characters page is its roster (components/RunRoster.tsx). Checked locally on Player check's run 'Character check': rolled Mags 1d6 = 3, 2 temporary, 9 damage left Mags Down and listed after Inn guard Bram, Restore brought 3 of 3 back, kept after reload; the play screen's log shows each. Typecheck 15/15, build 4/4, tests 12/12. Usage weekly 5% at 14:10 UTC 2026-12-15. F3d2 merged to main (f4eb07ad) on Loren's 'merge' and deployed (no migrations). Staging 2026-12-15: updated F1 run to campaign version 3 (adds Staging rat, Staging Whiskers); its roster showed Staging Whiskers 'Health not rolled in this run yet (3d6)'; Roll 3d6 gave 1 + 1 + 4 = 6, 'Health 6 of 6'. F3d done; F3 done. Deferred: a home-page hint for a player with no campaigns (offered to Loren, not answered). Tavern stash built on m/stash (Loren 2026-12-15: 'implement a tavern stash'; fresh request, baseline weekly 6% at 14:58 UTC, stop 11%): a player's stash per campaign is campaign_player.stash (item id → count; migration 0016; both stores, kept in the same transaction as their character change); PATCH my-character moves any item whose count drops into the stash and takes any rise from it (refused beyond it: 'Your character can only carry what it has or what's in your Tavern stash: ask your GM for anything new.'), `drop` throws away from it; my-character answers `stash` with item names. Screens: GearPanel's `stash` prop (a 'Put back from your Tavern stash' list and 'from your Tavern stash' in place-then-pick), the Tavern character page's 'Your Tavern stash' with Throw away (app dialog; disabled until saved). Checked locally: the GM gave Wren an Ember sword; in the Tavern took it out and saved (stash: Ember sword, kept after reload), put it back in the main hand and saved (stash empty). Typecheck 15/15, build 4/4, tests 12/12. Usage weekly 6% at 15:20 UTC. Merged to main (735b2f6c) on Loren's 'merge' and deployed (migration 0016). Staging 2026-12-15: F1 check's Players tab loads with the new column and shows 'Jimmy … Joined Dec 14, 2026 · plays Milo' (Loren made Milo as the player); the stash itself on staging needs someone signed in as Jimmy. Tavern stash done. Usage: weekly window reset 00:00 UTC 2026-12-14; reading 0% at 00:11 UTC, so F3 has used 29% + 0% (stop at 34%). Usage baseline weekly 29% at 23:59 UTC 2026-12-13, just before the weekly reset at 00:00 UTC 2026-12-14: add consumption after the reset to 29%; stop at 34%.

<a id="item-f4"></a>
### F4. Maps and placements

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F4.

Planned 2026-12-15 after Loren's "move on to Tier 2": [docs/spec/f4-tasks.md](docs/spec/f4-tasks.md), six slices (F4a locations and levels with the map shown at scale, F4b structures, F4c tiles, lights and map effects, F4d sounds, notes and controls, F4e placements, the party's start and a run's tokens, F4f triggers, hazards and terrain), decisions 1–5, F4a's tasks; branch `m/f4a`. Loren 2026-12-15 on the plan: map backgrounds are almost always uploaded bitmaps (so the app draws over the image, not instead of it), and a map's scale must be set by the GM by eye, placing and resizing an overlay the size of a token (decisions 2 and 3 rewritten); then "approved". **F4a built 2026-12-15 on `m/f4a`:** 1 contracts (packages/contracts/src/f4a.ts: Location, Level with map image, pixelsPerFoot, perspective, figure height, background, illumination; CreateLevel places above or below), 2 store shapes (domain location and level; links parent, location, map; contract on both stores), 3 API (apps/api/src/f4a.maps.ts: world and campaign, read in a run; parent loops and removing a location with levels or locations inside refused; a level's map image counts as a use of the media asset), 4 client, 5 screens (a Maps tab in worlds and campaigns; locations as cards with their levels; a location's page with Add above / Add below in the app dialog; a level's page with its image, Set scale (a circle 5 ft across unless changed, dragged and sized by its dot, Use this scale) and a measuring line in feet; packages/engine/src/mapScale.ts), 6 demo chapter. Checks: typecheck 15/15, build 4/4, tests 12/12; browser on local Hello World: The Sleeping Dog with Ground floor and Cellar below it, Ground map chosen, scale set (13.511 px per foot, the map 80 ft by 58 ft), a measured line read 86 ft. Map images offered are those uploaded as map or background. Found, not fixed: the media library's "used by" counts items' pictures and now levels' maps, but not creatures' or characters' pictures (pre-existing). **F4a merged and deployed 2026-12-15** (Loren: "merge F4a", "deploy is green"); on staging (Staging check) a location, a level, Ground map chosen, scale set and kept (15.7 px per foot, 69 ft by 50 ft). **F4b built 2026-12-15 on `m/f4b`** (tasks and decisions in f4-tasks.md's F4b section): 1 contracts (packages/contracts/src/f4b.ts: Structure, a wall, door, window or level link on one level with its ends in feet; a door's name, open, locked, lock DC 15; a link's level it leads to and whether there's a link back), 2 store shape (domain structure; links level, leads-to; contract in services/src/contracts/f4a.ts on both stores), 3 API (apps/api/src/f4b.structures.ts: list per level, make, change, remove, break at a point, remove all; world and campaign with the change given back; read in a run; a level with structures or links leading to it isn't removed) and engine (packages/engine/src/structureLines.ts: snapping an end, straightening, breaking, the piece or end under a point), 4 client, 5 screens (a level's page: Wall, Door, Window, Level link to draw; ends join nearby ends, land on lines, line up; Shift straightens; Shift and a click breaks; a chosen piece's ends move; a door's name, Open, Locked, Lock DC; where a link leads and "No link back on X yet"; Remove, Remove all), 6 demo chapter. Checks: typecheck 15/15, build 4/4, tests 12/12; browser on local Hello World's Ground floor: a closed room of four walls, a wall broken in two, a locked named door lengthened by its end, a link to the Cellar, all kept after a reload. Found, not fixed: the page's status line (like "Wall broken in two.") shows in the right-hand column, away from the map; structures save as they're drawn, so a drawing slip is undone by removing the piece (no undo). **F4b merged and deployed 2026-12-15** (Loren: "merge", "deploy is green"); on staging a wall drawn on Staging check's Ground floor and kept after a reload. **F4c built 2026-12-15 on `m/f4c`** (tasks and decisions in f4-tasks.md's F4c section): 1-2 contracts (packages/contracts/src/f4c.ts: Tile, an image of the world's media placed in feet with a size, a turn and an order; Light, all round or a cone, reach, facing, width, colour, flicker, on at the start, name; MapEffect, one of the frozen app's 14 looks over the whole map or a rectangle, intensity, on, name) and store shapes (links level, image; both stores), 3 API (apps/api/src/f4c.parts.ts: `/levels/:id/tiles|lights|map-effects`, `/tiles|lights|map-effects/:id`, world and campaign with the change given back, read in a run; `/effects` was already the game's effects; a level with any isn't removed; a tile's image counts as a use, and the library's "used by" now also lists levels' maps and tiles through services' usersByAsset) and engine (litArea: a light's lit polygon in feet, stopped by walls and closed doors), 4 client, 5 screens (components/MapParts.tsx: Tile, Light, Map effect to place; a tile or an effect's area dragged out, a light clicked in; a chosen one dragged, or sized from its corner dot; changed in its list; the map darkens by the level's light with what each light lights), 6 demo chapter. Checks: typecheck, build 4/4, tests 12/12; browser on local Hello World's Ground floor: a light in the walled room lights only the room, moved and turned into a cone, a tile and a fog area placed, all kept after a reload. Found, not fixed: the tiles, lights and effects panel sits below the walls list, far from the map, so placing means scrolling between them; light markers and effect outlines show only while placing or with one chosen; no "Remove all" for them yet; what they do in play is F6's. **F4c merged and deployed 2026-12-16** (Loren: "mrege", "deploy is green"); on staging a light placed on Staging check's Ground floor and kept after a reload. **F4d built 2026-12-16 on `m/f4d`, waiting for Loren's merge** (tasks and decisions in f4-tasks.md's F4d section): contracts (in packages/contracts/src/f4c.ts: Ambient, a named playlist of the world's audio clips with a volume and each clip's mode, looped in sequence, a layer, by a map event or by hand; Sound, a clip at a spot with its reach, volume, loop, name; MapNote, the GM's text in a rectangle; MapControl, a labelled button with an icon along one edge that runs a world script), store (no migration: the database's artifact kinds already had sound, note, control; an ambient playlist is a "sound" marked ambient; fields can't hold ids, so clips are ordered "clip" links with their modes in "modes"), API on F4c's parts routes (`/levels/:id/ambient|sounds|notes|controls`, in memory and on Postgres; a busy level isn't removed; a sound's audio and a playlist's clips count as uses), client, screens (a "Sounds, notes and controls" section: Sound placed by clicking, Note dragged out, Add an ambient sound, Add a control; clips listened to in their list; a sound's reach, notes and controls drawn on the map), demo chapter. Checks: typecheck 15/15, build 4/4, tests 12/12; browser on local Hello World's Ground floor: a note written and shown on the map, a sound placed, an ambient sound's clip set to a layer, a control along the bottom edge, all kept after a reload. Not checked in the browser: dragging a sound or a note's corner (same code as lights and effects). Found, not fixed: the level's page is now a long column of four panels under the map. Usage: F4 is a fresh request, baseline weekly 6% at 15:25 UTC 2026-12-15, stop at 11%.

<a id="item-f5"></a>
### F5. The story

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F5.

<a id="item-f6"></a>
### F6. Live play on events

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F6.

<a id="item-f7"></a>
### F7. The Tavern and membership

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F7.

<a id="item-f8"></a>
### F8. The importer and cut-over

The green-field plan, [docs/greenfield-plan.md](docs/greenfield-plan.md), F8.


<a id="item-p2-6a"></a>
### P2-6a. Characters: records, players and party, ranks, containers and stacks

Done 2026-12-04 (UTC), 13 commits `76613ef`…`0bab88f`, about 26 minutes: `services.characters`, `lib/characters.ts`, `lib/catalog.ts`; `lib/db/catalog` removed.

<a id="item-p2-6b"></a>
### P2-6b. Tokens: placing, moving, levels, labels, who's down, allegiance

Done 2026-12-04 (UTC), 10 commits `423b49b`…`b45aeb7`, about 25 minutes: `services.tokens`, `lib/tokens.ts`; `MapToken` in camelCase.

<a id="item-p2-6c"></a>
### P2-6c. Effects on tokens

Effect instances, strain, aura passes, items' and creatures' standing effects (`lib/db/effects`) behind a service. Part of P2-6 (split 2026-12-03); measured and split into 5-minute steps when it starts.

<a id="item-p2-6d"></a>
### P2-6d. Map secrets, and the two direct database imports

`lib/db/story`'s map secrets behind a service; the two `lib/db/connection` imports in `app/` gone. Part of P2-6 (split 2026-12-03); measured and split into 5-minute steps when it starts.

<a id="item-p2-6e"></a>
### P2-6e. The actor

`Fighter` / `Combatant` / `Mover` → `Actor` (engine and app, `ActorPlan`); capabilities gathered from their sources (P2-D4, P2-D5); `GearAction` → `UsableAction`. Part of P2-6 (split 2026-12-03); measured and split into 5-minute steps when it starts.

<a id="item-p2-hs"></a>
### P2-HS. Hazard save: "area save" → "hazard save"; the script editor's hints

Planned in maps (M-E) and missed; open on the domain language list ("Hazard save"). Progress: code done 2026-12-03 (one save against a hazard: `hazardSave { levelId, hazardId, tokenId, when }`, `when` activated / enter / inside / leave, replacing `areaSave` and the dormant-only `hazardSave`; a one-time migration for pending rolls; archive format 5; no screen message said "area save"). Then Wording (approved 2026-12-03): a door offers `locked` ("locking shuts it; a locked door won't open"); `activate()`'s hint "resumes it if deactivated; a dormant one goes off". Done 2026-12-03. Originally planned: a Wording step with the rows shown to Loren first: messages saying "area save", and the script editor's suggestions (`apps/web/lib/scriptSchema.ts`: offer a door's `locked`; `activate()`'s hint in the activate words).

<a id="item-p2-6"></a>
### P2-6. Phase 2: tokens, and effects on tokens

Phase 2's next area (docs/productization.md, Phase 2). Brings along: P2-D1 to P2-D5; map secrets still in `lib/db/story`; the two direct `lib/db/connection` imports; and the domain language list's open items that are tokens' and actors': one token per individual with its position as one `MapPosition`; `Fighter` / `Combatant` / `Mover` → `Actor` (engine and app, `ActorPlan`); capabilities gathered by a service from their sources; the remaining snake_case and 0 / 1 flags; the app's `GearAction` → `UsableAction`.

<a id="item-p2-d1"></a>
### P2-D1. A character's containers and stacks move to the tokens area

Found while moving items (Phase 2, catalogue 4b, 2026-12-01).

<a id="item-p2-d2"></a>
### P2-D2. Map tokens' `token_overhead` / `token_side` in the domain's words

Found while moving creatures (Phase 2, catalogue 4c, 2026-12-01).

<a id="item-p2-d3"></a>
### P2-D3. A character's rank and the catalogue's types out of `lib/db/catalog`

Found while moving actions, professions and ranks (Phase 2, catalogue 4d, 2026-12-01).

<a id="item-p2-d4"></a>
### P2-D4. The app's `Action` loses its three owner columns

Found in 4d; goes with the actor work.

<a id="item-p2-d5"></a>
### P2-D5. The round engine reads actions and ranks through services

Found in 4d.

<a id="item-p2-c"></a>
### P2-C. Remove the in-memory repositories

Decided 2026-12-03 (Loren) when Phase 2 was narrowed: the in-memory repositories in `packages/services/tests/` were Claude's addition (A2 onward), not in the plan, and duplicate the SQLite tests. Each service's tests run against its SQLite repository; the contracts in `packages/services/src/contracts/` run against SQLite until P5 adds PostgreSQL. Done 2026-12-04 (UTC) as one milestone, branch `m/p2-c`, 7 commits: about 14 minutes of work (plus 38 minutes waiting for delete permission), of which about 7 went on the checks (two slow full runs, and the build needing a scratch copy: see the working agreement). One test had asserted the in-memory repository's default lock DC (10), not the database's (15).

<a id="item-p2-t"></a>
### P2-T. Campaign membership and the Tavern (new screens)

From the Phase 2 plan (2026-11-29): "Membership and the Tavern with users or tokens, wherever their screens fit." Simplified 2026-12-04 (Loren): no tickbox, nothing stored. A character joins a campaign and stays bound to it until the campaign ends or the character dies; a player who withdraws leaves the character in it, just missing sessions. The Tavern is inferred: characters whose campaign has ended. While there's one campaign that hasn't ended, every character is in it, so there's nothing to build until P5b (campaigns that end, others that start).

<a id="item-p2-7"></a>
### P2-7. Phase 2: live play (encounters, rolls, rounds), thin

Phase 2's seventh area.

<a id="item-p2-8"></a>
### P2-8. Phase 2: media, thin

Phase 2's eighth area.

<a id="item-35"></a>
### 35. No character sheet when playing a character

Found in the Phase 2 play session (2026-12-04). Playing a character as the GM, or as a player in another browser, showed only the Actions panel: no sheet, so journal entries from discoveries and damage out of combat couldn't be checked. Hazard damage appeared to be dealt correctly.

<a id="item-36"></a>
### 36. A token taking a level link to a level with no link back is lost

Found in the Phase 2 play session (2026-12-04). Levels are shaped differently (stepping down, say), so the same spot can be outside the other level's walls: the token was out of reach and Loren fixed it up in world editing. Loren: a link goes both ways unless noted otherwise, each drawn where the way is on its own level. Fixed in P2-9a: with no link back drawn, taking the link refuses and the GM's log says which level lacks it.

<a id="item-37"></a>
### 37. Play is sluggish in both browsers

Phase 2 play session, 2026-12-04 08:35–09:09 UTC, against the Phase 0 baseline (both under `next dev`). Measured:
- Browser: /play refresh p50 241 → 640 ms, p95 496 ms → 1.19 s; polling actions (fx, walks, pings) p50 about 20 → 40 ms.
- Server: the page renders p50 19 → 38 ms; polling p50 1.7 → 3.3 ms (P2-D15: risen again).
- Database: queries per /play render 798 → 1,040; calendar reads 25 → 45 per render; the effects catalogue read whole 71 → 90 times per render. Each query is also about 1.7× slower than in the baseline, the same SQL included (`SELECT now FROM calendar`: 0.035 → 0.058 ms).
Not verified: why the same queries got slower (machine load from two browsers on one machine is a guess), and why the browser's refresh grew far more than the server's render (638 ms of 640 is outside the server; a guess: client rendering and `next dev`). The extra queries per render are measured; that the characters and tokens wrappers (P2-6a, 6b) cause part of them is a guess to check.

**37a, where the time goes (measured 2026-12-04, 16:15–16:18 UTC, built-in browser on Loren's `next dev` with timing on, one player signed in):**
- A /play refresh (every ~3.6 s) takes 300–550 ms: 39–107 ms until the first byte, then 259–341 ms while the rest streams in. The payload is small (11 KB, 49 KB unpacked), so that streaming time is the server rendering the later parts of the page, not the network. The server's own "page" timing (38 ms) covers only the start of the render.
- The browser isn't the bottleneck: one long task (55 ms) in 12 s; 277 elements on the page.
- Each player's page also makes 3 polling requests a second (fx, walks, pings), about 20 ms each (some 50–80 ms).
- Database reads per render that grew most against the baseline: catalogue items 71 → 130, items' effects 60 → 108, effects on tokens 37 → 52 (table renamed in Phase 2), user roles 0 → 43 (new: `characterPlayers` looking up each character's player one at a time, P2-6a-6b), whole character records 0 → 33 (new: `getCharacterPlayer` / `getCharacter` load a whole character where storage read one column, P2-6a), calendar 25 → 45. The call sites are inferred from the queries' text, not traced.
Production build (`pnpm build && pnpm start`, measured 16:22 UTC, 15 s, same player): a refresh takes 240–260 ms, nearly all of it (226–250 ms) before the first byte, so the server render is the cost in production too (dev adds roughly 100–300 ms on top). Polling requests p50 6 ms (dev about 20). No long tasks in the browser. 10 refreshes in 15 s, alternating 1 KB and 8 KB: about twice what a 3-second refresh would make; not explained yet.
Deferred to P4 (Loren, 2026-12-04), since polling is the likely cause.

**P4-1, measured 2026-12-04 23:44–23:48 UTC** (Loren's `next dev`, the GM on a level with three hazards, built-in browser):
- Server, per /play render (119 renders): the map (`LevelMap`) p50 161 ms, the GM's view 11 ms, the page's own start 23 ms. The map is the cost.
- Database, per render: about 944 queries, about 59 ms. The biggest: the whole effects catalogue read 74 times (16 ms); catalogue items 113 times (5 ms); game sessions 10 times (4 ms); whole characters 45 times (4 ms, P2-6a); user roles 78 times (3 ms, P2-6a); items' effects 99 times (3 ms). So roughly 100 ms of the map's 161 ms is computing, not reading: not broken down yet.
- Browser, hazard effects (15 s each): with effects drawn, the main thread was held up 914 ms and 1,550 ms (two runs), worst frame 34 and 50 ms; with them off (localStorage `tew:fx` = `off`), 137 ms, worst frame 18 ms. 60 fps and no long tasks either way. Effects cost the GM's browser 6 to 10 times more main-thread time; small on this Mac (about 6–10% of a core), more on slower machines. Cause, read in the code: with any hazard or effect on the level, the whole map component re-renders about 30 times a second (`frameMs` 33), redrawing every layer, not just the effects, and hazards the viewer can't see count too.

**P4-2, after reading repeated lookups once per render (measured 2026-12-05 17:59–18:00 UTC, same GM view, `next dev`, 48 renders):** queries per render 944 → 429; database time per render 59 → 26 ms; the map's render p50 161 → 26 ms; the page's parts together about 57 ms (was about 200). In the browser a refresh takes about 200 ms in dev (33–38 ms to the first byte), so most of what's left is outside the measured server parts (dev mode and sending the page; production not re-measured). The map's biggest part now: aura looks, 17 ms. Left on purpose: whole characters (45 reads per render: reading one can roll and save its health, so caching within a render could roll twice) and game sessions (10).

**P4-3, hazard effects (measured 2026-12-05 18:41–18:42 UTC, same GM view with three hazards, 15 s each):** effects, hazards' looks and flickering lights now animate by redrawing the canvas directly instead of re-rendering the whole map 30 times a second; the canvas is resized only when its size changes; each hazard's view past walls is worked out once per set of walls instead of every frame. Main thread held up 177 and 180 ms with effects on (was 914 and 1,550; 137 with them off), worst frame 34–49 ms (was 34–50), 60 fps. Not done: skipping effects outside the visible part of the map (the GM's zoom and pan); not needed at these numbers.

**Production, after P4-1 to P4-3 (measured 2026-12-05 18:48–18:49 UTC, `pnpm build && pnpm start`, the same GM view, effects on):** a /play refresh takes 82–91 ms (was 240–260), 58–68 ms of it before the first byte; the page's server parts about 43 ms (the map 29, the GM's view 12); 470 queries and 23 ms of database per render; in the browser 60 fps, worst frame 18 ms, main thread held up 92 ms in 15 s. Done 2026-12-05. When it's picked up: find which parts of the play page's server render take the ~230 ms (time its sections), and why it refreshes twice as often as expected; then fix the biggest. Candidates: the per-render reads above (the two new ones are Claude's); rendering the whole play page every 3 s per client is backlog 12, and P4 replaces polling.

<a id="item-38"></a>
### 38. Editing the campaign mid-session without switching modes

Found in the Phase 2 play session (2026-12-04): fixing the map needed world editing, and switching was slow. Loren: probably just don't require it. Widened the same day: editing library scripts (and creating or editing anything else on the fly) also means leaving the session for the campaign pages, an impedance mismatch between the two modes. Idea: layer the session's state and UI over the campaign interface instead of two separate modes. To solve later.

Decided 2026-12-09 (Loren, G0a review): world, campaign and run relate like forks (and re-forks) of a git repository. Changes made in a run reach the campaign or world through a PR-like change request the GM proposes. Deferred until after the new backend and the other greenfield work.

<a id="item-39"></a>
### 39. Containers in play: test with a character wearing one

Not covered by the Phase 2 play session (2026-12-04).

<a id="item-40"></a>
### 40. A search roll stuck after a double click

Found in the Phase 2 play session (2026-12-04): on the slow page Search could be clicked again before the first request showed; asking the same roll again replaced the request the prompt was showing, so rolling it failed with "Nothing to roll" and the prompt didn't go. Fixed in P2-9a.

<a id="item-41"></a>
### 41. Item secrets found on the map don't reach the journal

Found in the Phase 2 play session (2026-12-04): two item secrets placed on the map; neither was written to the journal when discovered (seen in the player's Journal tab, left dock). Measured 2026-12-04: not a bug. Both secrets found (a rusty knife, a human skeleton) had no discovery linked; finding a secret writes journals only through its linked discovery. Folded into 43 (Loren).

<a id="item-59"></a>
### 59. Granting actions at play time

Loren, 2026-12-13 (F2d planning). An action is an artifact of its own (F2b): a world or a campaign authors it in its Actions tab, so a campaign can already write "Surrender" and "Resist". Today an action reaches someone only by being copied onto an item (F2c), a creature (F2d) or a rank (F2e), which is the catalogue's description, not play. Missing: granting during a campaign, which changes what actors or items can do from some moment on without changing the catalogue.

Examples (Loren):
- The end game of a campaign gives its actors actions that decide how it plays out, such as "Surrender" or "Resist".
- A discovery gives an equipped catalog item a new action.

To decide when it's planned: who receives the grant (every actor, some actors, one character, an item instance or every copy of an item in the campaign); what starts it (the GM, a discovery, an objective, a trigger) and what ends it (never, a time, an event, the GM); whether a granted action is the campaign's action by link or a copy; how play shows it and records it as an event (G4). Relates to 42 (discoveries grant things), F5 and F6, and to G5's sources (a grant would be a new source of actions on the actor).

<a id="item-58"></a>
### 58. Dice seen only by the roller; a blind roll's dice by the GM

**Qualified by Loren 2026-12-15:** only the player who rolls sees their dice. The GM sees a report of the result, not the dice. A blind roll (the player told to roll for the GM only): the GM sees the dice and the report, and the player sees nothing. No one else ever sees dice a player rolls. So 'others' rolls with the 3D dice' is narrowed to the GM seeing a blind roll's dice.

As first written: Loren, 2026-12-10 (G0e review, API-14): dice rolls must be visible, to the viewers the roll's visibility allows, in the browser, using the 3D dice library already in the product (`@3d-dice/dice-box`). Today the roller's browser throws the dice and its physics decides the faces, which are sent to the server to score (`RollPrompt`, `PlanRollPrompt`); other players see only the result. In the new app the faces are recorded in the event (G0c EV16) and every authorized viewer's browser should show the same dice landing on them. Check whether dice-box can be given the faces to land on, or replay the roller's throw, or whether another approach (or library) is needed, and decide with Loren before the roll screens are built.

<a id="item-57"></a>
### 57. Round playback's presentation, checked against playback from events

Loren, 2026-12-10 (G0c review, EV33): a check-in for when the frontend is integrated with the new API. Today a round's replay is drawn from the resolved round the client receives (a second at a time from a shared start, looks from `lib/vfx.ts`, the GM's scrub, each player's story). In the new app, playback is a reading of the run's events on the server, turned into per-viewer updates (G0c EV23, EV33–EV36). Before the round screens are rebuilt, walk through what changes for players and the GM: what's sent and when, how the second-by-second pacing and the shared start carry over, how the GM and players scrub through a round's playback today and how that carries over, and what each player is shown of others' steps. Decide the presentation with Loren then.

<a id="item-56"></a>
### 56. "Previously on…"

Loren, 2026-12-09 (G0b review, M53): as a new session begins, show players what happened last session, played back at an accelerated pace; a fast-follow after the first release. The model already supports it: the last session's events lie between two session snapshots (M50a), and each player's playback shows only what their character saw and knew at the time.

<a id="item-55"></a>
### 55. Isometric maps

Loren, 2026-12-09 (G0b review, M36): add isometric as a map perspective, as a fast-follow after the first release of the new app. G0b keeps positions in feet in the level's own coordinates and treats a perspective as how a level is drawn and measured, so isometric needs no change to the data. Gridless, like every map (Loren).

<a id="item-54"></a>
### 54. Design review: discoveries and knowledge

Raised 2026-12-09 (Loren, G0a review, question J5). Today a discovery is a title and text with a kind (truth, rumour, belief), attached to something the players interact with (G0a G1, G2, D12). Loren: that definition is way too narrow and needs a thorough design review. Also: most things should support the idea of what the GM knows versus what the players know or can learn (for example by a skill roll), dealt with case by case. G0b should model knowledge generally enough not to lock in today's discovery shape.

<a id="item-53"></a>
### 53. The Campaign area places its characters on maps

Found planning P5b-7d-3a (2026-12-08): placements are where every run's tokens start (docs/work-areas.md, "Tokens"). A campaign's placements (its characters, its own creatures) can sit on its world's maps, since campaigns add, but the Campaign area opens a world location's map read-only. Give that map a placements layer the campaign can edit (its own placements only), and a campaign location's map the full editor.

P5b-7d-3b (2026-12-08, branch `m/7d-3b`): the table's other state is a run's. `sightings`, `strain`, `token_follows`, `token_hidden`, `token_statuses`, `token_walks`, `pings`, `link_prompts` and `map_fx` became `run_*`, each row naming its run (written from its token's or character's run); `level_exposure` and `gm_view` became `run_level_exposure` and `run_gm_view`, one per run. The party start is part of the world's maps (`world_party_start`, versioned): marked in the world's map editor (play refuses, saying where to mark it), read by a run at its pin. `map_traps` (emptied into hazards long ago) was dropped, with the dead `trapsToHazards` and its test. Repositories take the run from their scope (exposure, pings, map effects, the GM's view); level-keyed helpers in lib/db/tokens.ts, the GM's view setter and resting still read Run 1, marked transitional (P5b-7d-6). Tests that passed a campaign scope to play's state now pass Run 1's. One-time migration: 1,043 sightings, a walk, 2 pings, the GM's view and 2 exposures are Run 1's; the old tables gone (checked first on a copy). Backed up first: data/game.before-table-state.db. Self-assessment 88/100 (scored after running the existing tests, which had to be fixed first: out of the agreed order).

P5b-7d-4 (2026-12-08, branch `m/7d-4`): encounters and rounds are a run's. Encounters have their own id, their run and their level (`run_encounters`; the rules still hold one per level in a run, item 50). Round plans, aura passes, effects on tokens, assists and improvisations are `run_*`, written with their token's run; roll requests with their character's; the planning countdown is one per level per run (`run_plan_clock`). Lingering harm is on the token it hurts (`run_token_exposures`, was per level), so it goes with them to another level. A character's ranks in the rules are read from its own row in its run (one transitional Run 1 use gone). `seeded_effects` is system bookkeeping. The level-keyed helpers in the round code read Run 1 through one marked helper (`untilConvertedRun`, lib/db/runState.ts; goes by 7d-6); round plans are keyed by level, not encounter, until item 50. Found on the way: older one-time migrations still named tables renamed since (including 3b's `token_statuses`), so on a new database they did nothing: they name the new tables now. One-time migration: 76 roll requests are their characters' runs'; the old encounter and countdown tables gone (checked first on a copy). Backed up first: data/game.before-encounters.db. Self-assessment 89/100.

G0a (2026-12-08): the requirements base ([docs/spec/g0a-requirements.md](docs/spec/g0a-requirements.md)): every capability the app has today (from the 558 test titles, the 200 server actions, the game rules and the design docs; raw lists in [g0a-evidence.md](docs/spec/g0a-evidence.md)), numbered by area (A people and tenancy, B catalogue, C characters, D maps, E play, F rounds, G story, H scripts) with sources; what each waiting Tier 2–4 item asks of the model; seven questions for Loren. Sign-in and invitations revised after Loren's review: Auth0 passwordless, an invitation is the server's link. J1 answered: run changes go back by a PR-like change request (deferred). J2 answered: export and import move the latest version of a campaign with its pinned world version. J3: artwork generation kept as is. J4: a dead character is gone (memorialized in the Tavern and on the player's dashboard); a campaign that ends, completed or terminated, sends its characters to the Tavern as they are. J5: GM versus player knowledge broadly; discoveries need a design review (54). J6: a character's sheet is readable anywhere, the same inside and outside a run. J7: the GM sets an invitee's roles on the server when creating the invitation. G0b (2026-12-09): the domain model, [docs/spec/g0b-domain-model.md](docs/spec/g0b-domain-model.md): rules M1–M64 (people and rights, scopes as forks, artifacts with global identities and GM/player facets, the catalogue, characters and the actor, maps, discoveries and knowledge from [discoveries.md](docs/spec/discoveries.md), a run as its events, play, scripts, the graph as a links table in PostgreSQL), every G0a capability placed; every question answered; **approved by Loren 2026-12-09**. G0c (2026-12-09, **approved by Loren 2026-12-10**): a run as its events, [docs/spec/g0c-run-as-events.md](docs/spec/g0c-run-as-events.md): run and character streams, commands and outcome events, witnesses and looks, projections in the append's transaction, snapshots with outcome digests, undo as striking, per-viewer playback, every event by area, all 78 scenarios walked; multi-tenancy (section 12a, Loren); questions for Loren (the event store, walks, what admins see, per-GM limits); undo dropped (Loren, 2026-12-10: the GM corrects with events). Checks 6 and 7 (2026-12-10): the services' contracts freed of SQLite (S1–S18) and the engine's needs (N1–N11), [docs/spec/g0-proofs.md](docs/spec/g0-proofs.md). **G0 signed off by Loren 2026-12-10.**

<a id="item-52"></a>
### 52. A deleted catalogue entry's id can be reused

Found 2026-12-08 writing P5b-7d-2b-1's tests: a table with a plain `INTEGER PRIMARY KEY` gives a new row the highest id plus one, so deleting the newest entry and adding another reuses its id. A run's copy of the deleted campaign character then resolved to the new one. `campaign_characters` now uses AUTOINCREMENT (ids never reused). The shared catalogue (items, creatures, effects and the rest) has the same exposure for runs' references by id (a token's creature, an item in a pack); fix it the same way, by rebuilding those tables, before runs are created freely (P5b-7e).

<a id="item-51"></a>
### 51. Shared catalogue: an explicit, checked tier column

Loren, 2026-12-07 (planning P5b-7d-2b): a world's catalogue entries and a campaign's additions share a table because a reference to "an item" can be to either and a foreign key points at one table, but which owns a row is shown only by a missing campaign id: a convention, not a constraint. Add `tier` ('world' or 'campaign') with a CHECK that a world row has no campaign id and a campaign row has one; `tests/db/tableNames.test.ts` then checks it for every shared table.

<a id="item-50"></a>
### 50. Several encounters at once on one level

Loren, 2026-12-07 (planning P5b-7d): there could be multiple encounters on one level of a map. Today an encounter's key is its level, so one at a time per level is built into storage; P5b-7d-4 gives encounters their own id (the run and the level as columns), so storage no longer prevents it. Running two at once on one level (whose initiative, which round a token is in, who's in which) is the gameplay part, not designed yet.

<a id="item-49"></a>
### 49. BUG: a GM playing as a character can still edit the world; Back to GM gives a 404

Loren, 2026-12-05 (P5b-7a's click-through): signed in as a GM and playing as a character, he could still open the World area and rename an item; the "Back to GM" banner stayed on screen, and clicking it gave a 404. There should be an access check on every page load: playing as a character, the pages are the player's; the World and Campaign areas are a GM's. Not investigated yet: why Back to GM's address 404s (likely an address from before the work areas moved). With P5b-9 (access rules and roles).

<a id="item-48"></a>
### 48. BUG: free movement reveals the map at the destination before the walk

Loren, 2026-12-05: in free movement (out of combat), when a player moves their token, the map is revealed at the end point of the move before the movement begins. A trap or other trigger may interrupt the walk and keep them from reaching it, so they've seen somewhere they never got to. The map should be revealed as they move (the fog growing from each spot stood on, as the working agreement's "Movement out of encounters" already says). Not investigated yet: whether the server records the end point too early, or the player's screen draws its fog from the token's final position while the walk is still playing.

<a id="item-47"></a>
### 47. PostgreSQL

Was Phase 5 (docs/productization.md has it, with why it was deferred). Measured 2026-12-05: no service is async (`packages/services` has no Promise), 18 storage modules hold about 500 hand-written queries in 213 functions (12 more files outside storage query directly), 33 transactions rely on nothing else running between their steps, and 141 files import storage or services. Moving to an async database (PostgreSQL, through Prisma or not) makes every caller up the chain async, round resolution and walks included (they load data mid-calculation); a rewrite rather than a migration would save none of that, and add a schema redesign (docs/schema-draft.prisma, 1,104 lines; 29's questions). If it comes: convert area by area to async while still on SQLite, swap the database last.

<a id="item-46"></a>
### 46. Whole characters read 45 times per play render

Found in P4-2 (2026-12-05). Every other repeated lookup on the play page is read once per render; characters weren't, because `services.characters.health()` rolls a character's maximum health from its formula the first time and saves it, and a cached read within the same render would miss that save and roll again. A fix: roll every unrolled character's health once before the render (or when a character is placed), then cache the reads. About 6 ms per render in production; not worth it yet.

<a id="item-45"></a>
### 45. Event-sourced live play (CQRS), every die an event

Phase 4 as first planned: session commands become events (CQRS, event-sourced), with every die an event (as plan dice already are). Deferred 2026-12-04 (Loren): architectural overreach for what this is. Revisit only for a concrete need (replays, undo, the GM bake-off).

<a id="item-44"></a>
### 44. Simplify inventory and equipment management

Loren, 2026-12-04, testing containers after the Phase 2 play session: moving gear works but is clumsy. Today there are three places: the GM fills worn containers on the character's page in the campaign editor (Containers section); out of combat a player swaps or stows gear with the Move… menus on their sheet (at once); in a round, Refit (a bonus action, 2 s) swaps a slot from a worn container. Refit's tooltip out of a round said only "not available yet" (reworded 2026-12-04). To be reworked after productization.

<a id="item-43"></a>
### 43. Fold secrets into discoveries

Loren, 2026-12-04: map secrets and discoveries have a lot of overlap; plan a consolidation of the two. Decided 2026-12-07 (Loren): secrets fold into discoveries; a discovery can be placed on a map, and there's no separate secret. Today a map secret is a spot on a level with a name and text, found by Search or revealed by a map trigger, optionally linked to a discovery; only the linked discovery reaches journals (the party's). To settle in the plan: what a placed discovery keeps of a secret today (a spot on a level, found by Search within range or revealed by a map trigger), what finding one writes and for whom (41), grants (42), and moving today's secrets (and their per-run revealed state, P5b-7b-2) into discoveries. After productization by default.

<a id="item-42"></a>
### 42. Discoveries grant things: items to take, effects and more

Loren, 2026-12-04, after the Phase 2 play session:
- A hidden item secret is optionally takable: a rusty dagger with a valuable gemstone in its pommel can be taken; an old boot, size 9, may be a clue but has no value if taken.
- Any discovery can carry grants: items (perhaps the same thing as takable), effects, and other kinds of grant.
Not designed yet. Status After productization by default (features wait for the refactoring); Loren to say if it should come sooner.

<a id="item-p2-9"></a>
### P2-9. Phase 2 close-out

The end-of-phase checks are in docs/productization.md ("Checked at the end of every phase"). P2-9a (2026-12-04, branch `m/p2-9a`): 35 found not to be a bug, 36 and 40 fixed; about 36 minutes of work (09:13–09:50 UTC, less a 1-minute hold), of which about 22 went on the checks: the tests now take about 3 minutes and had to be run in chunks (two runs stopped at the 3-minute limit first).

<a id="item-p2-d15"></a>
### P2-D15. Recheck polling's server p50 (rose 1.7 → 2.4 ms in Phase 1's play session, p95 fell)

From Phase 1's play session (2026-11-29).

<a id="item-p2-d16"></a>
### P2-D16. Removing a character goes through the services

Found in P2-6a-6 (2026-12-03). `deleteCharacter` in `lib/db/tokens` removes the character with its map tokens, their round plans, its stacks and its sightings, in one transaction. It moves with the tokens' live play (P2-7), when tokens, sightings and plans are behind services.

<a id="item-p3"></a>
### P3. Phase 3: NestJS API alongside

docs/productization.md, Phase 3.

P3-1 (2026-12-04, branch `m/p3-1`): `apps/api`, a NestJS app on port 3001 (`API_PORT`) with a socket.io gateway, one room per campaign so campaigns played at once (Phase 5b) only hear their own. The web app's `playChanged()` (68 places) tells it, by `POST /campaigns/:id/changed` with a shared key (`API_KEY`; `API_URL` for where); play pages refresh when told, every 30 s to be safe, and every 3 s as before while the API can't be reached (`API_PUBLIC_URL` for where browsers find it). Not deployed yet: Fly runs without it, on the 3-second refresh. Checked 2026-12-04 in Loren's Chrome: play pages refresh about every 30 s while idle (was every ~1.5 s); the built-in browser can't reach port 3001. Fixes after the merge: the dev and start scripts' path (dist/src), a line when the API starts listening.

P3-2 (2026-12-04, branch `m/p3-2`): walks, pings and script effects arrive when recorded. The server tells the API (`POST /campaigns/:id/news` with the kind and level; `lib/liveNews.ts`); the API passes it to the campaign's pages; a map fetches just that kind, as before. Maps poll every second only while the API can't be reached, with one catch-up fetch on (re)connecting. One socket per page (`lib/liveSocket.ts`), shared by auto-refresh and the map. About 6 minutes of work, 4 of checks (18:42–18:49 UTC); one test file failed on the first run (`lib/mapThings` reached `next/cache` through the new notice; the notice moved to its own module).

P3-3 (2026-12-04, branch `m/p3-3`): the API deployed with the web app: the Docker image builds it and gathers its production packages (`pnpm deploy`, 30 MB), and starts it beside the web server; Fly exposes it on port 3001 over TLS (`API_PUBLIC_URL`); `API_KEY` a Fly secret (docs/deploying.md). Checked by repeating the image's API steps by hand (built, gathered, started: it answered); the first real build is CI's. Deployed 2026-12-04 (Loren): worked.

<a id="item-p4"></a>
### P4. Phase 4: live play over WebSockets, event-sourced

docs/productization.md, Phase 4.

<a id="item-p5"></a>
### P5. Phase 5: PostgreSQL

docs/productization.md, Phase 5.

<a id="item-p2-d8"></a>
### P2-D8. The domain's `place` and `owner` for hazards and triggers

Recommended for Phase 5 (2026-12-03).

<a id="item-p2-d12"></a>
### P2-D12. Check the one-time migrations' order against an old export

Effects' deferred item 6.

<a id="item-p5b"></a>
### P5b. Phase 5b: multiple GMs (the bake-off)

docs/productization.md, Phase 5b. The model: docs/work-areas.md (worlds, campaigns, runs, sessions). Milestones (proposed 2026-12-05): 1 dashboards; 2 the World area at `/world/:w/…`; 3 the Run area at `/world/:w/campaign/:c/run/:r/…`; 4 world ownership in storage; 5 run ownership in storage; 6 the Campaign area and its storage; 7 versions, pins and starting a run (revised 2026-12-05: pinned published versions, no copying; re-planned as P5b-7a…); 8 updating a pin (all or nothing, the run wins); 9 access (own worlds; roles on screen).

P5b-1 (2026-12-05, branch `m/p5b-1`): `worlds`, `campaigns`, `runs` tables (today's data: World 1 › Campaign 1 › Run 1, owned by the first GM until set); `services.worlds` lists a GM's worlds by the access rules; the dashboard is where everyone lands: a GM's worlds, campaigns and runs, a player's characters (all in Run 1 for now; the Tavern empty), the last opened marked and first (`last_visited` cookie, set by `/open/:kind/:id`, which goes to today's pages until the areas move).

P5b-2a (2026-12-05, branch `m/p5b-2a`): the World area at `/world/:w` (its own menu; only World 1 until P5b-4). Items, bestiary, professions, effects and scripts are built once for every level: their pages live in `app/(app)/_catalogue` (not routed) and are mounted at `/world/[world]/…` by one-line routes; they link relative to where they are and their actions save back to the page they came from (`lib/where.ts`). Campaign and run levels will mount the same pages (P5b-3, 6). Old `/campaign/items` addresses are gone.

P5b-2b (2026-12-05, branch `m/p5b-2b`): locations and the map editor moved the same way (`app/(app)/_catalogue/locations`, mounted at `/world/[world]/locations/…`); the play page imports the map from there. Saving map changes rebuilds the world area (`revalidateWorld`) and tells play pages as before.

P5b-3 (2026-12-05, branch `m/p5b-3`): the Run area at `/world/:w/campaign/:c/run/:r`: for its GM (route group `(gm)`, its own menu) the overview (was `/campaign`), characters (was `/campaign/characters`) and sessions (was `/sessions`); for everyone its lobby (was `/lobby`) and the session itself at `…/run/:r/play` (was `/play`). Only their page files moved: their components stay where they were. The world's authoring pages moved into a route group `(author)` so the run isn't under the world's GM menu. Pages link relative to their run, actions save back to it (`actionBase`, `revalidateRun`), play is refreshed by its run's address; links from outside any run use Run 1 (`lib/runOne.ts`) until runs are real (P5b-5). The old Campaign section keeps story, players, export and import.

P5b-4a (2026-12-05, branch `m/p5b-4a`): a GM starts a world from the dashboard (theirs, alone: no campaign). Items, creatures, effects, professions (their ranks follow) and the scripts library get `world_id`: what was there is World 1's; library names are unique within a world (the table was rebuilt once). The World area reads and writes by the world in its address (`scopeOf`, `actionScope`; storage accepts any world that exists: `knownWorld`). A seam to remove in P5b-5: list functions default to World 1 for everything outside the World area (runs, play, rules), since Run 1 is World 1's. Locations and maps are still World 1's in every world (P5b-4b). Media stays shared until P6.

P5b-4b (2026-12-05, branch `m/p5b-4b`): locations get `world_id` (what was there is World 1's): a world's Locations lists, opens and parents only its own, so a new world's starts empty. Levels, structures and the rest follow their location by id and still check for World 1 / Run 1 only, since the map editor shows the run's state too (tokens, triggers, the party start); runs get their own world in P5b-5. Same day, separately on main (`d42cbbe`): the repo root's `.env.local` was being ignored again, so image generation said OPENAI_API_KEY was missing; `next.config.ts` now forces the reload past @next/env's cache.

P5b-5 (2026-12-05, branch `m/p5b-5`): a run's world and campaign are read from storage (`runScope`: the run's campaign and that campaign's world); `currentScope()` is Run 1's from there, no longer a constant. The list and lookup functions (items, creatures, effects, professions and ranks, scripts, locations) need a world: the rules and play pass the run's, so the World 1 default is gone from reads. An effect by id comes from whichever world it's in. Still to come: save functions keep a World 1 default (only tests rely on it), and the run's own state (tokens, story, sessions…) is Run 1 only until runs can be started (P5b-7).

P5b-6a (2026-12-05, branch `m/p5b-6`): the Campaign area at `/world/:w/campaign/:c` (the dashboard's campaign link goes there): Overview, Story and Players (still the old section's pages), Items, Bestiary, Effects, Scripts, the catalogue pages built once. Items, creatures, effects and scripts get `campaign_id` (none: the world's; set: that campaign's own, lib/db/campaignRows.ts). A campaign and its runs see the world's entries and their own; the World area sees the world's alone. World entries in a campaign carry a World badge and open read-only (form disabled, buttons gone, "From the world: read-only here. Edit in the world"); storage refuses edits outside where an entry was made. Split from P5b-6 (2026-12-05): professions and locations, with their ranks and maps, are P5b-6b. Not yet: making a campaign; an entry opened by id isn't checked against the campaign.

P5b-6a fix (2026-12-05, branch `m/p5b-6a-fix`, after Loren's click-through): a world item in a campaign still showed Upload, + Add action and the effect ticks (the read-only wrapper hid only buttons), and saving its actions or effects while equipped wasn't checked. Now its actions and effects show as plain text (`readOnly` on ActionsSection and StandingEffects), the form hides every control, and storage refuses a campaign changing a world item's or creature's actions or effects. Found on the way: those two save actions read Run 1's scope, not the page's, so in a world other than World 1 they checked effects against the wrong catalogue (since P5b-4a); they use the page's now.

P5b-6b (2026-12-05, branch `m/p5b-6b`): Professions and Locations in the Campaign area. Both get `campaign_id`; a profession's ranks, and what a rank grants (modifiers, items, actions), are edited where the profession is; storage refuses the rest. A world profession and its ranks open read-only (their add, move and remove controls gone). A world location opens with its details read-only and its map in the players' view (the map editor's existing read-only mode: no walls, triggers, secrets or other GM-only layers); you can still switch levels. Every map action checks its location first (`guardLocation`): from the Campaign area a world location is refused; in a run the GM's edits still go to the world's map until runs have their own copy (P5b-7). The level picker kept the campaign out of its address; fixed. Not screen-checked by Claude (no way to reach the dev server from its shell).

P5b-6b follow-up (2026-12-05, Loren): "From the world: read-only here. Edit in the world" is now a notice at the top of every such page (items, creatures, effects, scripts, professions, ranks, locations), not a line below the form.

P5b-7a (2026-12-05, branch `m/p5b-7a`): world versions for the catalogue (docs/work-areas.md, "Versions and pins"). "Publish version" on the World overview copies the world's items, creatures, effects, scripts and its items' and creatures' actions (effects while equipped are a column of theirs) into `<table>_v` under the next number, ids unchanged (lib/db/versions.ts). A campaign is built on one version (`campaigns.world_version`; its overview: "Built on ‹world› version N", "Update to version M"); the Campaign area and play (Run 1, through Campaign 1) read the world at that version and the campaign's own rows as they are now; the World area reads its working state. Lookups by id (a token's creature, an item in a pack) read the pinned row, or the current one where the version hasn't got it. A one-time migration made World 1's data its version 1 and built Campaign 1 on it (checked first on a copy of Loren's database). Split from P5b-7a (2026-12-05): professions, ranks and their grants and actions are P5b-7a-2; until then they're read as they are now everywhere.

P5b-7a-2 (2026-12-05, branch `m/p5b-7a-2`): professions and ranks are versioned too: the professions, their ranks, how ranks advance, their modifiers, granted items and actions. Play's rank lookups (a character's rank chain and what it gives, a rank's name in combat) read the run's pin; editing reads the working state. Versions published before (World 1's from P5b-7a's migration, and any Loren published since) got today's professions and ranks once (checked first on a copy of the database). Found in P5b-7a's click-through: item 49 (access).

P5b-7b-2 (2026-12-05, branch `m/p5b-7b-2`; done before 7b-1, Loren): a run's map state over the map's definitions (lib/db/runState.ts). A door's open and locked, a light's or effect's on / off and an effect's intensity, a secret revealed, a trigger's fired-for and found: the map's value is how a run starts, the run's row (`run_structures`, `run_switches`, `run_secrets`, `run_triggers`) is play's. Hazards: a run's copy of an authored one when play changes it (read under the authored id; `removed` when play takes it away), and areas play makes are the run's own (`hazards.run_id`). Play (a scope with a campaign, the play page's map) reads and writes Run 1's; the World area's map editor reads and writes the map's. Firing and fire spreading are always play. A one-time migration copied Run 1's current state (90 doors and windows, 17 switches, 4 secrets; checked first on a copy); all 22 hazards are the map's. Loren's database backed up first: data/game.before-run-state.db.

P5b-7b-1 (2026-12-07, branch `m/p5b-7b-1`): world versions for maps: locations, levels, walls and doors, tiles, lights, ambient and placed sounds, notes, controls, secrets, triggers, effects, and hazards placed on the map (play's stay its run's). Play and the Campaign area read the map at the campaign's pin (lib/db/versions.ts, `mapPin`); play with Run 1's state over it, the Campaign area without (`authoring(world, campaign)`); the World area's map editor reads its working state. A run's copy of a hazard is taken from the pinned version, so play can still change one the world has since removed. Level and location names on tokens, level-link prompts and discoveries read play's pin. Versions published before got today's maps once (Loren's three; checked first on a copy). Loren's database backed up first: data/game.before-map-versions.db.

P5b-7c (2026-12-07, branch `m/p5b-7c`): campaign versions for its own entries and maps. "Publish version" on the campaign's overview (once it's built on a world version) copies the campaign's own items, creatures, effects, professions and ranks, scripts, actions and maps into the version tables (`v_campaign`: 0 for a world's versions, the campaign's id for its own), with the world version it was built on (`campaign_versions`). A run plays one campaign version (`runs.campaign_version`; its overview: "Built on ‹campaign› version N", "Update to version M"): play reads the campaign's rows at that version and the world's at the version it was built on; the Campaign area reads its working state. Play's scope now carries its run (`runScope` → `runId`). A one-time migration made Campaign 1's state its version 1 (built on World 1 version 3) and Run 1 plays it (checked first on a copy). Loren's database backed up first: data/game.before-campaign-versions.db. Story (discoveries, objectives) is P5b-7c-2.

P5b-7c-2 (2026-12-07, branch `m/p5b-7c-2`): a campaign's story in its versions. Discoveries and objectives get `campaign_id` (today's: Campaign 1's); they and discovery links are copied into campaign versions (a world has no story). A discovery's found and an objective's status, revealed and details revealed are a run's (`run_discoveries`, `run_objectives`), whoever changes them: play, a script, or the GM on the story page. The story page (still the old Campaign section) reads the campaign as it is now (`campaignScope()`), play at the run's pinned campaign version, both with Run 1's state over it. A one-time migration copied Run 1's story state and added today's story to Campaign 1's version 1 (checked first on a copy). Loren's database backed up first: data/game.before-story-versions.db. Self-assessment 87/100 (maintainability 15/20: six run-state overlays, each with its own upsert; P5b-7d should give them one shape).

P5b-7d-0 (2026-12-08, branch `m/p5b-7d-0`): the storage and scope rules (Loren, 2026-12-07; docs/work-areas.md): game state only in run-owned tables, apart from definitions; every game-state row carries its run id; scope explicit and typed, built only at the boundary; no defaults or fallbacks. `RunScope` (world, campaign, run); `lib/runScope.ts`: `runScopeOf(params)` (a run page's scope from its address, checked against storage; else 404) and `checkRunScope` (a scope bound into a server action, checked again on the server). The run area's layout uses it, with an explicit Run-1-only stop until P5b-7d-6; the run overview's update action takes its run's scope bound by the page (the pattern). Tests resolve `next/*` modules. Self-assessment 92/100. Re-planned P5b-7d (Loren's comments, 2026-12-07): 7d-1 clock and sessions, 7d-2 characters and party, 7d-3 tokens and the table, 7d-4 encounters and rounds (encounters get their own id; lingering harm and effects move onto the token), 7d-5 definitions without state, 7d-6 the last defaults.

P5b-7d-1 (2026-12-08, branch `m/p5b-7d-1`): the clock and sessions are a run's. The calendar is one clock per run (rebuilt; it allowed one row), timers and game variables are keyed by name within their run (rebuilt), and sessions with their events, members and presence, and script triggers, carry `run_id`. Their storage functions and repositories take a `RunScope` and check the run exists in that campaign and world (`knownRun`, replacing the World-1-only check); operations by id check the run too (a two-run test caught a script trigger deletable from another run). `currentScope()` is typed a `RunScope` and marked transitional, with `runOneUntilConverted()` for storage code in areas not yet converted (tokens, journals), the story page's run actions and the World editor's hazard clock; seven session functions nobody called are gone. A one-time migration made today's clock (7.9 minutes), 9 sessions and 226 events Run 1's (checked first on a copy). Loren's database backed up first: data/game.before-run-clock.db. Self-assessment 91/100.

P5b-7d-2a (2026-12-08, branch `m/p5b-7d-2a`): characters and their party are a run's. Loren (2026-12-07): a player character keeps what it gains (sheet, containers, journal) back in the Tavern; the GM's named characters are the campaign's with state per run (P5b-7d-2b). A character's `run_id` is the run it's in (none: the Tavern); the characters repository takes a `RunScope`, lists and changes only its run's characters, and reaches containers through their character's run; a run's party is its characters in the party. Journal entries name the run they were written in (read whole: the journal travels); objective assignments and who learned a discovery are the run's. Three dead journal functions removed. Moved: roll requests to P5b-7d-4 and sightings to 7d-3 (they live in round and token code); the list queries in lib/db/tokens.ts and maps.ts still read every run's characters (right while Run 1 is alone; 7d-3). New marked transitional Run 1 uses: the story page's assignments and recipients, a character's ranks in the rules (7d-4). One-time migration: 16 characters (9 in the party), 17 journal entries, 6 stacks are Run 1's (checked first on a copy). Backed up first: data/game.before-run-party.db. Self-assessment 89/100.

P5b-7d-2b-1 (2026-12-08, branch `m/7d-2b-1`): characters are instances of creatures; the GM's named characters are the campaign's. Loren (2026-12-07): a creature is the type, a character a unique instance; the template gives the guardrails (type, hit dice, movement, actions), a character only what makes it unique (`own`, over its template; which fields: one list, OWN_FIELDS); Human sets the baselines. Tables are named for the level that owns their rows (run_, campaign_, world_, player_; shared catalogue, system), checked by tests/db/tableNames.test.ts with an exceptions list naming each one's milestone. `characters` → `run_characters` (template, own values, state: health rolled, player, in the party); `journal_entries` and `objective_characters` → `run_*`. New `campaign_characters` (template, own values), versioned with the campaign; a run gets a copy of each when pinned or updated (the copy holds only the run's changes; one the campaign dropped stays, keeping what it had). Every read goes through the `run_character_sheets` view (run, campaign character, template at the run's pin, generated from the field list). Discoveries are found with a campaign character. Campaign archive format 6. One-time migration: own values are what differs from Human; Run 1's 7 GM characters became Campaign 1's (same ids) with Run 1 copies; health from other hit dice rerolled on 1d10 keeping damage, except Mother (Loren is remaking her); Human itself is left for Loren to update and publish. Checked first on a copy. Backed up first: data/game.before-character-instances.db. Self-assessment 88/100.

P5b-7d-2b-2 (2026-12-08, branch `m/7d-2b-2`): players' characters are theirs. Loren (2026-12-08): leaving a run folds what a character gained back into it. New `player_characters` (the player's, an instance of a creature, its own values, its health between runs) and `player_container_items`; a run's row names its player's character and stays as that run's record when it leaves (`departed`). Joining a run (lib/db/playerCharacters.ts) starts its row from what it has now (health and containers copied in; the same row if it was in that run before); one run at a time. Its journal is read across all its runs' rows. `container_items` → `run_container_items` with its run id. A new player's character is made through player_characters and joins Run 1 (transitional, until starting a run: P5b-7e). No screen joins or leaves yet (7e), and they don't check the caller is the character's player yet (7e must). Also: deleting a character no longer touches a discovery column that no longer exists; a value a run took away stays away when a campaign drops that character. One-time migration: 9 players' characters became theirs; 6 stacks name Run 1 (checked first on a copy). Backed up first: data/game.before-player-characters.db. Self-assessment 90/100.

P5b-7d-2b-3 (2026-12-08, branch `m/7d-2b-3`): the screens for characters as instances (wording approved by Loren). The top navigation (Campaign, Sessions) is gone: the dashboard and breadcrumbs lead everywhere. A scope bar under the breadcrumb says which level a page edits (world blue, campaign purple, run green; also on the old Story and Players pages). The Campaign area has Characters (list, new, edit): the campaign's own characters, each "Based on" a world or campaign creature, changeable (how Mother moves to a Construct). The character editor shows what only the template gives (type, health dice, speeds) greyed out, "From ‹creature›: change it there." (a player's own page: "From Human.", since they can't). A run's character page: one of the campaign's has Campaign G0d (2026-12-10, **approved by Loren 2026-12-10**): the schema, [docs/spec/g0d-schema.md](docs/spec/g0d-schema.md): one database with the world in every key and row-level security; artifacts as revisions and manifests with JSON fields folded by layer; the links table and its walks; the event store, snapshots and the run's projections; the draft's open questions answered; all 90 of today's tables mapped; four questions for Loren (Drizzle, one revisions table, epic rarity, RunImported). G0e (2026-12-10, **approved by Loren 2026-12-10**): the API, [docs/spec/g0e-api.md](docs/spec/g0e-api.md): scope addresses proved on every request, Auth0 tokens and rights guards setting row-level security, authoring as revisions with optimistic concurrency, one command endpoint per run, views shaped for screens, a socket room per run with position-based catch-up, playback sessions, export and import, media by signed URLs, administration without content, the typed client in the UI's terms; three questions for Loren (the frontend's home, commands over HTTP, shared zod contracts). | ‹run› tabs and "Changed in this run:" chips, each putting that field back to the campaign's; others say "Only in this run" or "‹player›'s character"; the run's list notes which. Campaign pages build their scope from the address and check it again in their action (`campaignScopeOf`, `checkCampaignScope`). Not in this milestone: deleting a campaign character, its tags and rank on the campaign page, the Based-on change refreshing the greyed fields before saving, the scope switcher on other pages (items, maps, story). No migration. Self-assessment 88/100.

P5b-7d-3a (2026-12-08, branch `m/7d-3a`): placements and run tokens. Loren (2026-12-08): where the GM places things is a definition, and each run's tokens are its own; today's positions became the placements. New `map_placements` (a creature, or one of the campaign's characters, on a level; a world's or a campaign's; versioned). `map_tokens` → `run_tokens` with its run and the placement it came from (ids unchanged). Building or updating a run copies in a token for each placement it doesn't have (a campaign character's: the run's copy of it); the run's tokens stay where play left them. The tokens repository decides by scope, as doors and lights do: the map editor edits placements (the World area its world's creatures; the Campaign area sees the campaign's too), play its run's tokens. Play's token list, reads and writes are filtered by the run. Not yet: the level-keyed side tables (statuses, hiding, follows, walks) and sightings (P5b-7d-3b); the Campaign area placing its characters (item 53). One-time migration: 26 tokens are Run 1's; 18 creatures became World 1's placements and 5 GM characters Campaign 1's; existing versions got them (checked first on a copy). Backed up first: data/game.before-placements.db. Self-assessment 89/100.

<a id="item-p6"></a>
### P6. Phase 6: media in object storage

docs/productization.md, Phase 6.

<a id="item-p7"></a>
### P7. Phase 7: platform

docs/productization.md, Phase 7.

<a id="item-p2-d6"></a>
### P2-D6. Levels stop filling in defaults when read

Found in M-A (2026-12-02).

<a id="item-p2-d7"></a>
### P2-D7. A hazard's fields required, with the domain's defaults

Measured in M-E2d (2026-12-03).

<a id="item-p2-d9"></a>
### P2-D9. Tests through a GM login for how the item form and hazard interview save

Effects E6.

<a id="item-p2-d10"></a>
### P2-D10. Tests for the "still …" messages out of a round, and "runs" effects through inventory and the character form

Effects E6.

<a id="item-p2-d11"></a>
### P2-D11. Hazard edge cases: once-only spent mid-catch; a run-out hazard's effects staying until the next is made

Effects E6.

<a id="item-p2-d13"></a>
### P2-D13. Durations in months and years

Effects' deferred item 10.

<a id="item-p2-d14"></a>
### P2-D14. "While in use" activation

Effects' deferred item 11.

<a id="item-p0"></a>
### P0. Phase 0: preparation

Pushed; timing baseline (`docs/baseline-2026-11-28T06-12-30.293Z.json`); Turborepo monorepo on pnpm; CI.

<a id="item-p1"></a>
### P1. Phase 1: domain model and engine

`packages/domain`, `packages/engine`, import cycles 8 → 0, `docs/schema-draft.prisma`. [Log](docs/productization-log.md#phase-1-domain-model-and-engine-done-2026-11-29).

<a id="item-p2-1"></a>
### P2-1. Phase 2: calendar (the pilot)

Service, repository and contract; the recipe in `packages/services/README.md`.

<a id="item-p2-2"></a>
### P2-2. Phase 2: users and game sessions

Users with roles and access rules; logins; game nights, presence, members, the log.

<a id="item-p2-3"></a>
### P2-3. Phase 2: story

Discoveries, links, objectives, journals, scripts' saved state; the story rules in the service.

<a id="item-p2-4"></a>
### P2-4. Phase 2: the catalogue (effects, items, creatures, actions, professions and ranks; wording)

The effect in the domain's words with its duration and activation (E1–E6); items; the Bestiary; actions and rank chains. [Log](docs/productization-log.md#phase-2-application-services).

<a id="item-p2-5"></a>
### P2-5. Phase 2: maps (locations and levels, structures, map things, triggers, hazards)

Five services; activate / deactivate; 61 steps, 2h 44m against 25–30 steps and 1½–1¾ h. [Log](docs/productization-log.md#maps-m-a-to-m-e-every-step).

<a id="item-25"></a>
### 25. Item rarity and quality

**First after productization: item rarity and quality** (Loren, 2026-11-28). Today one `rarity` field mixes two ideas (unique, legendary, epic, fine, common, ramshackle). Split it: **rarity** (common, uncommon, rare, legendary, unique: how hard it is to come by) and **quality** (ramshackle, crude, basic, fine, exquisite: how well it's made). *Scales revised 2026-12-10 (Loren, G0d review):* rarity mundane, uncommon, rare, legendary, unique; quality crude, common, fine, exquisite, masterwork (G0b M19; today's values mapped in G0d section 11). Domain model (`Item`), the item editor and list, migrating existing items (fine → quality fine; ramshackle → quality ramshackle; epic → rare?, to settle with Loren), export / import, and any rule that reads rarity. Not slipped into Phase 1: the domain mirrors the app there (checked by the parity check), and this changes what items are, data and UI included, so it waits for the domain to own the type.

<a id="item-26"></a>
### 26. Relationships, not sides

**After productization: relationships, not sides** (Loren, 2026-11-28). Today each token has one of three sides (party, hostile, neutral), and how two tokens stand is worked out from those alone, the same both ways: a hostile creature can't be the town watch's enemy without being the party's too, and "turning" a character means switching their whole side. Generalize to **directed relationships**: how each token regards each other present token (ally, enemy, neutral), not necessarily returned (a charmed character regards their friends as enemies while the friends still regard them as an ally). Defaults from **factions** (the party, a cult, the watch, wildlife) and the GM's stances between factions; then per-pair overrides set by the GM, scripts (`game…`) and effects (a modifier like "regards its allies as enemies" for a charm, generalizing today's "can't attack whoever caused it"). Effects over pair overrides over faction stances. Used wherever sides are today: targeting friendlies or enemies, auras' "who", Hide's watchers, sparing. A rule change, so not in the refactor (its non-goals); the domain model gets a Relationship concept when it's built.

<a id="item-27"></a>
### 27. One presence per character and creature

**After productization: one presence per character and creature** (Loren, 2026-11-28). Today a character can have a token on every level (placing them on a level only replaces their token on that level), so with encounters open on two maps they seem to be in two places at once, and the GM can switch between them. Rule: **a character or creature exists in one place**: its presence (one `MapPosition`) is where play happens with it. A token on any other level is a **placeholder** (a stand-in where it will appear when that level is staged for play: shown faded, not an actor: no turns, no sight, not a target, not in encounters). Staging a level for play (moving the party there) moves each presence to its placeholder. To settle: what happens to an encounter the character leaves unresolved (they drop out of it? the GM must end it first?), and whether a creature can be staged too. The domain records the invariant now (one presence per character per campaign; a unique index in the PostgreSQL schema).

<a id="item-28"></a>
### 28. Backgrounds

**Low priority, after productization: backgrounds** (Loren, 2026-11-28). A character's background (upbringing, trade, social standing) as a **capability source** of its own, beside professions, equipment and a creature's kind: what it grants (skills, boosts, actions) is combined into the character's capabilities like the others. This is where bonuses or penalties tied to who a character is belong, rather than to an ethnicity (the concern raised earlier): a background is chosen and describes what they've lived, not what they were born as. With capabilities worked out from independent sources (domain: Actor and Capabilities), adding it means adding one source and its editor.

<a id="item-29"></a>
### 29. The schema draft's open questions

**Before Phase 5: the schema draft's open questions** (docs/schema-draft.prisma, end). (1) Presence: see "one presence" above (staging a creature off-map would make a token's level optional). (2) Where "epic" goes in the rarity split (above). (3) Whether lasting effects (a curse) follow a character to their next campaign: today effects sit on tokens, so they stay in the campaign. (4) Lists of ids the database can't check (whom a hazard activated on, whom a trigger fired for, targets): join tables if stale ids ever matter.

<a id="item-30"></a>
### 30. Softer edges on hazard areas

**After productization: softer edges on hazard areas** (Loren, 2026-11-29, from a playtest screenshot: a green gas cloud cut off in straight lines along the walls, a hard rim on the round pool). Two sources, both in `drawLasting` (`app/(app)/campaign/locations/[id]/mapLayers.tsx`, ~line 329): the area is clipped to what's visible past walls (`viewPast`), which gives hard straight cuts; and its shape is filled to a crisp edge. Fix: feather both, e.g. fade the fill out over the last ~10–15% of the radius (a radial gradient, or the shape's own falloff per look), and soften the wall clip by drawing it through a mask blurred a few pixels (as the light layer's `ctx.filter = blur(…)` already does), so gas seems to press against walls rather than be sliced by them. Keep it readable: the area's true extent still shows (a faint line or the fade's start), since it decides who's caught. Check every hazard look (gas, fire, smoke, water, ice) on overhead and portrait maps, in the editor and in play.

<a id="item-31"></a>
### 31. Action VFX on the @wanderlust/vfx baseline

**Alongside softer hazard edges: action VFX on the `@wanderlust/vfx` baseline** (Loren, 2026-12-01). Revise the visual effects of actions (mostly attacks, and weapon effects stacked on them) using the new `packages/vfx` package (`VfxManager`, particle pool, decal layer, weapon strokes, damage presets) as the baseline. Bring the package's intent into the game engine where it makes sense (what an attack or a stacked weapon effect looks like follows from the action and its damage, as a round resolves). The weapon and action effects in `@tew/vfx` are the minimum visual baseline for the feature: nothing shipped looks less than they do. Done with the softer edges, or right after: both are how effects read on the map. VFX is the word (Loren, 2026-12-01): see docs/domain-language.md.

<a id="item-32"></a>
### 32. No-code objective conditions, alongside scripts

**After productization: no-code objective conditions, alongside scripts** (Loren, 2026-11-29). Today an objective's success and failure conditions are scripts (`success_check`, `failure_check`), evaluated only when the GM presses Check; the GM then settles it (Succeeded / Failed), or a script does. Add a second way to write a condition, **in addition to scripts, not replacing them**: a small builder of clauses picked from lists ("discovery X is found", "timer Y has run N days", "character Z is down / dead", "variable V equals …", combined with all / any). Either kind can be used per condition (or both, with all / any between them). When a condition is met, the GM is told and offered to settle it ("suggest settling"); nothing settles on its own, so the GM keeps control of every consequence. While there: drop or revive the two fields nothing acts on (`success_within_days`, a hidden field; `penalty_after_days`, stored but unused). Lives in the story service (Phase 2), with the condition evaluation beside the script runner.

<a id="item-33"></a>
### 33. Restructure the backlog and scripting docs

**Restructure two docs: the backlog as tables, scripting as API documentation** (Loren, 2026-12-01). (1) `BACKLOG.md`: every item, finished ones included, becomes a row of a table instead of a bullet or a section, with columns for its notable data: status, date added, date completed and the like (the right columns settled when it starts). (2) `docs/scripting.md`: reads and works like typical API documentation, for other GMs in advanced playtests: a well-structured way to look up the query and command language (what each object, property, function and command is, its parameters, what it returns, examples). Not tied to productization; the script language's `conditions` → `tags` (E4f) lands first, so the reference documents the new words.

<a id="item-34"></a>
### 34. WebRTC

**WebRTC** (voice or video at the table): descoped from the productization refactoring (Loren, 2026-11-27); a feature for after it.

<a id="item-m"></a>
### M. Item damage

**Item damage.** Effects that damage certain materials (durability goes down; at 0 the item breaks). Equipped gear is exposed; anything put away in a belt or pack is protected.

<a id="item-o"></a>
### O. Rework the action definition form

**Rework the action definition form** (Loren, 2026-11-25; next priority once the areas KISS steps are done). The action editor is confusing and suits attacks, not other actions: to-hit, damage and the area's save sit at the top for everything; area, lasting, timing and duration controls are always shown with a long paragraph explaining them; range, targets and "can be used on" are spread out; "Attack fields are optional" is the only hint for non-attacks. Likely shape: pick what kind of action it is first (an attack, an area, an effect on someone, on yourself…) and show only the fields that kind uses, in plain sentences, with the lasting-area part reusing the GM's Areas settings.

<a id="item-s"></a>
### S. Reactions that watch others

**Reactions that watch others** (Loren, 2026-11-25). A reaction readies an effect whose trigger does the reacting, and triggers today only watch whoever has the effect (hit, attacked, would be hit, damaged, hitting, moving, start of round). Add triggers on another creature (an ally, or anyone) within N feet being hit, attacked or damaged ("when an ally within 30 feet takes damage from an attack…"), with the reaction able to act on that creature (heal it, raise its defense) rather than on its user. Later question: should the action interview ask "what sets it off?" and make the trigger effect, or keep building trigger effects in the catalog (like saves)?

<a id="item-y"></a>
### Y. Roll visibility

**Roll visibility** (Loren, 2026-12-02; after the productization effort). When the GM asks a player for a roll, they choose who sees it: public (everyone), GM only, GM and player, or player only. This changes the earlier rule that a player sees only their own rolls: that still holds where the roll's visibility includes them, but a roll can now also be shown to the GM and the other players, or hidden from the player who rolls it.

<a id="item-5"></a>
### 5. Six hand-rolled useSyncExternalStore stores

**Six hand-rolled `useSyncExternalStore` stores** (`targetMode`, `scrub`, `moveMode`, `gmPlanner`, `ScriptPick`, `ambientPlayer`): a small generic `createStore<T>()`.

<a id="item-6"></a>
### 6. Route groups import each other's internals

**Route groups import each other's internals.** `MapView` imports 8 modules from `(play)/play`; the play page imports 8 from `(app)`. Move the shared pieces to private folders (`app/_map/`, `app/_session/`). File moves only.

<a id="item-12"></a>
### 12. /play polls every 3 s

**`/play` polls every 3 s** (`AutoRefresh`), re-rendering the whole server tree for every client. Fine at this table size.

<a id="item-13"></a>
### 13. Gaps the tests found

**Gaps the tests found** (each is a `{ todo }` test: fix, then drop the todo):
- ~~Open-ground routes arc off the straight line~~ Fixed 2026-11-13 (of equally short routes, the straightest wins; found while testing traps).
- Two effect rules render badly: a "when you take damage" damage trigger ("your Might increases by ? for ? rounds") and an "it takes" amount from an attribute modifier ("your:fortitude"). Not makeable in the builder; only older data. Likely moot after #0. (`tests/editing/effectGrammar.test.ts`)
- Script ternary branches can't assign (`a ? x = 1 : x = 2`). (`tests/editing/script.test.ts`)

<a id="item-20"></a>
### 20. Next.js security upgrade

Next.js security upgrade — complete 2026-12-02
Upgraded apps/web Next.js and @next/env from 16.4.3 to exact 16.5.0; preserved pnpm 10.12.4 and configured experimental.agentUpgrade = "security". Separate branch security/next-16.5.0; original checkout unchanged. Local/remote branches, package files, history and open PR checks found no equivalent work.
Verification: frozen-lockfile install, next --version (16.5.0), workspace tests (638 passed, 3 existing TODOs), typecheck and production build passed. Build requires NODE_ENV unset rather than inherited development; ran env -u NODE_ENV pnpm build. npm bulk advisory lookup for 16.5.0 returned no advisories. Production standalone server started against isolated temporary data. Existing Turbo output/cache warnings remain non-blocking. No delegates; account allowance telemetry unavailable. No unrelated refactors or Future Defaults adoption. Next: merge branch, install dependencies and restart development server; PR publication requires permission.

<a id="item-21"></a>
### 21. Clothing and armor tiles

Clothing and armor tiles — complete 2026-11-27
Generate 20 tiles: four each for head, chest, hands, legs and feet, ranging visually from everyday clothing through reinforced/padded/mail/plate equipment. Exact selected inventory and prompts: `data/equipment-tiles/manifest.json`. Same weathered palette, strict overhead flat lay, genuine transparency, separate 256 × 256 PNGs with high-resolution originals. Paired equipment shares one tile; no wearers/mannequins. Qualitative protection categories only, no game statistics or real-world protection claims. No app/database changes. Deliver assets, preview and ZIP.
Bound: 20 sequential built-in image calls plus at most 4 targeted corrections, no delegates; reuse established export/checks. Stop at completion, exhausted bound, service block or more than five percentage points of observed account usage increase. Weekly usage baseline 3% before generation on 2026-11-27; check between calls. Shared account usage is not request attribution; separate image allowance unavailable. Preserve other working-tree edits.
Delivered 20 transparent 256 × 256 tiles under `data/equipment-tiles/tiles/`, high-resolution originals in `originals/`, slot-organized preview `preview.png`, prompts/provenance `manifest.json`, checks/hashes `verification.json`, and package `data/equipment-tiles.zip`. Verified four assets per slot, image decoding, dimensions and alpha transparency; visually inspected isolated equipment, overhead/flat-lay orientation and material differentiation at tile size. Used 20 sequential built-in image calls, no corrections or delegates. Weekly account usage stayed at 3% at reported precision from approximately 16:52 to 17:04 PST on 2026-11-27; this does not measure exact request/image cost. No remaining asset-delivery work; no game-stat assignment or app integration performed.

<a id="item-22"></a>
### 22. Placeable tile artwork set 2 (21–40)

Placeable tile artwork set 2 (21–40) — complete 2026-11-27
Approved: stool, bench, writing desk, footlocker, wicker basket, wooden bucket, clay urn, candle cluster, bedroll, ladder, pickaxe, shovel, hammer, crowbar, chain coil, key ring, coin pouch, scroll bundle, pressure plate, coffin. Same contracts as set 1: strictly overhead, matching weathered palette, separate transparent 256 × 256 PNGs, untouched high-resolution originals, preserved aspect ratio. Output `data/placeable-tiles-02/`, manifest and preview; no app/database changes. Reuse set 1 export and checks.
Bound: 20 sequential built-in image calls plus at most 4 targeted corrections, no delegates. Stop on completion, exhausted bound, service block or usage increase above five percentage points. Baseline weekly account-wide usage: 2% before generation on 2026-11-27; check between calls. Account-wide movement is shared consumption, not request attribution; separate image allowance unavailable. Existing unrelated working-tree edits preserved.
Delivered all 20 tiles under `data/placeable-tiles-02/tiles/`, untouched selected high-resolution originals under `originals/`, and complete package `data/placeable-tiles-02.zip`. Used 22 sequential calls: 20 initial plus ladder-framing and bedroll-viewpoint corrections. Superseded originals retained in `rejected/`. Verified dimensions, decoded pixels and alpha for every 256 × 256 tile; visually inspected overhead composition and contact sheet at actual tile size. Prompts/provenance in `manifest.json`, checks/hashes in `verification.json`, preview in `preview.png`. Weekly account usage remained 2% from approximately 16:21 to 16:34 PST, 2026-11-27, at reported precision; this is shared account telemetry, not exact request/image cost. No remaining work in this asset-delivery scope.

<a id="item-23"></a>
### 23. Placeable tile artwork

Placeable tile artwork — complete 2026-11-27
Generate the approved 20 objects (chest, wardrobe, trapdoor, torch, lever, net, crate, barrel, sack, rope coil, lantern, brazier, table, chair, bed, rug, book, backpack, floor grate, bear trap). Each must be strictly overhead, transparent, separately saved at 256 × 256 with its higher-resolution original preserved. Match existing painted, weathered earth-toned artwork. Deliver under `data/placeable-tiles/`; no application/database integration requested.
Bound: 20 sequential built-in image generation calls plus at most 4 targeted correction calls; no delegates. Stop at completion, exhausted bound, service block, or usage stop threshold. Codex weekly account-wide baseline: 1% used on 2026-11-27 before generation; check before/after calls, stop above a five-percentage-point increase. Shared account usage is not request attribution; separate image-service allowance is not exposed. Preserve prompts, source paths and validation in the asset manifest. Verify alpha, dimensions and overhead composition. Existing `docs/productization.md` changes are unrelated.
Delivered all 20 individual transparent 256 × 256 PNGs in `data/placeable-tiles/tiles/`, with unmodified high-resolution originals in `originals/`. Used 22 sequential built-in calls (20 initial, 2 viewpoint corrections for chair and bed), no delegates. Superseded originals retained in `rejected/`. Verified every tile's dimensions, alpha transparency and decoded pixels, reviewed overhead composition and the full contact sheet at tile size. Aspect ratios preserved with transparent padding. Prompts and provenance: `manifest.json`; checks and hashes: `verification.json`; preview: `preview.png`; package: `data/placeable-tiles.zip`. No remaining work in this asset-delivery scope. Account-wide weekly usage moved from 1% at about 16:03 PST to 2% at about 16:19 PST on 2026-11-27 (one percentage point, not proven task attribution; separate image usage unavailable).

<a id="item-24"></a>
### 24. Item artwork

~~Item artwork~~ — closed 2026-11-26 (Loren supplied art for the eight rejected items; every item now has art)
Generated and linked 58 of the 66 missing item illustrations using built-in `image_gen`: muted detailed illustrations on ivory backgrounds, early twentieth-century equipment, preserving explicitly named models. All 9 existing item images preserved; 67/75 items now have art. Outputs: `data/images/item-*-generated.png` (Great Axe: `item-1-great-axe.png`). Database backup and original inventory: `data/item-artwork/`; exact prompts, per-item outputs and errors: `manifest.json`; checks: `verification.json`.
Verified all 58 PNGs (square, at least 1024px, CRC/decompression), matching database links and exactly one matching asset-library entry each. All other item fields and original artwork references equal the backup. SQLite integrity check passed. Visually inspected generated outputs as returned. No application code changed; no deployment performed.
Remaining blank after image service output moderation rejections: Police Positive Revolver (38), Mk 2 Grenade (50), Dynamite and Fuse (53), Tarot Deck (55), Switchblade (70), Brass Knuckles (71), Lockpicks (72), Tommy Gun (74). Tarot output was flagged sexual; other rejected outputs were flagged illicit. No retries or substitutes. Next action: user-provided replacement artwork or a separately reviewed follow-up for these eight only; preserve the 58 completed outputs.
Bound exhausted: 66 sequential generation attempts, 58 successes, 8 rejections, zero retries/delegates. Codex weekly account-wide usage moved from 1% at approximately 16:16 PST to 3% at 16:42 PST on 2026-11-22 (two percentage points; not proven request-level attribution, separate image allowance not exposed). No observed reset during work. Original limit: stop above five percentage points; further generation requires a reviewed extension of the 66-call bound. Existing package/public-asset changes were present before this task and were left untouched.

<a id="item-a"></a>
### A. Speed as distance over time, with units (highest priority)

~~**Speed as distance over time, with units (highest priority).**~~ Done 2026-11-24 (`lib/speed.ts`; start-up migration to ft/s; forms with units; rounds in ft/s; effect speed changes with units; out of combat real-time walks, Run, followers second by second). Every speed becomes a quantity with its own units (distance ÷ time), not a bare D&D number: 30 walking = 5 ft/s, 60 running = 10 ft/s (60 ft in a 6 s round), and a zombie cheetah's run could be entered as 70 mph. Each part of the equation carries units (ft, m, mi… per s, min, h…), converted to one internal rate (ft/s) for the rules. It applies in and out of combat: in rounds a token covers its rate × seconds; out of combat, tokens with different walking/running speeds move across the map at visibly different paces, worked out in 1-second slices (free moves, followers, walk playback), not all at the same animation speed. Touches: creature/character Movement stats and their forms, `speedOf`, round planning and resolution (`walking / 6` everywhere), Dash, chases, standing orders, `walkRoute` and the client's `WALK_MS`. Needs a migration of stored speeds (today's numbers are feet per 6 s round). Note: Loren's example said "human running speed is 60 ft/sec"; read as 60 ft per round (10 ft/s), to confirm.

<a id="item-b"></a>
### B. Planning countdown

~~**Planning countdown.**~~ Done 2026-11-24 (`app/(play)/play/planClock.ts`, `PlanCountdown.tsx`). When round planning is waiting on one player only (not the GM), a 30 s countdown shows on that player's planning panel and on the GM's. If it runs out before they're ready, they go without a plan that round.

<a id="item-c"></a>
### C. Planning timeline stays put

~~**Planning timeline stays put.**~~ Done 2026-11-24 (sticky plan header in both planning panels). The round plan timeline stays fixed at the top of the planning panel while the action lists scroll beneath it.

<a id="item-d"></a>
### D. Search box for actions

~~**Search box for actions.**~~ Done 2026-11-24. A search box in the planning panel to find an action (basic or gear) quickly.

<a id="item-e"></a>
### E. Chase time as 1-second slices

~~**Chase time as 1-second slices.**~~ Done 2026-11-24. Pursue, Evade and Follow: the player decides how long (perhaps filling the rest of the plan by default), and the movement is laid out as separate 1-second slices that can each be removed. Removing a slice in the middle removes every planned step after it.

<a id="item-f"></a>
### F. Refit from a pack to the belt

~~**Refit from a pack to the belt.**~~ Done 2026-11-24 (Refit also puts things away now). Refit can only swap something into an equipment slot (a hand) today. In rounds, Use only reaches items in a hand or on a belt, so Refit should also move an item from a pack into a belt container (its time like other refits).

<a id="item-g"></a>
### G. GM playing as a player sees the player's interface

~~**GM playing as a player sees the player's interface.**~~ Done 2026-11-24, grown into actors: the GM clicks any token (map or turn order) to see and act as it: a creature to play, an absent player's character to play, a present player's to watch (look, don't touch). Back to GM in the top bar. Lobby Play as removed; GM planning mode gone.

<a id="item-i"></a>
### I. Wait (planning)

~~**Wait (planning).**~~ Done 2026-11-24. A Wait card in the planning panel: each click adds 1 second of waiting to the plan. It uses no action, movement, bonus action or reaction; it's a no-op so the battle can move on before what's planned next (let someone come into reach, let an ally's Assist land first). Each Wait second sits on the timeline like any other step and can be removed.

<a id="item-k"></a>
### K. BUG: dice rolls stop being visible after the first few attempts

~~**BUG: dice rolls stop being visible after the first few attempts** (Loren, 2026-11-24). The 3D dice (dice-box) show for the first few rolls in a session, then rolls no longer appear on screen. To investigate: the dice-box canvas / instance being reused or re-created per roll, or left hidden after a roll is closed.~~ Fixed 2026-11-24 (likely cause, unconfirmed): each prompt made its own 3D dice box in its own element; the plan-dice prompt kept drawing into an element it had lost between rounds. Now one shared dice layer per page.

<a id="item-l"></a>
### L. Scripts library (GM)

~~**Scripts library (GM).** A Scripts section in the campaign (alongside Items, Creatures, Effects…): a library of reusable, named game scripts. Anywhere a script can be written today (map controls, map triggers, ON … DO triggers, session scripts) can use one from the library by name instead of (or as well as) writing its own.~~ Done 2026-11-24: Campaign › Scripts; run('name') from any script.

<a id="item-n"></a>
### N. Improvise

~~**Improvise**~~ Done 2026-11-25 (the areas lean steps 1–10, then Improvise: ask, the GM settles how it plays out (narrative, script, map change, effect, place an area), cost and roll, placing the template, going ahead, playing out by the roll; deferred: see claude/areas-design.md section 5). (Loren, 2026-11-24). An action card for anything the rules don't cover (tip a barrel of oil: the floor goes slippery, half movement, and flammable, Burning if lit), settled by talking at the table, with the app recording what was agreed. Flow: (1) the player picks Improvise and types a line of intent ("tip the oil barrel toward the door"); (2) the GM is notified (toast plus an "Improvising" card in the Encounter tab), and that player's planning clock pauses; (3) the GM fills in the details, with the player's help where it's theirs to say: how long it takes and what it costs (action / bonus / free), the area (the GM asks the player to draw it on the map with the usual circle / rectangle / cone / line overlay), the roll (a skill check against a DC, an attack against someone, or a save by whoever's in the area), and what success does (and failure, if anything): effects from the catalogue on the area, which can stay on the map as a lasting area, on a target, on themselves, damage, or a script (library run('…')); (4) the step appears in the player's plan like any other, and Ready rolls its dice with the rest. Out of combat the same, happening at once. Riffs: an agreed improvisation is just a one-off gear action (time, range, area, roll, statuses), so resolution needs little new; "Save as an action" keeps it for next time (oil barrels recur); the GM can also pre-author improvisations on map objects (interactable triggers) so common ones need no negotiation. Needs new rules: areas carrying traits (slippery: movement costs double; flammable: fire in it, or a lit flame, sets it burning, leaving a fire area that applies Burning); plan dice learn skill checks (today they're attacks and Dodge). Loren (2026-11-24): areas have two kinds of thing. Effects applied to whoever is in them (Slippery; Poisoned gas: added to any token starting, entering or ending its turn there, maybe removed on leaving: like traps and auras), and traits of the place itself (Flammable, Frozen, Impassable, Sunk…). Design this carefully, as a written design reviewed before any code. Decided (2026-11-24): one solution for every area-of-effect behaviour (auras too: an area that follows a creature; lasting areas, traps' zones, triggers' zones fold into it); no "while inside" timing for now; whether players see an area depends on the area (a burning hallway is obvious, an odourless gas isn't); areas last a duration that may include an "off" condition, the GM draws them directly and they also come from traps, actions, improvisations; rounds and out of combat both go through the existing step-by-step checks. Next: the design doc (existing systems, model, worked examples: oil plus fire, poison gas, ice, deep water; migration; build order), reviewed before code. Design approved 2026-11-25: project doc claude/areas-design.md (areas and triggers; build order in its section 5, about 35 steps, A1 first).

<a id="item-p"></a>
### P. Areas: the rest of the full design

Areas: the rest of the full design~~ — **done 2026-11-27.** Finished on top of X (Hazards): switched-off hazards a faint outline on the GM's map; fire (a thrown torch, a lit arrow) lights the flammable hazard its target stands in, hit or plain miss, a natural 1 lighting one in range half the time; ranged attacks aimed at a spot; a plain-miss improvisation template placed by the GM; lingering harm over game time (moving time on, rests); hazards in scripts (`game.locations.current.hazards[...]`: `on`, `inside`, `activate()`) and "Activates / Deactivates when…" script conditions; roll prompts queue; map triggers with their own visibility and Search DC (a findable pressure plate); hazards that obscure sight (Hide's blind spots, sight in rounds, smoke a trap lets out mid-round); traits Frozen (walking speed halved), Impassable (moves go around it), Deep (swimming speed; no swimming, no moving in it), cold freezing Deep water and fire thawing ice; auras blocked by walls, with an optional look. "Save as an action" dropped (Loren). Auras stay their own code (not folded into hazards; Loren chose the two-step version). **Known gaps, for later:** Frozen and Deep speed is worked out where someone stands when the move is planned (not per square crossed); the map's move area doesn't show deep water as closed to non-swimmers (the server refuses it) and chases in a round can wade in; round rolls don't jump the roll queue; actions that stay on the map can't obscure sight; no per-aura "reaches through walls"; no water or ice look; cold and fire changing water is permanent (not for the cold's duration); a hidden Impassable hazard gives itself away when a move through it is refused.

<a id="item-q"></a>
### Q. A save belongs to the harm it guards against

✅ **Done 2026-11-26. A save belongs to the harm it guards against** (Loren, 2026-11-25 / 26; first written as "saves belong to effects, damage unavoidable", a misreading: undone). Damage carries its own save (ability, DC, half or none on a success) on traps, areas and area attacks; effects either hang off that damage save (they land if the damage did, full or half, with no save of their own; a save that stops the damage stops them) or, with no damage save, stand alone with their own save as they land (Enervate: an effect lowering speed, Fortitude DC 12). One d20 per interaction (one cause, one creature, one moment): every save it asks shares the throw, each with its own ability modifier. Players always roll their own saves and checks, in rounds and out of combat (one prompt listing what the throw decides: traps, areas, Use, Improvise); the server rolls only for the GM's creatures. Editors: "save against its damage" (none allowed) on traps, areas and improvised areas; the action interview asks it for area attacks. Sweep, Throw grenade and Light and throw keep their saves (against their damage). Left out: a single effect marked "stands alone" on a cause with a damage save (with W); listing every check in a mid-round prompt (Q3c, only if the cause's name alone confuses).

<a id="item-v"></a>
### V. Effects as an interview

✅ **Done 2026-11-26** (`lib/effectWizard.ts`, `EffectInterview.tsx`; the rules stay in the existing sentence builder, inside the interview: common rule types as their own questions could be a later item; awaiting Loren's smoke test). **Rework effect creation as an interview** (Loren, 2026-11-26; next highest priority after Q). Give the effect editor (Campaign › Effects: `EffectBuilder.tsx`, the sentence grammar in `lib/effectGrammar.ts`) the same treatment the action editor got (O, `ActionInterview.tsx`): one question at a time, branching on the answers, with a live card in plain sentences that don't repeat themselves, Enter to go on, and Save only once every answer is valid. Likely order: name and description; how long it lasts (rounds with what ends it, while equipped, always); what it does (each rule in turn, with its follow-up questions); its save when applied (after Q, effects carry the saves); what ends it early. Existing effects open in it with their answers filled in. Follow the project doc's "Editors as interviews" pattern (claude/working-agreement.md).

<a id="item-w"></a>
### W. Effects copied into each use

✅ **Done 2026-11-27** (`lib/effectCopy.ts`: `tunablesOf`, `tune`, `retune`, `effectOfCondition`; `TuneEffect.tsx` in the action and hazard interviews, Improvise and the item / creature effects; copies stored with each use, a once migration copied existing ones; removing a catalog effect leaves the copies; one successful save always shakes an effect off; awaiting Loren's smoke test. Not done: a single effect marked "stands alone" on a cause with a damage save; "update from the catalog" for a use). **Effects copied into each use, tuned there** (Loren, 2026-11-26). Decided (Loren, 2026-11-26): every new use is a literal copy of the catalog effect; only what changes its duration, magnitude or escape difficulty (saving throws) can be changed in the copy. Never its description, damage types or anything else that isn't about how strong it is. Its name can be changed (Loren: the GM names the variant and is responsible for justifying the changes; the app makes no assumptions about their net effect, no automatic "(severe)" labels). Confirmed: tunable in a copy are its rounds, the numbers in its rules (dice, amounts, how much: halved → quartered), a trigger rule's damage dice (not its type), save DCs (as it lands, to shake it off); locked are which ability a save uses, whether it has a save and what a success does, rounds / while equipped / always, what ends it, stacking, and its rules' wording. A copy lives where the pointer to the catalog effect lives today, with its cause (action, trap, area, item, creature, rank, improvisation). A rule naming another effect ("…you gain the Burning effect") keeps pointing at the catalog's effect, not a copy (Loren, 2026-11-26). Only one successful save is ever needed to shake an effect off (Loren, 2026-11-26): "successes needed" goes from the effect interview, the sentence grammar and the engine, existing effects set to 1. X (the Areas layer) is settled before W. Adding an effect to an action, trap, area, item or the like binds a copy of it, not its name: the effect's definition form opens in line with the catalog's defaults, and the GM accepts them or changes them for this use (strength, rounds, its save and DC…). So one common effect can come in variants (a mild, severe or fatal Poisoned), and changing the catalog's effect doesn't quietly nerf or buff the uses already made. To explore first: what's copied and what stays linked (name, icon; maybe "update from the catalog" on request), where copies live (in the action / trap / area row, as today's lasting areas keep `conditions` snapshots), how the card names a variant, the stored ids today's actions, traps and areas point at (a migration making them copies), and how it fits the effect interview (V).

<a id="item-x"></a>
### X. Hazards

✅ **Done 2026-11-27: Hazards** (claude/hazards-design.md; `lib/hazards.ts`, `lib/hazardWizard.ts`, the Hazards layer and its interview; traps moved to dormant hazards at start-up, 22 → 18 with 4 spent once-only traps dropped; awaiting Loren's smoke test; a gas trap set off mid-round becomes a cloud from the next round). **Revisit the Areas layer in the GM tools** (Loren, 2026-11-26: not sure why it exists; perhaps fold it into Traps, as long as its possible outcomes carry over). What an area does today that a trap doesn't: a look drawn on the map and players seeing it (or not), a sound, switching on / off, lasting a set time, timings "stays in it" (its effects only while inside) and "leaves it", lingering harm that builds and decays, flammable (catching fire), and trigger outcomes and improvisations that place one; actions leave lasting areas in the same table. What a trap does that an area doesn't: who it's for, how often (once / per creature / every time), stopping the mover, being found (Search DC) and re-armed. To decide: one GM tool (a trap with a look, a duration, lingering…) or keep both with a clear line between them; ties in with P (one areas table) and Q's saves.

<a id="item-t"></a>
### T. Hold end states until their animation has played

✅ **Done 2026-11-25** (`lib/walkHold.ts`; replays use `Replay.newAreas`; awaiting Loren's smoke test). **Hold end states until their animation has played** (Loren, 2026-11-25). Two polls race: the page refresh (every 3 s) carries a token's final position, the map's walk poll (every 1 s) carries the path to animate; when the refresh wins, watchers see the token jump to its destination. The same "end state before the animation" shows in round replays (a smoke bomb's overlay at the start of the round instead of at 5 s). Fix: a token with a walk still to play keeps its old drawn position until the walk has played; a replay draws an area only from the moment it's used. Carries over to WebSockets (docs/productization.md).

<a id="item-u"></a>
### U. Decouple pure logic from the database before the productization refactor

✅ Done 2026-11-26 (storage split into lib/db/<area>.ts, every caller importing the module it uses, lib/db.ts gone; tables in lib/db/connection.ts, migrations at start-up; rules in lib/aoe.ts, lib/containers.ts, lib/fighter.ts; docs/coupling-baseline.md before / after. Still mixed but harmless: the save / load functions that convert values, listed in docs/db-inventory.md.) **Decouple pure logic from the database before the productization refactor** (Loren, 2026-11-25; sooner than later: productization is coming). `lib/db.ts` is 3,500 lines and ~300 exports mixing SQL (≈420 prepared statements) with game rules, and 16 lib modules import it; `lib/combat.ts` and parts of `lib/resolveRound.ts` mix rules with database reads too. Goal: every rule lives in a pure, database-free module (as `lib/actionCard.ts`, `lib/templates.ts`, `lib/roundPlan.ts` already do), and `db.ts` keeps only storage (rows in, rows out). Approach, in small steps each with tests: (0) a coupling baseline (docs/productization.md, Governing Principles: surface area between modules): per module, imports in and out, export counts, cycles, from a dependency tool, re-run after each step so the numbers shrink; (1) inventory db.ts exports as storage / pure / mixed; (2) move the pure ones out, by area (areas and fire, exposure, effects and conditions parsing, traps and triggers, sight and fog, tokens), re-exporting from db.ts at first so callers don't change; (3) split mixed ones into a pure core taking plain data plus a thin loader; (4) the same for combat.ts (`fighterOf`, `gearActions`' rules) and resolveRound's database reads (pass them in); (5) drop the re-exports and point callers at the pure modules. Done when the pure modules import nothing that reaches better-sqlite3 (checked by a test), so they can become the shared engine package (docs/productization.md). Worth doing regardless of the platform move (Loren): also split what stays storage into one module per area (`lib/db/` — connection and migrations, then tokens, maps and levels, areas, traps and triggers, effects, actions, characters and items, sessions…), with `lib/db.ts` re-exporting them until callers move, so no file is thousands of lines and each area's SQL sits beside its tests.

<a id="item-r"></a>
### R. Playtest notes (R1–R19)

**Playtest notes** (Loren, 2026-11-25). Each its own small fix or check:

<a id="item-r1"></a>
### R1. The Web action should cause no damage, only immobilize

~~The Web action should cause no damage, only immobilize.~~ Closed 2026-11-25: Loren rebuilds it in the action interview (an effect with its own Might save, no damage).

<a id="item-r2"></a>
### R2. Sound for remote players

✅ (2026-11-25; walls don't muffle yet, one-off placed sounds aren't shared) Sound for remote players (Loren, 2026-11-25: all players are remote; sound must play for them). Today every sound plays only on the GM's screen (ambient, area sounds; positional sounds only as editor previews). To do, ~3 steps: (1) the server keeps what's playing (ambient sound and its volume, area sounds on, positional sounds on the level) and every browser in the session plays it, starting where the GM's is; (2) positional sounds louder the nearer that player's token (walls muffling, later); (3) an "Enable sound" click per browser (browsers block sound until the page is clicked), remembered, with a mute / volume control for each player.

<a id="item-r3"></a>
### R3. Clicking a previous round's target again deselects it

✅ Clicking a previous round's target again deselects it.

<a id="item-r4"></a>
### R4. Targets that die in a round are deselected automatically

✅ Targets that die in a round are deselected automatically.

<a id="item-r5"></a>
### R5. Check that Dodge really works

✅ Check that Dodge really works. Closed 2026-11-25: it works; R15 now says when it counts (log and stories).

<a id="item-r6"></a>
### R6. A trap set off out of a player's sight shows no set-off marker to them

✅ A trap set off out of a player's sight shows no set-off marker to them (any lasting effect it left is still seen).

<a id="item-r7"></a>
### R7. During a round replay

✅ During a round replay: a large banner, and players can't use the planning panel.

<a id="item-r8"></a>
### R8. Check that weapon range overlays really work

✅ Check that weapon range overlays really work. Closed 2026-11-25: they match resolution (refits included).

<a id="item-r9"></a>
### R9. An action that pursues to get in range moves only so far that enough time is left to do th

✅ An action that pursues to get in range moves only so far that enough time is left to do the action. Closed 2026-11-26: already so (round 12 confirmed it).

<a id="item-r10"></a>
### R10. A planned move's length can be changed by click-dragging the end of its overlay

✅ A planned move's length can be changed by click-dragging the end of its overlay.

<a id="item-r11"></a>
### R11. Attack bonuses are shown in action descriptions

~~Attack bonuses are shown in action descriptions.~~ Closed 2026-11-25 (the card shows them; Loren will reopen with a case).

<a id="item-r12"></a>
### R12. Players can change their target at any time; targets from previous rounds don't carry over

✅ Players can change their target at any time; targets from previous rounds don't carry over.

<a id="item-r13"></a>
### R13. Level transitions

✅ Level transitions (2026-11-26: the "Go to …?" prompt was only in the editor's layout, never in sessions; in a round it now waits until the replay shows them reaching the link; confirmed by Loren in and out of combat).

<a id="item-r14"></a>
### R14. A token shows its player's name on hover

✅ A token shows its player's name on hover.

<a id="item-r15"></a>
### R15. A round recap with the numbers for the GM, kept after the replay ends

✅ A round recap with the numbers for the GM, kept after the replay ends (every roll, modifier, DC, save and damage, as in the round log), so rules like Dodge can be checked. Dodge seems to work (R5) but can't be seen: the attacker's line should say "with disadvantage (Dodge)", and players' stories "you dodge: their attack has disadvantage".

<a id="item-r16"></a>
### R16. After rolling, the 3D dice stay on the game area

✅ (also the blur: the canvas was sized after the dice library measured it) After rolling, the 3D dice stay on the game area: clear them once the roll has settled.

<a id="item-r17"></a>
### R17. Fixed 2026-11-25

✅ Fixed 2026-11-25 (round 12 showed it: the held token had a planned move into the one closing in; now it stops short, touching, said once). A token with no movement planned is "held up" every second, when an enemy has to close in on it first (rounds 7–9, the same test with the tokens already adjacent, were fine) (Loren, round 6 on level 17: Sigmund planned only Dodge; the spider closed in to attack; Sigmund's story then says "Blind Boiler 2 gets in your way, holding you up" ×5). The saved story has `blocked` events for Sigmund with intent "move": the resolver thought Sigmund wanted to move every second from 2 s on. Likely: at 1 s the spider's close-in ended overlapping Sigmund (gridless "same spot" is < 0.9 apart), the move was contested and Sigmund pushed aside, after which his plan (stand at his starting spot) kept trying to walk back into the spider. Fix to try: a token whose plan has no moves wants to stay wherever it is (not its starting spot), and closing in never ends within 0.9 of anyone; reproduce first with a gridless round test. Round 6's GM log wasn't kept (only the last round's is): see R15. (2026-11-25: not reproduced: 15 gridless variations of close-in + Dodge come out clean, and the code only moves a token with no planned moves through a contested spot, which a token standing still can't be part of. Parked until it happens again with R15's recap kept: note the round.)

<a id="item-r18"></a>
### R18. The player's round log

✅ The player's round log: the newest round's card is easy to miss once the log has scrolled (Loren read round 6's card as the latest). Keep the newest card in view (scroll to it when a round ends) and label each card with its round.

<a id="item-r19"></a>
### R19. Several move orders in one round are drawn as a trail through each waypoint, not a straigh

✅ (2026-11-26) Several move orders in one round are drawn as a trail through each waypoint, not a straight line from the token to the last one.

<a id="item-0"></a>
### 0. Collapse conditions and effects into one thing: effects

~~**Collapse conditions and effects into one thing: effects.**~~ Done 2026-11-13. An effect is a name, its rules and how long it lasts: so many rounds (with its saves and what ends it), while equipped (offered to items), or always (offered to creatures). Actions and the GM put on effects lasting rounds. The conditions table is kept empty: at start-up and after importing an older export, any conditions become effects (`migrateConditions`): a custom condition with one effect of its own merges into it (keeping the effect's name and id), anything else becomes a new effect named after the condition; actions, trigger/aura rules, effects on tokens and aura passes are repointed; the old built-ins' building blocks go unless something has one or no built-in uses it. Built-ins are single effects with all their rules. Rules now say "gains the X effect". Engine unchanged (it still keeps an effect put on someone as a `Condition` snapshot). Still to do as its own slice: fold actions' own boosts and advantage/disadvantage ("statuses") into effects.

<a id="item-0a"></a>
### 0a. Traps

~~**Traps**~~ Done 2026-11-13. Traps layer (GM): drag out a rectangle, circle or tripwire; set when it springs (coming into it, starting a round in it, ending a move in it), on whom (anyone / the party / their enemies), how often (once / once per creature / every time), damage with a save (half or none), effects on a failed save, whether it stops the mover, and the Search DC to find it; re-arm, reveal/hide, remove. Springs in free movement (stops the walk; the player is told how bad, the GM logged) and in each second of a round (players roll their own saves; a stopping trap ends their movement for the round; in round stories). Springing reveals it; Search (Investigation vs its DC, within 10 ft) finds it; players see found traps (where, not what they do). Saves outside rounds are rolled by the server. Disarming later. `lib/traps.ts`, `map_traps`, `app/(play)/play/traps.ts`.

<a id="item-0b"></a>
### 0b. Triggers

~~**Triggers**~~ Done 2026-11-13. Triggers layer (GM only, never sent to players): zones drawn like traps; fire when someone comes into one, starts a round in one or ends a move in one; for anyone / the party / their enemies; once / per creature / every time. Outcomes: a door (open — also unlocks — close, lock, unlock), a light or map effect on/off, reveal a secret or discovery, set off a trap anywhere on the level (it springs on whoever is in it; a once-only trap goes off even if empty), stop them, run a script. Free movement: at once, per step (players learn only what happens to them). Rounds: noted the second they fire, "stop them" at once, other outcomes after the round. Traps with no "when" ticked are set off only by triggers. `lib/triggers.ts`, `map_triggers`, `app/(play)/play/mapTriggers.ts`.

<a id="item-1"></a>
### 1. Player fog recomputes every frame

~~**Player fog recomputes every frame.**~~ Done 2026-11-10: explored polygons keyed on sightings + walls, current sight on where the viewers stand (not every frame); `freeMove` works out views lazily, nearest first. `MapView`'s `fogged` memo depends on `drawnTokens` (a new array each render), so during replays/effects (~30 fps) it redoes one visibility polygon per sighting (43 on level 14 already; free move adds one per step). Memoize the explored polygons on sightings + structures only. `freeMove` (server) has the same growing cost per click.

<a id="item-2"></a>
### 2. Dead / duplicate code

~~**Dead / duplicate code.**~~ Done (found already done 2026-11-10). Unused: `setTokenHp`, `getSecretLevel`, `audible`. `MapView` has its own `insidePolygon` (use `lib/visibility`'s) and a `segmentDistance` duplicating `lib/movement`'s point-to-segment distance.

<a id="item-3"></a>
### 3. Health written twice

~~**Health written twice.**~~ Done (found already done 2026-11-10). `saveGame` writes `hp` via `saveCharacterState` and again via `saveCharacterHealth`; drop `hp` from `saveCharacterState`, and the `hp` argument of `addCreatureToken`.

<a id="item-4"></a>
### 4. Health form duplicated

~~**Health form duplicated.**~~ Done (`HealthFields`, `parseHealthForm`). Health dock tool and character page each have their own fields and number parsing: one `HealthFields` component and one `parseHealthForm` in `lib/health`.

<a id="item-7"></a>
### 7. Untracked Claude outputs/ folder

~~**Untracked `Claude outputs/` folder**~~ Done 2026-11-10: gitignored (kept on disk). in the repo: delete or gitignore.

<a id="item-8"></a>
### 8. Split MapView.tsx

**Split `MapView.tsx`**: steps 1–3 done 2026-11-13 (2,899 → 1,591 lines): helpers and layer renderers in `mapLayers.tsx`; pings, editor highlights/drafts and session overlays in `mapOverlays.ts`; `ControlButtons.tsx`. Still to do when next touching it: pointer handling per mode (onPointerDown/Move/Up, ~500 lines; editor tools vs session play) — needs click-testing the editor and /play afterwards.

<a id="item-9"></a>
### 9. Split lib/db.ts

**Split `lib/db.ts`** (2,118 lines, 185 exports; 40 tables and 74 migrations scattered through it) into `lib/db/*.ts` behind an index re-export, or at least gather the schema at the top.

<a id="item-10"></a>
### 10. Light visibility polygons recomputed per light per frame

~~**Light visibility polygons recomputed per light per frame**~~ Done 2026-11-10: `viewPast` caches each spot's view (grid units) per walls array; lights, the darkness mask, sounds, lasting areas and area effects use it. while flicker/effects animate: memoize per light + structures.

<a id="item-11"></a>
### 11. No tests

~~**No tests.**~~ Done 2026-11-12: `npm test` (Node's runner, no dependencies; each file gets its own temp database), run in CI before the build. 253 tests: engine rules (`tests/engine`), round resolution scenarios (`tests/round`, via `harness.ts`), effect sentences, scripts and formatter (`tests/editing`), and characters, inventory, professions, fighters, game scripts, triggers and campaign export/import against a real database (`tests/db`).
