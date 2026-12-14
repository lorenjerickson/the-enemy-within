# F3 task list: characters and their inventory

Tier 2's third area ([greenfield-plan.md](../greenfield-plan.md) F3): G0a C1–C6 (a character as an instance of a
creature; whose it is; a player's character; health; inventory; ranks), with inventory and equipment redesigned
simpler (BACKLOG 44). The model is settled in G0b section 6 (M27–M35) and G0d section 6 (D17: a character is an
artifact over its creature; `player_character`, `character_state`, `item_instance`). Drafted 2026-12-14 after Loren's
"plan F3"; **Loren answered its three questions 2026-12-14 (below); F3a's tasks are unchanged by them.**

## F3 is four slices

Each slice is something Loren can try end to end, merged and deployed on its own, in this order because each later
one uses the earlier ones:

| Slice | What Loren can do at the end | Uses |
|---|---|---|
| **F3a. The GM's characters** (C1, C2, C6 ranks) | In a campaign, a Characters tab: make a named character from any creature; every field reads from the creature until the character has its own ("Its own" / "Use Cave rat's"); give it a profession's rank; see it as the engine assembles it (attributes, speeds, actions, with where each comes from) | F2, G5 |
| **F3b. Inventory, redesigned** (C5, 44) | A character's gear on one panel: what it wears and holds, and each container with its contents; move anything two ways: pick an item, then where it goes (places it can't go greyed out, saying why), or pick a slot or container, then one of the items that fit it from a list; stacks, two-handed items, capacity; the GM adds from the catalogue or takes out | F3a, F2c |
| **F3c. Players' characters** (C2, C3, C4) | The GM invites a player to a campaign; on first joining by that invitation, the player makes their own character: from one of the world's creatures the GM has marked as a basis for player characters, at a profession's starting rank, with its starting items; its health rolled once and kept; its sheet; it sits in the Tavern (in no run) with its gear, and its history is recorded | F3a, F3b |
| **F3d. Characters in a run** (C2, C4, C6) | A run's copy of each campaign character, keeping what the run changed when the campaign is updated; characters the GM adds in a run from a creature; the run's roster of living characters off the map; health set and restored by the GM | F3a–F3c, G4 |

Joining a campaign by invitation comes forward into F3c (Loren, 2026-12-14). Joining and leaving runs (a player's
character entering a run and folding back) stays F7's, with the Tavern. Tokens and placements are F4's. Using gear in play (Refit as a bonus action, what moving costs in a round)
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

## Loren's answers (2026-12-14)

1. **Moving gear works two ways** (item 44): **pick, then place** (click an item; the places it can go light up, and
   those it can't are greyed out with the reason, like "Both hands are full"), and **place, then pick** (touch a slot
   or a container, and a list of the items that fit it comes up to choose from). The same panel serves the GM's
   editor, the Tavern and play.
2. **Which creatures players start from:** in the world, the GM chooses which of the world's creatures can be the
   basis of a player's character (a campaign's own creatures can't).
3. **Who makes a player's character:** the player, when they first join a campaign by the GM's invitation. So F3c
   adds inviting a player to a campaign (the account invitation from G2 is for the whole app).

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

## F3b. Inventory, redesigned: tasks

### What Loren can try at the end

On a campaign character's page, a **Gear** panel: each slot its creature has, with what's in it, and every container
with its contents (stacks with their counts). Two ways to move anything:

- **Pick, then place:** click an item (on the character, or "Add from the catalogue"); every slot and container
  lights up if it can go there, or is greyed out saying why ("Both hands are full", "The Backpack is full",
  "A Lantern doesn't go on the feet").
