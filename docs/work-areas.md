# Work areas: world, campaign, campaign instance, session

Draft for review (2026-12-05, from Loren's answers; to be settled before P5b-1 is planned). It layers on
[domain-ownership.md](domain-ownership.md), which sorts every table by owner, and changes one thing there: a campaign is
a definition, and play happens in its instances.

## The four levels

| Level | What it is | Holds | Sees the level above as |
|---|---|---|---|
| **World** | A setting, built over a long time, before any campaign | Items, the bestiary, effects, actions, professions and ranks, locations and maps (layout, walls, lights), the scripts library, media | — |
| **Campaign** | A story authored on top of one world | Its story (discoveries, objectives), and its own additions to the world (items, creatures, maps…) | Immutable |
| **Campaign instance** | One party's run of a campaign, started at session zero | Its party (the player characters, joined at session zero), game time, sessions and their history, journals, the state of the world and story in play (tokens, found secrets, doors, hazards), and its edits layer | Immutable |
| **Session** | One sitting of a campaign instance | Live play: encounters, rounds, rolls, effects on tokens, walks | Part of its instance |

A campaign can be run by several parties, each its own instance, with its own sessions and history.

## Rules

- **Immutable from below.** From a campaign, its world is read-only; from a campaign instance, its campaign (and world) are read-only.
- **Edits during play land in the instance's edits layer,** never in the world or the campaign: a wall fixed mid-session, a script corrected, an item made up on the spot belong to that instance only.
- **No automatic inheritance.** When the GM later changes the world or the campaign, running instances don't change. The GM can bring changes into an instance on purpose (how: open question 3).
- **Players' characters** belong to their player, in one world (domain-ownership.md); they join a campaign instance at session zero. A character in no running instance is in the Tavern.

## The GM's places and transitions

- **Dashboard** (after login): the GM's worlds; each world's campaigns; each campaign's instances. "Last visited" is marked and listed first. Changing world, campaign or instance always goes through here; no header switcher.
- **World** (authoring): the world's definitions.
- **Campaign** (authoring): the campaign's story and additions, over its world.
- **Campaign instance** (running): party, story in play, sessions, between-session prep; it starts sessions.
- **Session** (play): leaving it returns to its instance.

Where you are is in the address (`/worlds/3/…`, `/campaigns/7/…`, `/instances/12/…`), not held in a cookie; a cookie only marks "last visited".

## Players' places

- **Dashboard** (after login): their characters, each in the campaign instance it's playing in, or in the Tavern; last visited first. Opening one goes to that instance's lobby or session. Switching to another character means going back to the dashboard.

## Open questions

1. **Name:** "campaign instance" in conversation; a short word for screens and code ("run", "table", "playthrough", "group")?
2. **What an instance starts from:** a snapshot of the world and campaign as they are at session zero (copied into the instance), or a reference to them plus the edits layer? A snapshot keeps reads simple and makes "no automatic inheritance" automatic; bringing a change in later is a re-copy of what the GM picks. A reference needs versions of everything to stay unchanged.
3. **Bringing changes in:** by thing (this map, this item), by area (all maps), or all at once? What happens to an instance edit of the same thing (instance wins, or the GM chooses)?
4. **The campaign's additions vs the world's:** can a campaign change a world definition (a variant of a map), or only add new things?
5. **Today's data:** World 1, Campaign 1, and Instance 1 (today's party, game time and sessions)?
