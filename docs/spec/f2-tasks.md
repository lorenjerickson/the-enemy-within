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

## F2b. Actions: tasks

Drafted 2026-12-12, after F2a merged. Approved by Loren 2026-12-12 ("F2b is approved").

### What Loren can try at the end

1. A world (and a campaign) has an **Actions** tab: the actions as cards, each read the way a player will see it
   ("Action, 2 seconds. One enemy within 30 feet: attack +4, 1d8 fire damage; on a hit, Burning.").
2. **New action** and editing one is the frozen app's **interview**, one question at a time, where each answer decides
   what's asked next: name; type (action, bonus, reaction, free) and seconds; who it applies to (yourself, one
   creature, several, an area) and who can be picked; range; area shape, placement, size and whether it stays on the
   map; what it does (attack, defend, heal, aid, apply effects); damage and its type, bonus to hit or a save against
   it; defense, healing, aid; how long it lasts; which effects. The answers so far are listed beside it, and clicking
   one goes back to that question. The card is read back live as you answer.
3. Saving works like items and effects: drafts, the other-device conflict dialog, a campaign's change shown as changed
   here, revert; versions carry actions and an update's preview lists them.
4. `pnpm test`, `pnpm typecheck`, `pnpm build` pass; the demo gains an actions chapter; journeys in a browser, locally
   and on staging.

### Decisions I've taken (say if you want any changed)

1. **Actions are a library of their own**, an Actions tab beside Effects, rather than existing only inside an item,
   creature or rank as in the frozen app. That makes this slice usable on its own and matches effects; items,
   creatures and ranks take actions from the library in F2c to F2e.
2. **An action names the effects it puts on its user or target**, as an effect's rules name other effects (F2a). A
   name that isn't there is refused on save. Renaming an effect breaks it, the known F2a caveat; copies of effects
   (tunable in place) still arrive with F2c, as decided for F2a.
3. **The interview and the card reading move into the engine package** (from the frozen app's `actionWizard.ts`,
   `actionCard.ts` and `actionSummary.ts`), so the API and the screen read an action the same way. The interview's
   questions and wording stay as they are.
4. **The frozen app's older fields that the interview doesn't ask** (roll mode, extra bonuses, when a lasting area
   catches someone) stay in the fields, so importing old actions (F8) loses nothing, but they have no screen yet.

### Tasks (one commit each, on `m/f2b`)

1. **Contracts:** `action` joins the authored kinds; `ActionFields` from the frozen app's action (effects named, no
   ids); the calls `/actions` like `/effects`.
2. **The interview and the card in the engine:** port the three files and add tests for questions, answers ⇄ fields
   and the card's wording.
3. **The store:** actions in both stores; a contract test that an action survives draft, campaign change, publish and
   update, on memory and PostgreSQL.
4. **The API:** actions routes (list, get, create, change with If-Match, delete, revert in a campaign), refusing bad
   dice and effects that aren't there, saying which and why.
5. **The typed client:** `actions` beside `effects`.
6. **Screens:** the Actions tab (card grid) and the interview with its answers list and live card; conflict and
   revert as for effects; wording shown to Loren.
