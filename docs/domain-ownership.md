# Domain ownership: what belongs to the platform, a world or a campaign

Productization Phase 1, step 1 (2026-11-28). Every table in today's database, sorted by who owns its rows once there are many worlds and many campaigns per world (docs/productization.md, "Worlds and campaigns"). It drives the domain model (`packages/domain`) and the draft PostgreSQL schema. Counts are rows in the current database.

**Owners:**
- **Platform:** shared by everything: people and their logins.
- **World:** built for a setting, the same for every campaign played in it.
- **World + overlay:** defined in the world; each campaign keeps its own state of it (settled: Loren, 2026-11-27).
- **Campaign:** one group's play. **Live play** marks the state of a session in progress (rounds, plans, rolls, who's where), which becomes event-sourced in Phase 4.
- **Housekeeping:** the database's own bookkeeping, or tables kept only so older exports import.

The engine owns no tables: it's rules only.

## Platform (and players' characters)

| Table | Rows | What it is |
|---|---|---|
| users | 10 | GM and players: name, login, role |
| characters | 15 | a player's character: theirs, in one world, carried from campaign to campaign (Q2, revised) |
| character_professions | 11 | a character's professions |
| container_items | 0 | what's in a character's packs and belts |
| sessions | 9 | login sessions (a cookie token per user) |

## World

| Table | Rows | What it is | Notes |
|---|---|---|---|
| assets | 231 | media: images, audio, video | mostly world-owned; some campaign-owned (Q1) |
| items | 96 | the item catalogue | |
| creatures | 9 | creature templates (stats, gear, standing effects) | |
| actions | 42 | actions on items, professions, creatures | |
| effects | 57 | the effect catalogue (Poisoned, Hobbled…) | uses copy effects into themselves (backlog W) |
| professions, profession_groups, profession_advancements, profession_items, profession_modifiers | 106, 11, 72, 78, 11 | professions and how they advance | |
| locations | 9 | places, nested | |
| map_levels | 18 | a location's maps: image, grid, light, template colours | |
| map_tiles | 0 | tiles placed on a map | |
| map_notes | 0 | the GM's sticky notes on a map | |
| map_controls | 9 | map buttons that run scripts | |
| ambient_sounds, ambient_clips | 4, 3 | a level's ambient sound sets | |
| positional_sounds | 2 | sounds placed on a map | |
| level_hidden_layers | 0 | layers the GM has hidden in the editor | an editor preference, kept with the map |
| library_scripts | 0 | the GM's script library | |

## World + overlay

Each is defined in the world; the campaign overlay holds what play changes.

| Table | Rows | World definition | Campaign overlay (state) | Notes |
|---|---|---|---|---|
| map_structures | 625 | walls, doors, windows, level links; a door's lock DC | a door open, locked | |
| light_sources | 13 | the light: kind, place, radius | switched on | |
| map_effects | 5 | rain, fog, fire on the map | switched on, intensity | |
| map_secrets | 2 | a secret on the map | revealed; which discovery of this campaign's story it reveals | the discovery is campaign-owned (Q4) |
| map_triggers | 0 | the zone, when it fires, its outcomes, visibility, Search DC | whom it has fired for, found | |
| hazards | 18 | a hazard drawn by the GM: all its settings | switched off, sprung on whom, seen by, found, active until, spent, traits changed (ice thawed) | **Q5** |
| map_tokens | 26 | a creature placed in the world, where it starts | its place, health, gear, side, target | **Q3** |
| party_start | 1 | where the party arrives on a level | | a world default; a campaign may move it |
| level_ambient | 1 | which ambient set a level plays | the one playing now, its volume | |

## Campaign

| Table | Rows | What it is | Notes |
|---|---|---|---|
| (new) campaign membership | | which character is in which campaign, while they're in it: one campaign at a time per character, one character per player per campaign | Q2, revised |
| strain | 0 | strain on a character or creature | |
| journal_entries | 16 | the party's journals | entries about a story's discoveries and objectives |
| objectives, objective_characters | 2, 0 | the story's objectives | a story's (Q4) |
| discoveries, discovery_links | 4, 0 | discoveries (how they're revealed, found) and how they relate | a story's (Q4) |
| triggers | 0 | ON triggers scripts left waiting | |
| game_vars | 0 | the story's flags and numbers | |
| calendar, timers | 1, 0 | game time, timers | |
| game_sessions, session_events, session_members, session_presence | 5, 168, 17, 4 | game nights: the log, who's in, who's present | |
| sightings | 746 | what each character has seen of each map (fog of war) | |
| gm_view | 1 | the level the GM has loaded | per campaign (and later per GM) |

### Live play (event-sourced from Phase 4)

| Table | Rows | What it is |
|---|---|---|
| encounters | 1 | a round in progress: order, turn, waiting, the last round's replay |
| round_plans, plan_clock | 0, 0 | everyone's plans this round, the planning clock |
| roll_requests | 45 | rolls asked of players (the queue) |
| token_afflictions, token_statuses | 0, 0 | effects and statuses on tokens |
| token_hidden, token_follows, assists, aura_passes | 0 each | hiding, standing orders, help given, aura saves passed |
| level_exposure | 2 | lingering harm still landing on whom |
| improvisations | 0 | improvisations asked, agreed, missed |
| token_walks, map_fx, pings, link_prompts | 2, 0, 2, 0 | walks and effects to animate, pings, "take this link?" prompts |
| hazards created in play | (in hazards) | fire walls and smoke left by actions or improvisations: campaign-owned (Q5) |

## Housekeeping

| Table | Rows | What it is |
|---|---|---|
| migrations_done, seeded_effects | 2, 22 | which one-time migrations and built-in effects have run |
| conditions, map_traps, effect_defs_migrated | 0, 0, 0 | kept empty so older exports still import (converted as they load) |

## Settled (Loren, 2026-11-28)

- **Q1. Media:** most is owned by a world; some is owned by a campaign (an asset has one owner, either). A world exports with its media; a campaign with its own.
- **Q2. Characters (revised, Loren, 2026-11-28):** a character belongs to its **player** and to **one world**, and joins **one campaign at a time** in that world (at most one character per player per campaign). Between campaigns it's in **the Tavern**: in no campaign, waiting for the next invitation. Everything about the character carries over, since it's theirs: attributes, professions, equipment and what's left of it (an emptied quiver stays empty). What's lying in the world is the campaign's: a discoverable item a campaign placed doesn't exist in the next campaign unless its GM puts one there. A new campaign starts the world fresh (the world's definitions, new overlays); continuity comes from the characters and from what the GM carries forward.
- **Q3. Creatures placed on maps:** world + overlay. The GM places them while building the world; each campaign keeps where they are now, their health and their side. Characters' tokens are campaign-only.
- **Q4. Lore and story:** the ownership runs **World → Campaign → Story → Discovery**. Discoveries are how a story advances, and stories belong to a campaign, so discoveries and objectives are a story's, and a campaign can have several stories. Stories aren't modelled yet: today each campaign has one implicit story, and Phase 5 migrates today's objectives and discoveries into it. A world's map secret says which discovery it reveals through the campaign's overlay, since the discovery isn't the world's.
- **Q5. Hazards:** both. Those the GM draws are world-owned with a campaign overlay; those left by play (a fire wall, spilt oil) belong to the campaign.

**The hierarchy:** Platform (users, who own characters in a world) → World (catalogue, maps, world media) → Campaign (its members' characters while they're in it, game time, sessions, campaign media, map overlays, live play) → Story (objectives, discoveries) → Discovery.
