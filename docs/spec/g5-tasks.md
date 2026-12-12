# G5 task list: the actor

The green-field plan's G5 ([greenfield-plan.md](../greenfield-plan.md)): `Actor` with capabilities gathered from its
sources, in the engine and on the new base; presence (27) and the background source (28) have their place in it.
It brings along P2-6e (the rename and the assembly), P2-D4 (an action says who grants it, not three owner columns) and
P2-D5 (the round engine reads actions and ranks through the model). The signed-off spec: G0b M27 to M33 (section 6)
and the domain types already in `@wanderlust/domain` (creatures, professions and ranks, items and equipment, actions
with their grantor, effects and their instances, health). **This list is G5's scope: anything not on it goes to
BACKLOG.md.** Drafted 2026-12-12, approved by Loren 2026-12-12.

G5 makes the rules engine's idea of "someone in play" one thing, assembled the same way every time from what the
character is made of. Nothing stores an actor: damage, an effect landing, an item equipped or a rank gained change
the source that holds them, and the next assembly shows it (M31: "changes go to the sources, never to the actor").
Characters, the catalogue and maps arrive in Tier 2 (F2, F3, F4); G5 gives them the one function they'll all call.

## What Loren can try at the end

1. **`pnpm engine:demo`** tells the actor's story in the terminal, on sources made in the demo (no database yet):
   - a Human Beat Cop is assembled: their kind's speeds and senses, their rank's modifiers and actions, their
     equipment's attack and defense, and Improvise, which every actor has;
   - they rise to Detective, then Private Eye: the Private Eye still has what Beat Cop and Detective gave
     (ranks are cumulative, scenario 19);
   - they equip a revolver, then take it off: the attack changes, and changes back;
   - a curse (a lasting effect) lands on the character: the next assembly shows it; the actor itself never changed;
   - a background (a placeholder "Dock worker": one skill modifier) is added as one more source, and nothing else
     changed to allow it (M30: "adding a source is adding one source");
   - the same character assembled for two different runs gives the same actor (nothing to carry over or lose);
   - each line of the sheet says where it came from ("+2 to Investigation, from Detective").
2. **A round still plays the same.** The engine's round tests (movement, attacks, saves, effects, hazards, triggers)
   pass unchanged on the new `Actor`, with `Fighter`, `Combatant`, `Mover` and `GearAction` gone.
3. `pnpm test`, `pnpm typecheck` and `pnpm build` pass.

No screen: the first screen that shows an actor is the character sheet (F3), which needs characters to exist. Not
deployed (G7). Production keeps running the frozen app.

## Decisions I've taken (say if you want any changed)

1. **One pure function, `assemble(sources, rules)`**, in `@wanderlust/engine`, gives an `Actor`: its state (health,
   strain, the statuses on it), its capabilities (actions, speeds, senses, attack, defense, damage, saves,
   resistances, extra damage, restrictions, auras, triggers) and, for each, the sources it came from. It never reads
   a database: the caller hands it the sources. The old app's `fightersOn` (one long line that did this inline) is the
   behaviour to match.
2. **The sources**, each its own type with one job: **kind** (the creature: attributes, speeds, senses, natural
   attacks), **profession ranks** (every rank held, in order, all counting), **equipment** (items worn and their
   actions and standing effects), **background** (the slot, with one placeholder modifier until Loren designs
   backgrounds, 28), and **effects on it** (their modifiers apply over everything else). Adding a source later is one
   new type and one line in `assemble`.
3. **Actions say who grants them** (P2-D4): an action's `grantedBy` (kind, rank, item or effect) replaces the three
   owner columns; the actor's action list is every source's actions, and Improvise always.
4. **Presence has its place, not its rules** (27): the actor carries at most one token reference; placeholders,
   staging and moving the party are F4/F6.
5. **Relationships are not in G5** (26): the engine keeps today's three sides for a round until F6 replaces them
   with factions and stances.
6. **Rolling stays outside**: `assemble` takes the dice it needs (like G4's `decide`), so the same sources always
   give the same actor in tests and replays.
7. **Renames, all at once in the new engine** (P2-6e): `Fighter`, `FullActor`, `Combatant` → `Actor`; `Mover` →
   `ActorPlan`; `GearAction` → `UsableAction`; `fighterOf` → `assemble`. The frozen app keeps its own copy and isn't
   touched.

## Tasks

1. **The sources and `Actor`'s types** in the engine (and the domain's `grantedBy` checked against them), with their
   tests. *Review point: the shape, before the function.*
2. **`assemble`**: kind, ranks (cumulative), equipment, effects, background, Improvise; each value with its sources.
   Tests for every source alone, together, and for "the same sources, the same actor".
3. **The round engine on `Actor`** (P2-D5): `resolveRound`, attacks, saves, effects, hazards and triggers take
   actors from `assemble`; the old names removed; every existing engine test passes unchanged.
4. **`pnpm engine:demo`**: the story above.
5. **Close-out**: full checks; `git diff main -- legacy` empty; BACKLOG updated (P2-6e, P2-D4, P2-D5 done; 27's and
   28's remaining parts pointed at F4/F6 and the backgrounds design); a report to Loren; merge on his word.

## Not in G5 (where it goes)

- Characters stored, the sheet on screen, levelling in the Tavern: F3.
- The catalogue's editors for creatures, professions, items and effects: F2.
- Tokens, placeholders and staging (27): F4 and F6.
- Factions, stances and relationships (26): F6.
- What a background is and its editor (28): a design question for Loren, then its own item.
