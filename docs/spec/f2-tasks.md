# F2 task list: the catalogue

Tier 2's second area ([greenfield-plan.md](../greenfield-plan.md) F2): G0a B1–B7 (items, creatures, effects, copies of
effects, actions, professions and ranks, the scripts library). B8 (media) came with G6. Drafted 2026-12-12 after
Loren's "on to F2"; **approved by Loren 2026-12-12 ("F2 is approved").**

## F2 is six slices, not one

F2 is too big for one slice (F1 was one model; F2 is six). Each slice below is something Loren can try end to end,
merged and deployed on its own, in this order because each later one uses the earlier ones:

| Slice | What Loren can do at the end | Uses |
|---|---|---|
| **F2a. Effects** (B3) | Write an effect's rules as handbook sentences, see what the game will do with them, set how long it lasts and what ends it; the common conditions as a starter library of ordinary effects | — |
| **F2b. Actions** (B5) | Build an action as an interview (kind, cost, range, targets, attack and damage, area, save, effects on user and target), read it as a card | F2a |
| **F2c. Items, complete** (B1, B4) | The rest of an item: durability, armour and weapon dice, range, hands, slots, stacking, containers; the effects it grants while equipped (as copies tunable in place) and its actions | F2a, F2b |
| **F2d. Creatures** (B2, B4) | The bestiary: type, height, attributes, health dice, speeds, equipment, portrait and tokens, effects it always has, its actions | F2a–F2c |
| **F2e. Professions and ranks** (B6) | A profession as a chain of ranks (add, move, delete keeping the chain); a rank's modifiers, starting items and actions | F2b, F2c |
| **F2f. The scripts library** (B7) | Named scripts, unique ignoring case, callable from any script with `run('name')` | — |

Every slice works in a world and in a campaign (its layer over the world, as items do since G3), is carried by
versions and updates (F1), and is shown only to the world's GM. Using the catalogue in play (a creature on a map, an
item in an inventory) belongs to F3 and F4, not here.

## Where the new app is today

Items exist since G3: name, type, description, image, weight, value, rarity and quality, in a world or a campaign,
with drafts, conflicts and versions. The store, the versions and the update preview are already kind-agnostic; the
API, the client and the screens are typed per kind (G3's choice), so each slice adds its kind there. The engine already
runs effects (modifiers, triggers, auras, restrictions, senses, extras, lifecycle; the common conditions are built into its code today); what's missing is
authoring them. The handbook-sentence grammar exists only in the frozen app (`legacy/apps/web/lib/effectGrammar.ts`,
596 lines, 17 tests).

## F2a. Effects: tasks

### What Loren can try at the end

1. A world (and a campaign) has an **Effects** tab: the effects as cards, each with its name and its rules read as
   sentences. Every world starts with a **starter library** of ordinary effects, the common
   conditions (Prone, Restrained, Grappled, Stunned, Paralyzed, Unconscious, Frightened, Blinded, Deafened, Invisible,
   Poisoned, Hypnotized, Catatonic, Incapacitated), written in the same sentences as any other effect: change, copy or
   delete them like your own. There is no "built-in" kind of effect.
2. **New effect** and editing one: a name, a description, and its **rules** written sentence by sentence, each built
   blank by blank as the frozen app does ("When the source hits you, add 1d6 necrotic damage."; "You can't take
   reactions."). Under them, **what the game will do**, read back; a rule the game can't run is refused with why.
3. Its **lifecycle**: instant, for so many rounds or clock time, permanent; a save to resist it and a save to shake it
   off; what else ends it; what happens if it's put on again (refresh, ignore, stack up to a limit); concentration.
4. Saving works like items: drafts, the other-device conflict dialog, a campaign's change to a world effect shown as
   changed here; a published version carries effects, and an update's preview lists them.
5. `pnpm test`, `pnpm typecheck`, `pnpm build` pass; `pnpm api:demo` gains an effects chapter; journeys in a browser,
   locally and on staging.

### Decisions I've taken (say if you want any changed)

1. **The grammar moves into the engine package**, beside the effects it compiles to, so the API refuses an
   unrunnable rule on save and the screen checks as you type, with one source of truth. Its 17 tests come with it.
2. **The sentence builder keeps the frozen app's shape** (blank by blank, each choice deciding the next blanks). No
   free-text rule parsing.
3. **No built-in effects (Loren, 2026-12-12).** The conditions the engine carries today become a starter library,
   copied into each new world as ordinary effects (and once into existing worlds that have none), so the GM never meets
   a boundary between the game's effects and their own. Nothing in the game depends on a particular condition by name
   (checked), so the engine drops the idea. If a condition's rules can't be written as sentences yet, the grammar
   gains the sentence it needs rather than the condition staying special.
4. **Copies of effects (B4)** come with their first users, items (F2c) and creatures (F2d), not here.
5. **An effect still used elsewhere can be deleted** as items can today; what its users do about it comes with them
   (F2c onward), like F1's "removed upstream" conflicts.

### Tasks (one commit each, on `m/f2a`)

1. **Contracts:** `effect` joins the authored kinds; `EffectFields` (name, description, rules as sentences, lifecycle)
   from the domain's `Effect`; the calls `/effects` like `/items`; no built-ins.
2. **The grammar in the engine:** port `effectGrammar.ts` (sentences ⇄ modifiers, read-back, refusals) and its tests;
   the domain's `Effect` gains the sentences it was written as.
3. **The starter library:** the conditions as sentences, seeded into each new world and once into existing worlds without effects; the engine's `builtin` flag and fixed rules removed.
4. **The store:** effects in both stores through the existing kind-agnostic layer; a contract test that an effect
   survives draft, campaign change, publish and update, on memory and PostgreSQL.
5. **The API:** effects routes (list, get, create, change with If-Match, delete, revert in a campaign), refusing a
   rule the engine can't run.
6. **The typed client:** `world.effects…` and `campaign.effects…`, like items.
7. **Screens:** the Effects tab (card grid), the effect editor (sentence builder, read-back,
   lifecycle), the conflict dialog reused from items; wording shown to Loren before it lands.
8. **End to end and the demo:** API journeys on memory and PostgreSQL; the demo writes an effect, changes it in a
   campaign and publishes.
9. **Journeys in a browser,** locally and on staging (after Loren's push).
10. **Close-out:** tests, typecheck, build; BACKLOG; report; wait for "merge".

## Later slices

F2b–F2f each get their own task list like F2a's, drafted when the slice before is merged, so each starts from what
the previous one actually built.
