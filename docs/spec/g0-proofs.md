# G0 proofs: the services' contracts and the engine's needs

Part of G0 ([greenfield-plan.md](../greenfield-plan.md)). The plan's eight checks that prove the model before any code
(G1). This document carries checks 6 and 7, which the other parts don't, and records where checks 1 to 5 were done, so
check 8 (Loren's sign-off) has everything in one place.

**Reading it:** findings are numbered S1… (services) and N1… (engine), each with where it was found (`file:line`,
under `packages/services/src` or `packages/engine/src` as of 2026-12-10), what it is, and what the revised contract
or engine does, citing the approved spec (M… in G0b, EV… in G0c, D… in G0d, API-… in G0e).

## 1. The eight checks

| Check | Where it was done | Status |
|---|---|---|
| 1. Every feature that exists | G0a (558 test titles, 200 server actions, rules, design docs) and G0b section 14 | Done |
| 2. Every item waiting in Tiers 2–4 | G0a's waiting items, placed in G0b | Done |
| 3. Worked scenarios | G0c section 15 (all 78, as commands and events; 10, 11 and 54 retired) | Done |
| 4. Today's data mapped | G0d section 13 (all 90 tables) and G0e API-6a (accounts) | Done |
| 5. The schema derived and traced back | G0d sections 11 and 12 | Done |
| 6. The services' contracts freed of SQLite | Section 2 below | Done here, for review |
| 7. The engine's needs | Section 3 below | Done here, for review |
| 8. Loren's review and sign-off | After this document | Waiting |

## 2. Check 6: the services' contracts, freed of SQLite

`@tew/services` (to become `@wanderlust/services`, G1) has 20 repository interfaces and their contract tests
(2,563 lines). Every compromise found, and what replaces it:

| # | Found | The compromise | The revised contract |
|---|---|---|---|
| S1 | every repository (no `Promise` anywhere) | Every call is synchronous, because better-sqlite3 answers at once. | Every repository method is `async`. The contract tests await them. |
| S2 | `scope.ts:17–22`, every SQLite repository | `SINGLE` and `assertSingle`: one world and one campaign assumed. | Gone. Every call carries a proved scope (EV47) and the database enforces the world (D4, D23). The contract tests run two worlds side by side and check that neither sees the other. |
| S3 | `tokens.ts`, `hazards.ts`, `story.ts` (`setFound`, `setObjectiveStatus`), `mapThings.ts` (`setLightOn`, `setVfxState`) | Run state is still written under a **CampaignScope**, from before runs existed. | Run state is a run's (M52): addressed by RunScope. |
| S4 | `calendar.ts` (`setGameTime`, `saveTimers`), `tokens.ts` (`moveToken`…), `characters.ts` (`saveHealth`, stacks), `hazards.ts`, `story.ts` (`setFound`), `scriptState.ts`, `mapThings.ts` (`set…On`, `addPing`, `addMapFx`), `gameSessions.ts` | **Repositories write run state directly.** In the new app, play changes state only through commands and events (EV6, EV7), and run state is a projection (EV19). | Run state splits in two: **command handlers**, which decide and append events (G0c section 13 lists them), and **read repositories** over the projections (no setters). The projections' writers are internal to the event store's transaction (EV20) and have their own contract tests: given these events, this state. |
| S5 | `catalog.ts`, `maps.ts`, `mapThings.ts` (world parts), `story.ts`, `characters.ts` (`saveCharacter`) | `save…(id \| null, fields)` upserts whole rows, with no base to compare, so two editors overwrite each other. | Authoring repositories write **revisions** (D9) with the base revision named (API-9). A stale base is a conflict. "Delete" writes a tombstone (D11). Reads fold the layer stack (D12) and return links with the fields (D14a). |
| S6 | `story.ts` (`deleteDiscovery` removes links and rewards), `catalog.ts` (`deleteProfession`), `users.ts` (`deleteUser`) | Deletes cascade, and ids can be reused afterwards (b:52). | Artifacts are never deleted, only tombstoned (D9, D11), and identities are UUIDv7, never reused (D2). |
| S7 | numeric branded ids everywhere; raw `number` ids for stacks, notes and controls (`characters.ts`, `mapThings.ts`) | Integer ids in insertion order, and some not even branded. | Every identity is a branded UUIDv7 (D2). Order is an explicit field where it matters ("in the order placed"), never the id. |
| S8 | `tokens.ts` (`addToken`, `moveToken`: `col`, `row`) | Grid cells. | Positions in feet in the level's coordinates (M36, D22 `token.x_ft, y_ft`). |
| S9 | `tokens.ts` (`setAllegiance`) | Three fixed sides. | Relationships and factions as links (M32, b:26, D17). |
| S10 | `users.ts` (passwords, `byCredentials`, `startLogin`/`userByLogin`/`endLogin`, `admin()`) | Passwords, cookie logins and one first admin. | Auth0 and invitations (M1, M2, API-6, API-6a). The repository holds accounts, roles and invitations. Sign-in isn't the repository's job. |
| S11 | `calendar.ts:23` (`exact`, minutes as floats) | Game time is fractional minutes, rounded to 1e-6. | Game time is whole seconds (`bigint`, D3), so a 6-second round and a 1-second slice are exact. |
| S12 | `characters.ts:54,114–117` | **A read with a side effect:** reading health the first time rolls the maximum and saves it (b:46). | Reading never rolls. Rolling the maximum is an event, `HealthMaximumRolled` (M33, 13.3 of G0c), made when the character is made or first placed. |
| S13 | `calendar.ts` (`saveTimers` replaces all), `scriptState.ts` (`saveVars` replaces all), `hazards.ts` (`saveExposures` replaces all) | Read everything, change it, write everything back: correct only because nothing runs in between. | Each change is its own event (`TimerStarted`, `VariableSet`, `LingeringHarmBuilt`…), and one writer per run (EV8) makes the order certain. |
| S14 | `mapThings.ts` (`addPing`, `pings(afterId, since)`, `forgetPings`, `addMapFx`, `mapFx`, `forgetMapFx`), `gameSessions.ts` (`markPresent`, `presentSince`) | Short-lived things stored in tables so that pages can poll them. | Updates and presence messages over the socket (EV23, API-17, API-18). Nothing is stored except what the run records as an event (`Pinged`, `MapEffectStarted`, `PlayerJoined`). |
| S15 | `gameSessions.ts` (`start(… startState: string)`, `addEvent(text)`) | The session's state at its start is a JSON string, and its log is free text. | A snapshot at each session's end (EV24). The log is the run's events, read for the session's span (EV11 `session_id`). |
| S16 | `mapThings.ts` (world parts and campaign state in one repository: `addLight(WorldScope)` beside `setLightOn(CampaignScope)`) | Authoring and play mixed in one interface. | Authoring repositories (world and campaign layers) and run read repositories are separate. Run values are the run layer's fields (D22), read through the fold. |
| S17 | `hazards.ts` (`runOut(now)`, `hazards(levelId, now)`) | Expiry is worked out on read against a clock passed in. | Expiry is decided when game time advances (EV41) and recorded (`HazardSpent`, `EffectEnded`). Reads take no clock. |
| S18 | `gameSessions.ts:41` (`Clock`), `mapThings.ts:105` (`now = Date.now`) | Wall time injected into services. | Kept as an injected clock for the event envelope's `recorded_at` (EV11) only. Rules never read wall time. |

**What the revised `@wanderlust/services` looks like** (built in G1 to G4 from this list):
- **authoring services** per kind group (catalogue, maps, story, scripts), async, over revisions, links and versions
  (D9 to D16);
- **command handlers** per area of G0c section 13, each deciding with the engine and appending events (EV7);
- **read repositories** over projections, per screen-shaped view (API-15);
- **the event store** behind its own interface (G0c question 1);
- **accounts and invitations** (M1, M2);
- contract tests for each, with an in-memory implementation for the services' own tests, and PostgreSQL's passing
  the same contracts (plan G1).

## 3. Check 7: the engine's needs

`@tew/engine` (to become `@wanderlust/engine`) is pure and tested, and it stays. What it reads and writes, checked
against the model and the events:

| # | Found | The mismatch | What changes |
|---|---|---|---|
| N1 | `dice.ts:47–49` (`let rng = Math.random`, `withSeed` swaps it), `attributes.ts:14`, `rolls.ts:125` (`Math.random`) | **Randomness from a module-level source,** shared by everything in the process: unsafe with many runs in one server (EV49), and `Math.random` isn't recorded. | The engine takes its dice as an argument: a **dice source** per decision, either the faces thrown in a browser (`usingDice` already does this: EV16) or a seeded server source for the GM's creatures and a round's seed. No module state. Every die drawn is returned with the outcome so it can be recorded (EV15). |
| N2 | `actor.ts:63,66` (`start: {col, row}`, `attackRange` in squares), `movement.ts:20–48, 87` (`reachableSquares`, `routeTo`, `squareRoute`) | Grid squares in plans, reach and routes. | Feet in the level's coordinates (M36). `shortestPath`, `reachPolygons` and `visibilityPolygon` already work on points. The square-based helpers go when the round planner moves to feet (F7). |
| N3 | `actor.ts:31` (`allegiance`) | Sides on the actor. | Relationships: the actor's capabilities include how it regards each other actor, assembled from factions, stances and overrides (M32, b:26). "Friendly" and "enemy" targeting reads that. |
| N4 | `actor.ts:59` (`tokenId: number`), `resolveRound.ts` (`Map<number, …>`, `Record<number, Pos>`) | Numeric token ids, and the token as the actor's identity. | The **character's** identity (UUID), since a token is only where an actor is (M41) and commands address the actor (M31). |
| N5 | `actor.ts:27–32` (`ActorState.hp` mutated through `hurt`), `resolveRound.ts:1527` (`hp: Map`, `hurt()`) | Resolution changes a working copy of health and returns frames, so what happened has to be read back from the copy. | Resolution returns **outcomes as data**: per step, who did what to whom, the dice, damage by type and from which pool, effects landed and ended, items worn or broken, positions (EV15). The command handler turns them into events (`RoundStepResolved` and the events it carries, 13.7 of G0c). The working copy can stay inside the engine. It's just not the output. |
| N6 | `roundStory.ts:9–34` (`StoryEvent`) | Close to what G0c needs, but outcomes are partial (`hurt` as a share, `dmg` only sometimes, no dice, no damage types on every hit, effect names as text) and there are **no witnesses**. | `StoryEvent` becomes the step outcome of N5, complete. **Witnesses** (EV13) are worked out with sight (`visibility.ts`), light and hiding, which the engine already has, at the second each step happens. |
| N7 | `resolveRound.ts:103–121` (`Replay`, `ReplayFrame`: positions per second, text lines, `fx`) | Playback as a pre-built film with text lines. | Playback reads the events (EV33). The engine's per-second positions become each step's timing and route (EV14). Text lines become each viewer's story, told from the outcomes (`RoundStoryWritten`, F12). |
| N8 | `resolveRound.ts:45, 220–231` (`SaveRequest`, `saveRoll`, `rolledSave`) | Saves asked mid-round through callbacks. | The same idea, as a pause: resolution returns "waiting for these rolls" with how far it got. The handler records `RollRequested` and `RoundResolutionPaused`, and resumes from the same seed and the answers (EV40, F10). |
| N9 | `hazards.ts:58, 78` (`isActive(h, now)`, `spring(h, on, now)`), `seenBy(h, tokenId)` | Hazard state read and changed against `now`, with who has seen it kept on the hazard. | Hazard state is run state from events (`HazardSprang`, `HazardSpent`: 13.5 of G0c). Who has seen a hidden hazard is knowledge and witnesses (EV13, M17). Terrain is its own map part, with traits (M38, `TerrainChanged`). |
| N10 | `actor.ts:35–50` (capabilities as functions that roll inside: `attack()`, `save()`, `damage()`) | Rolling inside capability functions hides the dice. | Capabilities stay functions, but take the dice source (N1) and return the faces with the total, so every roll is recorded. |
| N11 | `attributes.ts:14` (4d6 drop lowest with `Math.random`) | Character creation rolls outside any record. | Rolled in the player's browser with the 3D dice, or by the server's source, and recorded in `CharacterCreated` (EV16, 13.10). |

What the engine already gets right and keeps: it's pure apart from N1; `usingDice` takes thrown faces (EV16);
`withSeed` makes a round repeatable (F5, M51); sight, movement round walls, effects, auras, triggers and hazards all
run without storage; the actor is assembled, never stored (M31).

## 4. What this asks of G1 onward

None of this changes the approved model; it's the work the model implies for code that exists. Every row above
becomes a task in the milestone that touches it: S1, S2, S5 to S7 and S10 in G1 and G2; S3, S4, S12 to S17 in G4;
N1, N4, N5, N6, N8 and N10 in G4 and G5; N2 and N3 with F7 and b:26; N7 with b:57; N9 and N11 with their Tier 2
slices.
