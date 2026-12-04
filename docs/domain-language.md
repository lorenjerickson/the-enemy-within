# The game's language

The words the domain model (`packages/domain`), the engine, the API and the screens all use, each with one meaning (Loren, 2026-11-28). Who owns what is in [domain-ownership.md](domain-ownership.md). Where today's code uses other words, the last column says so; Phase 2 renames them as the services take over.

## People and what they play

| Word | Meaning | Owned by | Responsible for | Not responsible for | Today's code |
|---|---|---|---|---|---|
| **Player** | A person at the table (a user) | the platform | logging in; the characters they own | rules, maps | `users` (role player) |
| **GM** | The person running a campaign | the platform | building worlds, running campaigns | | `users` (role gm) |
| **Character** | A person in the story, owned by a player, belonging to one world: name, portrait, attributes, professions, equipment, health, strain | its player, in a world | who they are and what they have | maps, turns | `characters` |
| **Campaign membership** | A character taking part in a campaign: one campaign at a time per character, one character per player per campaign. Bound to it until the campaign ends or the character dies; never taken out part-way (a player who withdraws leaves the character in it, missing sessions) (Loren, 2026-12-04) | the campaign | who's in it | | (new) |
| **The Tavern** | Where a character is between campaigns: in no campaign, waiting for an invitation. Inferred, never set: a character whose campaign has ended (or who never had one) is in the Tavern | | | | (new) |
| **Bestiary** | A world's catalogue of creatures (Loren, 2026-12-02): what the GM builds once for every campaign in the world | the world | its creatures | anything placed | `/campaign/bestiary` |
| **Creature** | An entry in the bestiary ("Rat", "Cultist"): its attributes, gear and innate abilities. On screen "creature" also means one on a map (the rat in the cellar), as "item" means both a catalogue item and the lantern someone carries: the screen says which (Loren, 2026-12-02). In code the one on a map is its token; the domain's world-building placement (Phase 5: where the GM put it, its side, its state per campaign) is a `PlacedCreature`. Never "creature instance" or "creature kind" | the world | what any creature of its sort is like | where one stands, its health now | `creatures` (renamed back from `creature_kinds`, B2) |

## On the map

| Word | Meaning | Responsible for | Not responsible for | Today's code |
|---|---|---|---|---|
| **Token** | A character's or a creature's placement on a map: its position, how it's drawn, and (for a creature) its own health and effects; a creature can have many, each pointing at its bestiary entry; a character exactly one | where it is, how it looks | rules, capabilities | `map_tokens` |
| **Position** (`MapPosition`) | Where a token is: location, level, cell, as one value | | | `level_id`, `col`, `row` |
| **Placeholder** | A stand-in on a level being staged for play, where an individual will appear: not a token, not an actor (backlog) | | | (new) |

## Effects

One word for both (Loren, 2026-11-30): an effect may help or harm, and "affliction" or "condition" would say otherwise.

