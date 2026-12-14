# F3 task list: characters and their inventory

Tier 2's third area ([greenfield-plan.md](../greenfield-plan.md) F3): G0a C1–C6 (a character as an instance of a
creature; whose it is; a player's character; health; inventory; ranks), with inventory and equipment redesigned
simpler (BACKLOG 44). The model is settled in G0b section 6 (M27–M35) and G0d section 6 (D17: a character is an
artifact over its creature; `player_character`, `character_state`, `item_instance`). Drafted 2026-12-14 after Loren's
"plan F3"; **waiting for Loren's approval.**

## F3 is four slices

Each slice is something Loren can try end to end, merged and deployed on its own, in this order because each later
one uses the earlier ones:

| Slice | What Loren can do at the end | Uses |
|---|---|---|
| **F3a. The GM's characters** (C1, C2, C6 ranks) | In a campaign, a Characters tab: make a named character from any creature; every field reads from the creature until the character has its own ("Its own" / "Use Cave rat's"); give it a profession's rank; see it as the engine assembles it (attributes, speeds, actions, with where each comes from) | F2, G5 |
| **F3b. Inventory, redesigned** (C5, 44) | A character's gear on one panel: what it wears and holds, and each container with its contents; move anything by picking it and then where it goes, with places it can't go greyed out and saying why; stacks, two-handed items, capacity; the GM adds from the catalogue or takes out | F3a, F2c |
| **F3c. Players' characters** (C2, C3, C4) | A player's own character in a world: made from a creature the GM lets players choose, at a profession's starting rank, with its starting items; its health rolled once and kept; its sheet; it sits in the Tavern (in no run) with its gear, and its history is recorded | F3a, F3b |
| **F3d. Characters in a run** (C2, C4, C6) | A run's copy of each campaign character, keeping what the run changed when the campaign is updated; characters the GM adds in a run from a creature; the run's roster of living characters off the map; health set and restored by the GM | F3a–F3c, G4 |

Joining and leaving runs (a player's character entering a run and folding back) is F7's, with the Tavern and
membership. Tokens and placements are F4's. Using gear in play (Refit as a bonus action, what moving costs in a round)
is F6's: F3b's panel is the one the GM and players will use there too, with play adding the cost.

## Decisions I've taken (say if you want any changed)

1. **A character is an artifact over its creature** (D17): it stores only what's its own; everything else reads
   through from the creature, including changes made to the creature later. Any field can be its own (M27).
2. **Names are typed, not generated, for now.** Generated names (M27a) need the AI path, which isn't built in the new
   app; a "Suggest a name" button can come later without changing anything here.
3. **A campaign character's starting gear is part of its definition**, like a creature's equipment; the gear it
   actually carries (item instances, D17) starts from it when the character exists somewhere it can change: a
   player's character when it's made (F3c), a campaign character when a run is built (F3d).
4. **No starter characters or creatures are seeded** (content, not code).

## Questions for Loren

1. **How should moving gear work?** (item 44; today: the GM fills containers on the character's page, players use
   Move… menus out of combat and Refit in rounds.) Recommended: **pick, then place**: click an item, the places it
   can go light up (a slot, a hand, a container with room) and those it can't are greyed out with the reason
   ("Both hands are full", "The pack is full"); click a place to put it there. Works the same with a mouse or a touch
   screen, and in the GM's editor, the Tavern and play. Alternatives: drag and drop (quicker with a mouse, poor on
   touch, harder to make accessible), or one "Put it…" menu on each item listing every place it can go.
2. **Which creatures can players start from?** C3 says Human, but there are no built-in creatures. Recommended: the
   GM ticks "Players can choose this" on a creature (Human, say); a player chooses among those, and if there's only
   one it's chosen for them.
3. **Who makes a player's character in F3c?** Players joining a world comes with F7 (membership). Recommended: in
   F3c the GM makes a character for a player (by their email) and the player sees it on their home page and opens its
   sheet; a player making their own from the world's page arrives with F7.

## F3a. The GM's characters: tasks

### What Loren can try at the end

- A **Characters** tab in a campaign: a card grid (name, its creature, its rank, a line of what it is).
- **Add character**: pick a creature (the world's or the campaign's), give a name; it opens with every field showing
  the creature's value and "From Cave rat". Changing a field makes it its own ("Its own"; "Use Cave rat's" puts it
  back). Changing the creature later changes every field the character doesn't have of its own.
- Its profession and rank, picked from the campaign's professions.
- **What it can do**: the engine's assembled actor (G5): attributes, speeds, health dice, actions, each with where it
  comes from (Cave rat, Detective, Ember sword).
- Removing it (through the app's dialog); versioned with the campaign (published, updated, reverted like the rest).

### Tasks (one commit each, on `m/f3a`)

1. **Contracts:** character fields (creature, name, its own values, rank), and the `/characters` calls.
2. **The engine:** a character's fields over its creature's (the template fold) and which are its own; its card line;
   its capability sources for `assemble` (G5) from creature, rank and equipment.
3. **The store:** character shape; the creature link; reading a character folds its creature then itself (D17), on
   memory and PostgreSQL.
4. **The API:** characters in a campaign (list, get, create, change, "use the creature's" for a field, remove,
   revert), every reference checked in the scope; the assembled actor with sources.
5. **The typed client.**
6. **Screens:** the Characters tab and a character's page (fields with From / Its own; rank; What it can do).
7. **The demo.**
8. **Journeys in a browser,** locally and on staging (after Loren's push).
9. **Close-out:** tests, typecheck, build; BACKLOG; report; wait for "merge".

F3b–F3d each get their own task list when the slice before is merged.