7. **End to end and the demo.**
8. **Journeys in a browser,** locally and on staging (after Loren's push).
9. **Close-out:** tests, typecheck, build; BACKLOG; report; wait for "merge".

## F2c. Items, complete: tasks

Items have had their basics since G3 (name, type, description, image, weight, value, rarity, quality). F2c adds the
rest of the frozen app's item, the effects it grants while it's equipped, and its actions.

### What Loren can try at the end

- On an item's page, below its basics: **durability** (1–100), and the parts that fit its type, as in the frozen app:
  - armour's **defense dice**;
  - a weapon's **damage dice**, **to-hit**, and **range in feet** (5 = melee reach);
  - **stackable**, with a **max stack**;
  - a container's **capacity**;
  - **held in** (no hands, one, two) and the **equipment slots** it can go in (none means it can't be equipped).
- **Effects while equipped:** pick effects from the world's or campaign's effects. Each one is added as the item's own
  copy, with its card. "Tune" changes only what a copy may change (its name, rounds, save DCs and the numbers in its
  rules), shows whether it differs from the effect it came from, and can put it back. Each also says what happens
  when the item is taken off: it **ends**, or it **runs out its time**.
- **Actions:** add an action from the Actions tab's library, or write a new one with the interview. Either way it
  becomes the item's own copy, edited in place. Its range can be "as far as the item reaches" (the weapon's range).
- The item card in the grid adds a line for what it does (its weapon dice or defense, its effects, its actions).
- Changing an item in a campaign, reverting, conflicts and the update preview work as they do now.

### Decisions I've taken (say if you want any changed)

1. **What an item holds is a copy, not a link** (the frozen app's "copies in each use"). Its effects and its actions
   are stored inside the item, so renaming or changing the library's effect or action doesn't touch items that already
   have it. Each copy remembers the name it came from, only to say "tuned" and to put it back.
2. **An action copied onto an item brings copies of the effects it names**, so the item stands on its own. Actions
   in the library keep naming effects, as F2b decided. The rename caveat stays for library actions only, and stays
   listed in BACKLOG.
3. **Tuning follows the frozen app's rules** (`effectCopy.ts` moves into the engine): a copy may change its name,
   rounds, save DCs and the numbers in its rules, never which save, damage types, what ends it, stacking or wording.
4. **Fields by type, as the frozen app:** defense dice for armour, weapon fields for weapons, capacity for containers.
   A field that doesn't fit the type is dropped on save, not kept.
5. **Items saved before F2c** read as durability 100, no dice, held in no hands, no slots, not stackable, no effects
   and no actions, so nothing needs migrating (fields are JSON).

Approved by Loren, 2026-12-12 ("approved, continue with F2c").

### Tasks (one commit each, on `m/f2c`)

1. **Contracts:** the item's new fields; `ItemEffect` (an effect's fields as a copy, the name it came from, and what
   happens when unequipped) and `ItemAction` (an action's fields, with its effect copies); the item card in answers.
2. **The engine:** port `effectCopy.ts` (tunables, tune, tuned, put back) with its tests; an item's card line; an
   item action's card read from its own copies and the item's range.
3. **The store:** the domain shape for items grows; a contract test that an item with tuned copies survives draft,
   campaign change, publish and update, on memory and PostgreSQL, and that renaming the library's effect leaves it.
4. **The API:** items accept and check the new fields (dice, slots, a tuned copy only changing what it may), say
   which and why; "copy this effect / action onto this item" fills the copy from the scope's library.
5. **The typed client:** items' new fields and copy calls.
6. **Screens:** the item page's new fields by type; effects while equipped with Tune; actions added from the library
   or written with the interview; the card line in the grid; wording shown to Loren.
7. **End to end and the demo.**
8. **Journeys in a browser,** locally and on staging (after Loren's push).
9. **Close-out:** tests, typecheck, build; BACKLOG; report; wait for "merge".

## F2d. Creatures: tasks

Creatures don't exist in the new app yet. F2d adds the bestiary: a Creatures tab in a world and a campaign, with the
frozen app's creature, plus the effects it always has and its actions, as copies the way items hold them (F2c).

### What Loren can try at the end

- A **Creatures** tab beside Items, Effects and Actions: a card grid with each creature's portrait, name, type and a
  line saying what it is ("Beast, 1.2 m. Health 2d8+2. Walks 9 m per 6 s. Always: Keen nose. Actions: Bite.").
- A creature's page, as in the frozen app:
  - name, description, **type** (humanoid, beast, aquatic, elemental), **height** in metres, **health dice**;
  - the seven **attributes**;
  - **speeds** for walking, running, swimming, climbing, crawling, jumping and flying (distance over time; 0 = can't);
  - a **portrait** and the two **map tokens** (overhead and side-on), chosen from the world's media or uploaded;
  - **equipment**: which slots it has, and the world's item in each.
- **Effects it always has:** picked from the effects, each its own copy with Tune and Put back, as on an item (a
  creature's never ends, so there's no "when taken off").
- **Actions:** from the Actions tab or written with the interview, each its own copy, as on an item.
- Changing a creature in a campaign, reverting, conflicts, versions and the update preview work as for items.

### Decisions I've taken (say if you want any changed)

1. **Creatures are a kind of their own**, with their own tab and typed calls, like items.
2. **Its effects and actions are copies**, exactly as F2c decided for items, using the same Tune and the same checks.
3. **Portrait and tokens are links to the world's media** (as an item's picture, G6), not file paths.
4. **Equipment names the world's items by link** (D14a: fields hold no identities), one per slot it has. An item in a
   slot must fit it (its equipment slots); a removed item leaves the slot empty, it doesn't break the creature.
5. **Names stay "creatures"** (as the frozen app and docs/domain-language.md), and no starter creatures are seeded.
6. **A creature can belong to the world or to one campaign** (Loren, 2026-12-13), as items, effects and actions can: a
   campaign's own creature is made in its Creatures tab, marked "This campaign's", and never reaches the world. Its
   references resolve **in the campaign**: the items it equips, and the effects and actions copied onto it, come from
   the campaign's view (the world's as pinned, changed here, plus the campaign's own). A world creature seen in a
   campaign and changed there resolves the same way. Media is the exception for now: campaigns share the world's
   media library (G6) and have none of their own, so portraits and tokens come from the world's media.
   **The same holds for items** (Loren, 2026-12-13): a campaign can already have its own items (G3), and since F2c an
   item's effect and action copies are taken from the scope it's saved in, so a campaign's item copies the campaign's
   effects. F2d adds a journey proving it (a campaign-only effect copied onto a campaign-only item, and onto a world
   item changed in the campaign), and marks a campaign's own items "This campaign's" in the grid as creatures will be.

### Tasks (one commit each, on `m/f2d`)

1. **Contracts:** `creature` joins the authored kinds; `CreatureFields` (with copies from F2c); the `/creatures` calls.
2. **The engine:** a creature's line; checks for health dice, attributes and speeds.
3. **The store:** creatures in both stores, with their media and equipment links; a contract test through draft,
   campaign change, publish and update, on memory and PostgreSQL.
4. **The API:** creatures routes (list, get, create, change with If-Match, delete, revert), with the same copy checks as
   items, media that must be images, and equipped items that must fit their slots; every reference checked against
   the scope it's saved in (the campaign's view for a campaign), with a journey that equips a campaign-only item.
5. **The typed client:** `creatures` beside `items`.
6. **Screens:** the Creatures tab and the creature page (attributes, speeds, portrait and tokens, equipment, effects it
   always has, actions); wording shown to Loren.
7. **End to end and the demo.**
8. **Journeys in a browser,** locally and on staging (after Loren's push).
9. **Close-out:** tests, typecheck, build; BACKLOG; report; wait for "merge".

## F2e. Professions and ranks: tasks

The frozen app's professions: a profession is a chain of ranks (Law Enforcement: Beat Cop, then Detective, then
Inspector), and a rank gives whoever holds it modifiers, the items they start with, and actions. F2e brings that over,
in a world and in a campaign like every F2 kind.

### What Loren can try at the end

- A **Professions** tab: a card grid of professions, each with its description and its ranks in order.
- A profession's page: name, description, and its **ranks as a chain**: the starting rank(s), and under each rank the
  ranks that come next. **Add next rank** under any rank; **Move** a rank to follow another rank (or to start the
  profession), in this profession or another; **Remove** a rank, and its next ranks follow the rank before it (or start
  the profession), as the frozen app does, with the same warning first.
- A rank's page:
  - name and description;
  - **modifiers**: a target (an attribute, a skill, health, attack, damage, defense, saves, checks, a speed) and "+1"
    or "1d4", as in the frozen app;
  - **starting items**: items of the scope's, picked from a list;
  - **actions**: copies, from the Actions tab or written with the interview, as on an item or a creature;
  - "Also reached from": other ranks it follows, with **Unlink**.
- A new profession asks for its starting rank's name, as the frozen app does.
- In a campaign, its own professions and ranks ("This campaign's"), and changes to the world's that revert, as for
  creatures.

### Decisions I've taken (say if you want any changed)

1. **Two kinds, profession and rank.** A rank's profession, the ranks it follows, and its starting items are links
   (D14a), resolved in the scope; its modifiers and its action copies are fields.
2. **A rank can follow more than one rank** (the frozen app's "also reached from"), and a profession can have more
   than one starting rank. A rank can't follow itself or a rank that follows it (no loops).
3. **Removing a profession that still has ranks is refused**, saying so; its ranks have to be removed or moved first.
   Removing a rank keeps the chain, as above.
4. **No characters hold ranks yet** (they come with F3), so the frozen app's "will drop back" part of the warning
   isn't shown until then.
5. **No starter professions are seeded** (content, not code).

### Tasks (one commit each, on `m/f2e`)

1. **Contracts:** `profession` and `rank` join the kinds; their fields; the `/professions` and `/ranks` calls.
2. **The engine:** a rank's line ("+1 Might, +1d4 damage. Starts with: Badge. Actions: Arrest."), modifier checks,
   and the chain's checks (no loops; what removing a rank does to its next ranks).
3. **The store:** both kinds on memory and PostgreSQL, with their links, in a campaign too.
4. **The API:** professions and ranks (list, get, create, change, remove, revert; move; add next rank), every link
   checked in the scope; journeys including a campaign's own rank under a world profession.
5. **The typed client.**
6. **Screens:** the Professions tab, the profession's chain, the rank page; wording shown to Loren.
7. **End to end and the demo.**
8. **Journeys in a browser,** locally and on staging (after Loren's push).
9. **Close-out:** tests, typecheck, build; BACKLOG; report; wait for "merge".

## F2f. The scripts library: tasks

The frozen app's library (Campaign › Scripts): a script with a name, what it's for, and its source, written once and
run from any other script with `run('name')`. Names are unique case aside. F2f brings that over, in a world and in a
campaign like every F2 kind. Running scripts belongs to play (F3/F4): the new app doesn't run scripts yet, so F2f is
the library and its checks, and `run('…')` is checked against it, not executed.

### What Loren can try at the end

- A **Scripts** tab: a card grid of scripts, each with its name, what it does, and the scripts it runs.
- A script's page: name, "What it does (shown when picking it)", and the script in a code editor (the frozen app's
  CodeMirror editor: line numbers, brackets; `run('…')` naming a script that isn't in the library underlined, and the
  library's names offered as you type inside `run('`), with the frozen hint "Run it from any other script with
  run('its name'): it runs there, as part of that script."
- Saving refuses a name another script already has, case aside ("There's already a script called Open the vault"), and
  a script that doesn't parse, saying where ("Line 3: Unexpected token").
- Removing a script that other scripts run warns first, naming them.
- In a campaign, its own scripts ("This campaign's"), and changes to the world's that revert.

### Decisions I've taken (say if you want any changed)

1. **Names are unique case aside across the whole world**, the world's and every campaign's own together: that's what
   the database already enforces (G0d D14, B7). So two campaigns can't each have their own "Open the vault". A
   campaign renaming a world script is checked by the service, as D14 says.
2. **A script is checked, never run, on save:** it must parse in the frozen app's own script language (not
   JavaScript: legacy/apps/web/lib/script.ts, its tokenizer and parser), which F2f moves into the engine as it is;
   nothing in it is executed, and the runner moves with play (F3/F4). Calls to unknown names (`game.…`) aren't
   checked until play's model exists. (Corrected 2026-12-13 after approval: the plan first said "parse as
   JavaScript", which the frozen scripts aren't.)
3. **`run('…')` to a script not in the library is allowed but shown** (underlined in the editor, and listed on the card
   as "Runs: Open the vault (not in the library)"), as the frozen app does, so scripts can be written in any order.
4. **Only the library's names are offered** in the editor for now; the frozen app's `game.…` completions wait for play.
5. **No starter scripts are seeded** (content, not code).

### Tasks (one commit each, on `m/f2f`)

1. **Contracts:** script fields (name, description, source) and the `/scripts` calls.
2. **The engine:** the frozen script language's tokenizer and parser moved into packages/engine as they are
   (`checkScript`: "Line 3: …"), `runsOf(source)` (the names a script runs), and a script's line for its card.
3. **The store:** script shapes on memory and PostgreSQL; names unique case aside across the world, including a
   campaign's rename of a world script.
4. **The API:** scripts (list, get, create, change, remove, revert), with the name and parse checks and the removal's
   list of scripts that run it.
5. **The typed client.**
6. **Screens:** the Scripts tab and page, with the code editor (CodeMirror joins apps/web).
7. **The demo.**
8. **Journeys in a browser,** locally and on staging (after Loren's push).
9. **Close-out:** tests, typecheck, build; BACKLOG; report; wait for "merge".

## Later slices

F2b–F2f each get their own task list like F2a's, drafted when the slice before is merged, so each starts from what
the previous one actually built.