- **Place, then pick:** click a slot or a container; a list of what fits comes up (the character's other gear and the
  campaign's catalogue), anything that can't go there greyed out with the reason.

Stacks fill to the item's most a stack, then take a new place in the container; a two-handed item takes both hands;
a container holds as many stacks as its capacity; take anything out. Saved with the character, refused with the same
reasons if anything doesn't fit. Until its gear is changed, a character's gear is its creature's equipment ("From
Cave rat"); "Use Cave rat's" gives it back.

### Decisions

1. **A campaign character's gear is part of its definition** (F3 decision 3): one own value, `gear`, holding what's
   in each slot and in each container, with counts. No item instances yet: they come when a character's gear changes
   in play or in the Tavern (F3c, F3d), and the same panel then edits those.
2. **Containers hold stacks** (a capacity of 3 is three stacks), and can hold containers smaller than themselves: each container is small (a pouch), medium (a belt) or large (a backpack); one with no size reads as medium (Loren, 2026-12-14, so containers can't nest without end).
3. **The slots are the creature's** (the slots it has); a character's gear can't add slots.

### Tasks (branch m/f3b)

1. **Contracts:** `Gear` (each slot: the item in it, its count, and if a container, its contents, nested), the
   character's own `gear`, and the character's gear as read.
2. **Engine `gear.ts`:** where an item can go and why not (slot fits, hands, capacity, stack size, depth, not inside
   itself), what fits a place, put, take out, move; the equipment a gear wears (for what it can do). Tests.
3. **API:** a character's gear checked on save (every item in the campaign, every rule), refused naming the first
   problem; read as its own or the creature's; what it can do from the gear it wears. Tests on both stores.
4. **Client:** carried through; a test.
5. **Screen:** the Gear panel on the character page, both ways of moving, add from the catalogue, take out.
6. **Demo** chapter.
7. **Journeys** in a browser, locally, then staging after Loren's push.
8. **Close-out:** tests, typecheck, build, BACKLOG, report.

## F3c. Players' characters: plan (2026-12-14)

F3c is two slices, each one you can try on its own:

- **F3c1. Inviting players to a campaign.** In the world, the GM marks which creatures can be the basis of a player's
  character ("Players can start as this", on the world's creature page; a campaign's own creatures can't). On a
  campaign's new **Players** tab the GM invites someone by email: an existing account or a new one (the account
  invitation from G2 is made with it, as a player). The email's link opens the campaign's **Join** page for them.
  The GM sees each invitation: waiting, joined, or withdrawn.
- **F3c2. Making a player's character.** On the Join page, the player makes their character: a name, one of the
  marked creatures, a profession (it starts at the profession's first rank, with that rank's starting items in its
  gear), a description, a background, and its portrait and tokens (chosen from the world's media or uploaded). The
  player rolls its health themselves (a Roll button; the dice shown as they land), once, and it's kept. It appears in their
  **Tavern** (their characters, each in no run until F3d), with its sheet and the Gear panel, and a short history
  ("Made on 14 Dec for Undercity", "Joined Undercity").

### Decisions

1. **A player's character is the world's, owned by the player** (domain: carried campaign to campaign, one campaign
   at a time, one per player per campaign). It's a `character` artifact in the world's layer authored by the player,
   read as it is now (never pinned to a version), with a `player_character` row naming its player and campaign.
2. **Campaign membership is its own row** (`campaign_player`: who was invited, by whom, when they joined), because a
   player belongs to a campaign before they have a character in it. G0d has no such table; F3c1 adds it.
3. **What a player chooses** is the name, creature, profession, description, background (words for now; backgrounds
   that grant abilities, M30, come later) and artwork (portrait, overhead and side-on tokens). Everything else reads
   from the creature, and the GM can change a player's character from the campaign.
4. **Health: the player rolls it** (Loren: "never rob a present player from the opportunity to roll dice"). The Roll
   button rolls the creature's health dice when pressed, shows each die, and the result is kept (C4); no rerolls.
6. **Invitations are to the app, in a campaign's context** (Loren): inviting someone to a campaign by email makes
   their account if they have none. Adding a player's existing character (in the world, in no campaign) to another
   campaign comes later, after one campaign works.
5. **Gear stays the character's own `gear`** (F3b); item instances come with runs (F3d).

### F3c1 tasks (approved by Loren, 2026-12-14)

1. Contracts: a creature's `playable` mark (world creatures only; not a character's own value); a campaign's players
   (who, invited by, when, joined, withdrawn); inviting by email and name; the campaigns a user is invited to.
2. Store: `campaign_player` (world_id, campaign_id, user_id, invited_by, invited_at, joined_at, withdrawn_at), both
   stores, with row-level security; the GM invites, lists and withdraws; the player lists their invitations across
   worlds and joins (owner-run functions, like a spectator's watched runs). Contract tests on both stores.
3. API: `/worlds/:w/campaigns/:c/players` (GM: list, invite by email, making the account as a player if it's new and
   emailing the Join link; withdraw) and `/me/campaigns` (the player's invitations; join).
4. Client calls and tests.
5. Screens: "Players can start as this" on a world creature; the campaign's Players tab; the Join page; the home
   page lists campaigns the player is invited to.
6. Demo chapter; BACKLOG.

### F3c2 tasks (started 2026-12-14, Loren: "on to F3c2")

F3c2 is split in two so each part can be tried on its own:

- **F3c2a. Making the character** (this part): once joined, the Join page becomes "Make your character": a name, a
  creature from those marked "Players can start as this", a profession (its first rank, with that rank's starting
  items in its gear), a description, a background, and a portrait and tokens from the world's media. The player
  presses **Roll** for health once the creature is chosen; the dice are rolled by the server when they press it (so
  nobody can pick their numbers), shown die by die, and kept: there's no reroll, and the roll is for that creature's
  dice. Saving makes the character; the Join page then shows its sheet. The GM sees it on the Players tab and in the
  campaign's Characters.
- **F3c2b. The Tavern and history** (started 2026-12-14, Loren: "F3c2b next"; F3c2a merged): the player's own
  characters page across worlds, their sheet and Gear panel, changing what's theirs to change, and the short history.

Decision 7 (changes decision 1's storage, not its meaning): for now a player's character is stored in the
**campaign's** layer, authored by the player and marked theirs on their `campaign_player` row (with its health roll),
because the world layer is read through the campaign's pinned world version and a player's character must be read as
it is now. It still belongs to the player; moving it to the world (so it can go to another campaign) comes with
"adding an existing character to another campaign", which Loren put after one campaign works.

1. Access: a joined player proves the campaign as a player (Standing.joined). Authoring stays the GM's; the player's
   only write is their own character, through the store's own calls.
2. Store: `campaign_player` gains character_id, health_dice, health_rolls; `rollHealth` (once; refused "rolled"),
   `createPlayerCharacter` (joined, none yet, a playable creature, health rolled for its dice); contract tests.
3. API: `GET .../make` (the playable creatures, professions with their first rank and its starting items, the world's
   images), `POST .../my-character/roll`, `POST .../my-character`, `GET .../my-character`; the Players tab shows each
   player's character.
4. Client. 5. Screens: Make your character on the Join page, with the Roll. 6. Demo, BACKLOG, checks.

F3c2b tasks:

1. Store: `campaign_player` gains `health_rolled_at` and `character_made_at` (migration 0015), set by the roll and
   the make; `changePlayerCharacter` (the player's own character only, with `If-Match`, authored by the player), both
   stores, contract tests.
2. API: `GET .../my-character` adds the campaign's items (for the Gear panel) and the short history (invited, joined,
   health rolled, made, from the recorded times); `PATCH .../my-character` changes what's the player's to change:
   name, description, background, portrait and tokens, and gear (checked as the GM's editor checks it). Creature,
   profession, rank and health stay as made: the GM changes those from the campaign.
3. Client calls and tests.
4. Screens: **Tavern** (`/tavern`, linked from home): a card per character the player has, across worlds, with its
   campaign and world, each in no run until F3d. A character's page (`/tavern/<campaign>`): its sheet and abilities,
   the Gear panel, a form for what's theirs, and its history ("Joined Undercity on 14 Dec", "Rolled 5 health on
   2d4", "Made on 14 Dec for Undercity"). The Join page links to it once the character is made.
5. Demo chapter, BACKLOG, checks, browser check.

### F3d plan (started 2026-12-14, Loren: "F3d next")

A run already has its own layer over the campaign's, pinned to a campaign version, and updating the run keeps the
run's own values where both changed (F1's rebase). F3d puts characters on that footing, in two slices:

- **F3d1. The run's characters.** A run's **Characters** tab lists the campaign's characters as the run sees them
  (each read through from the campaign until the run gives it its own values, "Changed in this run" / "Use the
  campaign's"), with the same editor and Gear panel; the GM can **add a character in the run** from any creature
  (it belongs to the run only). Updating the run to a newer campaign version keeps what the run changed (F1's rule).
- **F3d2. Health in a run, and the roster.** Health's current and temporary values are the run's, kept as events
  (C4, M33): the GM **sets** health (damage takes temporary first, never below 0) or **restores** it to the maximum;
  the maximum is the character's (a player's rolled health; a GM's character's maximum is rolled once, by the GM
  pressing Roll in the run, and kept). The run's **roster**: every character in the run with its health, the living
  first, those at 0 marked down; all are off the map until tokens (F4).

Decisions I've taken (say if you want any changed):

8. **Players' characters stay out of runs until F7** (a player's character entering a run and folding back is F7's,
   with the Tavern), so a run's Characters and roster show the GM's characters and those made in the run.
9. **Current health is run state, not a character field**: it changes in play, so it's recorded as events (who set
   it, when, by how much), and a campaign update never touches it.
10. **A GM's character's maximum health is rolled in the run** with a Roll button (the GM's dice, shown die by die),
    once per character per run, the same way a player rolls theirs.

11. **A run's changes to characters are events** (G0d D22, EV19): the GM's commands record `RunCharacterWritten`
    (made in the run, or changed there) and `RunCharacterGivenBack`, and the run layer's revisions and links are
    their projection, written in the append's transaction, so a run's characters rebuild from its stream. Reading in
    a run folds the world version its campaign version was built on, that campaign version, then the run layer (D12).

F3d1 tasks:

1. Store: reading in a run's scope (the three-layer fold, both stores, row security for the run's layer); the run
   events above and their projection into the run layer (both stores, in the append); contract tests.
2. API: `/worlds/:w/campaigns/:c/runs/:r/characters` (the campaign characters' controller, run-scoped), skipping
   players' characters; tests on both stores.
3. Client calls and tests. 4. Screens: the run's Characters tab (card grid; the editor with "Changed in this run" /
   "Use the campaign's"; Add character). 5. Demo chapter, BACKLOG, checks, browser check.
