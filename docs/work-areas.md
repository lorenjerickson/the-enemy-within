# Work areas: world, campaign, campaign instance, session

Settled 2026-12-05 (Loren). It layers on
[domain-ownership.md](domain-ownership.md), which sorts every table by owner, and changes one thing there: a campaign is
a definition, and play happens in its instances, called **runs** (on screens and in code: `Run`, `RunId`, `runs`).

## The four levels

| Level | What it is | Holds | Built on |
|---|---|---|---|
| **World** | A setting, built over a long time, before any campaign | Items, the bestiary, effects, actions, professions and ranks, locations and maps (layout, walls, lights), the scripts library, media | — |
| **Campaign** | A story authored on top of one world | Its story (discoveries, objectives), and its own additions to the world (items, creatures, maps…) | A pinned version of its world |
| **Run** (campaign instance) | One party's run of a campaign, started at session zero | Its party (the player characters, joined at session zero), game time, sessions and their history, journals, and its game state: the world and story as play has left them (tokens, found secrets, doors, hazards, a spider that wandered in) | A pinned version of its campaign (and so of that version's world) |
| **Session** | One sitting of a run | Live play: encounters, rounds, rolls, effects on tokens, walks | Part of its run |

A campaign can be run by several parties, each its own run, with its own sessions and history.

## Versions and pins (revised 2026-12-05, Loren)

Each level evolves on its own; nothing flows downstream until its GM says so. An analogy, not a design: the world is a
repository with its own main branch; a campaign is another repository with the world as a dependency pinned to a
version; a run is a third with its campaign pinned the same way.

- **Published versions.** The world's GM publishes a version of the world when its current state is ready (like tagging
  a release); the campaign's GM does the same for the campaign. Work in between is unpublished and seen only in its own
  area. Versions are numbered; a published version never changes.
- **Pins.** A campaign is built against one published version of its world; a run plays one published version of its
  campaign, which carries that version's world pin. A new campaign pins the world's latest published version; a new run
  (session zero) pins the campaign's.
- **Updating is the GM's choice, all or nothing.** The campaign's GM moves its world pin to a newer published version;
  the run's GM moves its campaign pin, and that is how a world update reaches a run (through a campaign version that
  pins the newer world). The whole version comes in, not thing by thing (world and campaign changes can depend on each
  other). Updating a run mid-campaign is allowed; it's a deliberate, consequential choice.
- **Promoting upward (later).** Something found or made in a run or a campaign that should benefit other campaigns and
  runs can be proposed to the level above: it becomes an edit there, published with that level's next version.

## Storage and scope rules (Loren, 2026-12-07)

1. **Game state lives only in run-owned tables, apart from definitions.** What happens at the table (tokens, encounters,
   the clock, sessions, a door opened, a secret found, harm lingering on someone) is never stored in a world's or
   campaign's definition tables, and definition tables hold no live state: where a definition says how something
   starts (a door starts locked), the column says so (a starting value), and play's value is the run's own row.
2. **Every row of game state carries its run id,** directly: not found by following a token or a character to it.
3. **Scope is explicit and typed:** a world's (`WorldScope`), a campaign's (`CampaignScope`) or a run's (`RunScope`),
   passed from where it's built down through services and repositories. It's built only at the boundary: a page from
   its address (`runScopeOf(params)`), a server action from the scope bound into it by its page, checked again on the
   server (`checkRunScope`: a bound argument travels through the browser and could be changed).
4. **No defaults or fallbacks** to "the" world, campaign or run, anywhere: a function that touches scoped data requires
   its scope, and a missing one is a compile error, not a guess. Tests build their scopes too.