| Word | Meaning | Responsible for | Not responsible for | Today's code |
|---|---|---|---|---|
| **Effect** | A set of beneficial or harmful things that can be applied to a creature (Poisoned, Blessed, Hobbled): its rules (modifiers), how long it lasts, its saves and what ends it. The world's catalogue holds them; an action, item, creature kind or hazard that applies one keeps its own copy | what it does, how long, how it ends | who has it now | `effects` table, `Effect` (`packages/engine/src/effects.ts`), `actions.effects` |
| **Effect instance** (`EffectInstance`) | A specific manifestation of an effect on a creature: the effect as it was when it landed (later catalogue edits don't reach it), the rounds left, who put it there, and whether it lasts only while they stay in an aura or a hazard. Players hear it as the effect itself ("Poisoned, 2 rounds left") | this creature, now | the catalogue | `EffectInstance`, `effect_instances`, its snapshot an `Effect` |
| **VFX**, **SFX** | Visual and audio effects: the map's animated looks (fire, fog, a green haze) and sounds. Never "effects" alone, which always means Effect (Loren, 2026-12-01) | | | `lib/vfxDraw.ts`, `VfxKind`, `map_vfx`, the map's VFX layer (`vfx`) |
| **Condition** | Only what must be true for something to happen: an objective's success or failure condition, a script trigger's `ON` condition, a hazard's activate-when | | effects (never) | `successCheck`, `failureCheck`, a trigger's `condition` |

## Acting

| Word | Meaning | Responsible for | Not responsible for | Today's code |
|---|---|---|---|---|
| **Actor** | An individual whose token is where play is happening, seen through its capabilities. **Not stored**: the engine puts one together when it needs it (a round, an action) from the individual, its token's position and its capabilities, and throws it away after | what it can do here and now | storage, the screens | `Fighter`, `Combatant`, `Mover` (three overlapping versions) |
| **Capabilities** | Everything an individual can do, combined from its sources: actions, speeds, senses, attack and defense, resistances, saves | combining its sources (one pure function) | whose they are | spread across `gearActions`, `professionStatuses`, `standingEffects`, `speedOf`, `sensesOf`… |
| **Capability source** | One thing that grants capabilities, describing only what it grants: a profession, equipment (items' actions and standing effects), a creature (its bestiary entry), later a background; the effects on them now modify the rest | describing what it grants | the others | |
| **Character sheet** | **Not a thing**: a view of a character and its capabilities | | | the character page |

## Separation

- Character, creature and token are data: they hold state and no behaviour.
- Actor and capabilities are worked out, never stored: from data, by the engine's pure functions.
- Capabilities are combined from independent sources: adding a source (backgrounds, after productization) means adding one source, nothing else.

## Where the app still differs

To align in Phase 2, area by area, as the services take over (docs/productization.md). Not optional: tick each off when it's done; Phase 2 isn't finished until this list is empty.

- [x] **Activate, not set off** (done in M-D and M-E, 2026-12-03): hazards and map triggers. The domain says activate / deactivate, activated by, activated on, fires when, fired for; the app's code, the hazard interview ("Waits to be set off", "Set off by"), the trigger editor's outcomes (on / off / set off), the Hazards list, logs and players' messages ("You set off…") still say set off, sprung, switched on / off, springs.
- [x] **Bestiary and creature (Loren, 2026-12-02; replaces "creature kind"):** the catalogue is the Bestiary (`/campaign/bestiary`); each entry is a Creature (`Creature`, `creatures`, `creature_id`, `services.creatures`, grantor kind `creature`); one on a map is its token. B1 code names, B2 storage (`ac50844`, `8d2d688`), B3 screens (the Bestiary page, its redirect from `/campaign/creatures`). Done 2026-12-02.
- [ ] **Token, not "the character on the map":** one token per individual; `MapPosition` (location, level, cell) where the app passes level, col, row.
- [ ] **Actor and capabilities:** the engine's `Fighter`, `Combatant` and `Mover` become one actor; `gearActions`, `professionStatuses`, `standingEffects` become capability sources.
- [ ] **Characters are their players':** campaign membership and the Tavern (new screens). Nothing to build while there's one campaign that hasn't ended: every character is in it (Loren, 2026-12-04). Comes with P5b, when campaigns can end and others start.
- [x] **Effects, not conditions or afflictions:** one word, Effect (see Effects above). `Condition` and `Affliction` become `EffectInstance` (its snapshot an `Effect`); "condition", "affliction" mean effects nowhere: `Action.conditions` and the `actions.conditions` column → `effects`; `characters.conditions` → `effects`; `token_afflictions` → `effect_instances`; stored effect copies in the domain's shape (lib/db/effectShape.ts shrinks); `lib/conditions`, `asCondition`, `getCondition`… renamed; screens say effect. Conditions stay only for what must be true (objectives, script triggers, hazards' activate-when). D5b (with D6b), 2026-11-30. Done 2026-12-01 (E3–E4f): in code, storage and stored data; `characters.conditions` turned out to be script tags, so they became `tags` (Loren). Left for Wording: the `campaign/conditions` route and the few words on screen (recorded in docs/productization.md).
- [ ] **camelCase and booleans:** the app's snake_case fields and 0 / 1 flags (`save_half`, `ends_on_damage`…) become the domain's names and booleans in code (and in the database: its tables and columns use the same words, in snake_case). Effects done 2026-12-01: the lifecycle (E1) and every modifier field (E2a–E2c), in code and in stored JSON; the `effects` table's columns stay snake_case behind its storage mapping. Actions, items, hazards and traps still to go.
- [ ] **Actor names in the app:** `Combatant` and `Mover` (lib/combat.ts, play/workOutRound.ts, tests/round/harness.ts) become `Actor` and `ActorPlan`; the engine's deprecated aliases (and `Fighter`) go.
- [ ] **Capabilities from their sources:** `fightersOn` (lib/combat.ts) gathers capability sources from the database and builds actors; the gathering moves to a service and the combining to a pure engine `capabilitiesOf(sources)`.
- [x] **Story rules as a service:** `revealDiscovery` and `objectiveSettled` sat in lib/game.ts beside the script runner (to break a cycle). Now the story service (`services.story.reveal`, `settle`) decides what follows and hands back the scripts the GM attached; the caller runs them (`runAttached`, `runSteps`, `revealAndRun` in lib/game.ts). Done 2026-11-30 (C3b–C6b).
- [ ] **Usable action:** the app's `GearAction` is the domain's `UsableAction`.
- [ ] **Roll purpose:** a roll request's `action` (what its result is for) is the domain's `purpose`.
- [x] **Hazard save:** "area save" in code and messages is a hazard save. Done 2026-12-03 (P2-HS): one roll purpose, `hazardSave { hazardId, when }` (activated / enter / inside / leave).
- [x] **Held at last check:** script triggers' `last` is `heldAtLastCheck` (found done in M-D, 2026-12-02).
- [x] **Login, not session:** the cookie kind of session is a login in code (done, B3–B4); the database follows: table `sessions` → `logins`, and the cookie `session` → `login` (signs everyone out once). Done 2026-11-30 (R2).
- [x] **Profession and rank:** the app's `ProfessionGroup` is a profession (Law Enforcement) and its `Profession` is a rank in one (Detective); an action is granted by a rank (`grantedBy: { kind: "rank" }`), not a profession (Loren, 2026-11-30). Code, screens and database follow: `profession_groups` → `professions`, `professions` → `ranks`, `profession_advancements` / `_modifiers` / `_items` → `rank_…`, `group_id` → `profession_id`, `profession_id` → `rank_id` (R5: database and lib/db names done 2026-11-30; screens with D8). Audit 2026-12-02: database and screens done (B3: "Profession and rank"); Leftovers done in S1 (2026-12-02): `submitProfession` / `removeProfession`, locals and parameters (`group`, `groupId`; the rank page's `profession` holding a rank), the domain's comment.
- [x] **Creature kinds in the database (reversed by B2, 2026-12-02: `creatures`, `creature_id`):** table `creatures` → `creature_kinds`; `creature_id` (tokens, actions) → `creature_kind_id`, on characters → `started_from` (R4). Done 2026-11-30, with the lib/db names (listCreatureKinds…) and the characters' `started_from_name`; the screens' wording and URLs (/campaign/creatures) come with D8. Superseded 2026-12-02 by "Bestiary and creature": renamed back to `creatures` / `creature_id` (B2).
- [x] **User roles:** `users.role` (one role) → a `user_roles` table (the set of roles the domain has), which also lets SQLite store a second GM (R3). Done 2026-11-30.
- [x] **Story in the database:** `triggers` → `script_triggers`, `last` → `held_at_last_check`; a discovery's `location_id` / `character_id` / `item_id` → `found_with_location_id` / `found_with_character_id` / `found_with_item_id` (R6). Done 2026-11-30, with the lib/db names (addScriptTrigger, recordScriptTriggerCheck…).
