# Work areas: world, campaign, campaign instance, session

Settled 2026-12-05 (Loren). It layers on
[domain-ownership.md](domain-ownership.md), which sorts every table by owner, and changes one thing there: a campaign is
a definition, and play happens in its instances, called **runs** (on screens and in code: `Run`, `RunId`, `runs`).

## The four levels

| Level | What it is | Holds | Sees the level above as |
|---|---|---|---|
| **World** | A setting, built over a long time, before any campaign | Items, the bestiary, effects, actions, professions and ranks, locations and maps (layout, walls, lights), the scripts library, media | — |
| **Campaign** | A story authored on top of one world | Its story (discoveries, objectives), and its own additions to the world (items, creatures, maps…) | Immutable |
| **Run** (campaign instance) | One party's run of a campaign, started at session zero | Its party (the player characters, joined at session zero), game time, sessions and their history, journals, the state of the world and story in play (tokens, found secrets, doors, hazards), and its edits layer | Immutable |
| **Session** | One sitting of a run | Live play: encounters, rounds, rolls, effects on tokens, walks | Part of its instance |

A campaign can be run by several parties, each its own run, with its own sessions and history.

## Rules

- **Immutable from below.** From a campaign, its world is read-only; from a run, its campaign (and world) are read-only.
- **A campaign only adds to its world.** It never changes a world definition; only the GM editing the world itself does.
- **A run starts from a copy.** At session zero the world and campaign, as they are then, are copied into the run; the run plays from its copy.
- **Edits during play change the run's copy,** never the world or the campaign: a wall fixed mid-session, a script corrected, an item made up on the spot belong to that run only.
- **No automatic inheritance.** When the GM later changes the world or the campaign, runs don't change. The GM can bring the current world and campaign into a run on purpose, all or nothing (not thing by thing: world and campaign changes can conflict); where the run's own state differs, the run's state wins. Copying at session zero is what makes that update a deliberate, consequential choice.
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
2. A run starts from a copy of the world and campaign at session zero.
3. Bringing changes in: all or nothing; the run's own state wins a conflict.
4. A campaign adds; it never changes a world definition (only the GM editing the world does).
5. Today's data becomes World 1, Campaign 1, Run 1 (today's party, game time and sessions).