Being brought in by P5b-7d (one area at a time); the code that still breaks them (`currentScope()`, `PLAY_RUN`, pins
defaulting to Run 1's, World 1 defaults on saves, actions reading their scope from the page that sent them) goes by
P5b-7d-6.

### Naming tables (Loren, 2026-12-07)

Which level owns a table's rows is in its name, and `tests/db/tableNames.test.ts` holds every table to it:

- `run_*`: a run's game state; every row has its `run_id`. No other table has a `run_id`.
- `campaign_*`: definitions only a campaign has (each row's `campaign_id`); `world_*`: only a world has.
- `player_*`: a player's own (each row's `user_id`, or its player's character's).
- **Shared catalogue** (items, creatures, effects, actions, professions, scripts, locations and their maps): a world's
  entries and a campaign's additions in one table, because a reference to "an item" can be to either and a foreign key
  points at one table. Who owns a row is to become an explicit, checked `tier` column (backlog), not the absence of a
  campaign id.
- **System:** users and logins, worlds, campaigns, runs and their versions, migrations.
- `*_v`: published versions of a definition table.

Tables not yet renamed are listed in the test as exceptions, each with the milestone that converts it; the list is
empty by P5b-7d-6.

### Characters (Loren, 2026-12-07)

A creature (the world's or a campaign's) is a type, a template; a character is a unique instance of one. The template
gives what every instance shares, the guardrails: type, hit dice, movement, actions (more may be added later). A
character holds only what makes it unique, its own values over its template; which fields those may be is one list in
the code (`OWN_FIELDS`, lib/db/runCharacters.ts), so a field moves on or off it without a schema change, and an editor
disables the fields not on it.

- **The GM's named characters** are the campaign's (`campaign_characters`), versioned with it. A run gets its own copy
  of each when it's built or updated (`run_characters`): the copy holds only what the run changed, and the run's state.
  On an update a copy keeps its changes (the run wins); one the campaign dropped stays in the run, keeping what it had.
- **A character the GM makes in a run** is the run's alone: an instance of a creature, with no campaign definition.
- **A player's character** is the player's (`player_characters`, P5b-7d-2b-2). Joining a run gives it a row there,
  starting from what it has now (its health and containers copied in). Leaving folds what it gained back into the
  player's character (own values, health, containers: `player_container_items`), and the run's row stays as that
  run's record (`departed`). One run at a time; its journal is read across all its runs' rows (Loren, 2026-12-08).
- **State no definition has** (health rolled, in the party, who plays it: a player may take over a GM's character for a
  while) is the run row's.
- Reads go through `run_character_sheets`, which resolves run, campaign character and template at the run's pin.

### Tokens (Loren, 2026-12-08)

Where the GM places a creature, or one of the campaign's characters, is a definition (`map_placements`): a world's on
its maps, a campaign's on any map it plays (campaigns add), versioned with their owner. A run's tokens are its own
(`run_tokens`): it gets one for each placement when it's built or updated (a campaign character's: the run's copy of
that character), and play moves, hurts and refits them; tokens it has stay where play left them. The map editor
edits placements, play the run's tokens. Everything else at the table (fog of war, strain, hiding, statuses, walks,
pings, the GM's view, encounters and their rounds, effects on tokens, roll requests) is the run's, each row naming its
run, and lingering harm is on the token it hurts; where the party starts is part of the world's
maps (`world_party_start`), marked in the world's map editor.

## Rules

- **Immutable from below.** From a campaign, its world (at the pinned version) is read-only; from a run, its campaign
  and world are read-only as definitions.
- **A campaign only adds to its world.** It never changes a world definition; only the GM editing the world itself does,
  and the campaign sees it once it moves its pin to a version that has it. Campaign additions are thought out in
  advance: authoring.
- **A run's changes are game state, not authoring.** They emerge from play, as its side effects: a door broken, a secret
  found, a spider that wandered onto a level, a wall fixed mid-session, an item made up on the spot. They belong to that
  run only, layered over its pinned campaign and world. A run adding a spider to a campaign's level is not the GM adding
  a spider to that level in the campaign: the first is game state, the second is authoring (and would reach the run only
  through a campaign version).
- **The run wins.** When a run's pin moves, its game state takes precedence over the incoming version where they differ.
- **Players' characters** belong to their player, in one world (domain-ownership.md); they join a run at session zero. A character in no running run is in the Tavern.

## The GM's places and transitions

- **Dashboard** (after login): the GM's worlds; each world's campaigns; each campaign's runs. "Last visited" is marked and listed first. Changing world, campaign or run always goes through here; no header switcher.
- **World** (authoring): the world's definitions.
- **Campaign** (authoring): the campaign's story and additions, over its world.
- **Run** (running): party, story in play, sessions, between-session prep; it starts sessions.
- **Session** (play): leaving it returns to its run.

Where you are is in the address, every level spelled out: `/world/1/…`, `/world/1/campaign/2/…`, `/world/1/campaign/2/run/3/…` (and its session). Not held in a cookie; a cookie only marks "last visited".

## Players' places

- **Dashboard** (after login): their characters, each in the run it's playing in, or in the Tavern; last visited first. Opening one goes to that run's lobby or session. Switching to another character means going back to the dashboard.

## Settled answers (2026-12-05)

1. Name: **run**.
2. ~~A run starts from a copy of the world and campaign at session zero.~~ Revised the same day (Loren): a run plays a
   pinned, published version of its campaign; a campaign is built on a pinned, published version of its world. No
   copying.
3. Bringing changes in: all or nothing, by moving a pin; the run's own state wins a conflict.
4. A campaign adds; it never changes a world definition (only the GM editing the world does).
5. Today's data becomes World 1, Campaign 1, Run 1 (today's party, game time and sessions).
6. Versions are published explicitly (a release), not every save.
7. A run's changes are game state from play, unlike a campaign's additions, which are authoring.

## Open

- What updating does when the new version removed something a campaign or run still uses (a world effect a campaign
  item gives; a creature a run has tokens of).
