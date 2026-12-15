# F4. Maps and placements: plan

The green-field plan's F4: locations, levels, walls and doors, lights, sounds, triggers, hazards, placements, with no
separate secrets (discoveries belong to whatever they're found with, F5). The model is the domain model's section 8
(M36–M41, [g0b-domain-model.md](g0b-domain-model.md)); the artifact kinds are already in the domain
(`packages/domain/src/artifacts.ts`: location, level, structure, tile, light, map_effect, sound, note, control,
placement, trigger, hazard, terrain, party_start). Every map part is an artifact like the catalogue's: made in a
world or a campaign, overlaid and given back in a campaign, read through in a run (F3d's three-layer fold).

## Slices

Each slice is something the GM can do and see from start to finish, merged and checked on staging before the next.

- **F4a. Locations and levels, and seeing a map.** A Maps tab in a world and a campaign: locations as a tree
  (a parent is never itself or inside it), each with levels added above or below, renamed, removed. A level's look:
  its perspective (overhead, portrait with a figure height, scenic), its map image from the media library and how
  wide that image is in feet, background colour, illumination. The level's page shows its map at scale with a
  measuring line in feet (gridless, M36).
- **F4b. Structures.** Walls, doors (open, locked, lock DC), windows and level links (an area leading to another
  level, both ways) drawn on the level: lines whose ends move, snap to each other and break (D3).
- **F4c. Tiles, lights and map effects.** Tiles from the media library placed and sized freely; lights (kind,
  radius, angle, spread, flicker, on or off) with the map lit on the GM's view; map effects (rain, snow, fog…, with
  intensity, over an area or the whole map).
- **F4d. Sounds, notes and controls.** Ambient playlists of clips per level, positional sounds with reach, loop and
  volume; the GM's notes on the map; map buttons that run a script.
- **F4e. Placements and the party's start.** Where a creature or a campaign character starts on a level, and where
  the party starts; when a run is made or updated, its tokens are made from them as run events (M41, like F3d's
  characters), and the run's map shows them to its GM. Moving tokens is F6's.
- **F4f. Triggers, hazards and terrain.** Map triggers (zones and interactable things; when they fire, for whom, how
  often; ordered outcomes), hazards (traps and areas, one tool, with presets) and terrain with its traits. Their
  run values (armed, found, active, spent) are run state, changed in play (F6).

## Decisions I've taken (say if you want any changed)

1. **Thin slices in this order**, each merged and checked on staging, as F2 and F3 were.
2. **The map is drawn with SVG in the new web app** (`components/MapCanvas.tsx`), positions in feet in the level's own
   coordinates, scaled to the screen. The frozen app's MapView is the reference for how things look and behave, not
   code to copy: it is canvas-based and tied to the old data. Pure geometry it needs (snapping, segments, distances)
   goes in the engine, reusing what's there.
3. **A level's scale is the map image's width in feet**, set on the level (height follows the image). A level with no
   image shows its background colour over a default 100 ft by 100 ft area.
4. **Maps are made at world or campaign scope** like the catalogue: a campaign can add its own locations and levels,
   change a world's (changed here) and give the change back; a run reads them as its campaign version has them.
5. **Run values wait for F6** (M39): F4 makes the definitions and their starting values. The one run-side piece in F4
   is F4e's tokens made from placements, because a run needs its pieces on the map before play can move them.

## F4a tasks

1. Contracts: Location (name, description, parent), Level (name, location, its place in the location's order,
   perspective, figure height for portrait, map image, width in feet, background colour, illumination); create and
   change; answers with what a screen needs (a location's levels, a level's image URL).
2. Store: field checks for location and level (no parent cycles; a level's location exists), links (parent, location,
   image), both stores, contract tests.
3. API: `/locations` and `/levels` at world and campaign scope (list, get, make, change, remove; a campaign's change
   given back), read in a run; tests on both stores.
4. Client.
5. Screens: a Maps tab (world and campaign) with locations as a tree of cards; a location's page with its levels
   (add above or below, rename, remove, with app dialogs); a level's page with its look and the map at scale, with a
   measuring line in feet.
6. Demo chapter, BACKLOG, checks (typecheck, build, tests), a browser check, then report for "merge".
