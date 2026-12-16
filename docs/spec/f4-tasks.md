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
  its perspective (overhead, portrait with a figure height, scenic), its map image from the media library and its
  scale, set by placing and resizing a token-sized marker on the image, background colour, illumination. The level's
  page shows its map with a measuring line in feet (gridless, M36).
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
2. **A map is an uploaded bitmap** (Loren, 2026-12-15: map backgrounds will almost always be uploaded images): the
   level's map image from the media library is drawn as it is, and what the app draws on it (walls, lights, tokens,
   the measuring line) is an SVG overlay in feet, in the level's own coordinates, scaled to the screen. The frozen
   app's MapView is the reference for how things look and behave, not code to copy. Pure geometry (snapping,
   segments, distances) goes in the engine, reusing what's there.
3. **The GM sets a map's scale by eye** (Loren, 2026-12-15: images have their own visual scale, whatever their
   resolution): on the level's page the GM places and resizes a token-sized marker (a 5 ft circle, its size in feet
   changeable) over something on the image of known size, such as a door or a token drawn on it; the level keeps the
   scale as pixels per foot, and everything in feet follows. Until it's set, the level asks for it, and measuring says "Set this map's scale first". A level with no image shows
   its background colour over a default 100 ft by 100 ft area.
4. **Maps are made at world or campaign scope** like the catalogue: a campaign can add its own locations and levels,
   change a world's (changed here) and give the change back; a run reads them as its campaign version has them.
5. **Run values wait for F6** (M39): F4 makes the definitions and their starting values. The one run-side piece in F4
   is F4e's tokens made from placements, because a run needs its pieces on the map before play can move them.

## F4a tasks

1. Contracts: Location (name, description, parent), Level (name, location, its place in the location's order,
   perspective, figure height for portrait, map image, scale in pixels per foot, background colour, illumination); create and
   change; answers with what a screen needs (a location's levels, a level's image URL).
2. Store: field checks for location and level (no parent cycles; a level's location exists), links (parent, location,
   image), both stores, contract tests.
3. API: `/locations` and `/levels` at world and campaign scope (list, get, make, change, remove; a campaign's change
   given back), read in a run; tests on both stores.
4. Client.
5. Screens: a Maps tab (world and campaign) with locations as a tree of cards; a location's page with its levels
   (add above or below, rename, remove, with app dialogs); a level's page with its look, the map image with the scale
   marker to set its scale, and a measuring line in feet.
6. Demo chapter, BACKLOG, checks (typecheck, build, tests), a browser check, then report for "merge".

## F4b tasks

Decisions for F4b (say if you want any changed):

- A structure is a line on one level, its two ends in feet from the map's top-left corner: a wall, a door, a window,
  or a level link. A level link is the rectangle between its two corners and leads to another level of the same
  location. Links go both ways by being drawn on each level (Loren, 2026-12-04): a link with no link back on the other
  level says so, and the GM draws that one there.
- A door has open, locked and a lock DC (15 unless changed), and a name for scripts to find it by.
- Structures are drawn only once the map can be measured: a map image needs its scale set; a scenic map has none.
- An end dropped near another piece's end joins it; near a piece's line it lands on the line; otherwise it lines up
  with nearby ends across or up and down (the frozen app's snapping, in feet). Shift keeps a line straight. Shift and
  a click on a line breaks it in two there. An end is moved by dragging it.
- A level with structures can't be removed until they're removed ("Remove all" on the level), and a level that links
  lead to can't be removed while they do. Removing a location still needs its levels gone first (F4a).

1. Contracts: Structure (kind, level, its two ends, a door's open, locked, lock DC and name, a link's level it leads
   to); create, change (ends, door, where it leads), break at a point; answers with what the map needs (a link's
   level name, whether there's a link back).
2. Store: the structure's field checks and links (level, leads to), both stores, contract tests.
3. API: `/levels/:id/structures` to list, `/structures` to make, change, remove and break, "remove all" on a level,
   at world and campaign scope (a campaign's change given back), read in a run; a level with structures or links to it
   isn't removed; tests on both stores.
4. Engine (snapping an end, breaking a line, the nearest piece to a point) and the client.
5. Screens: on a level's page, a Structures panel (draw a wall, door, window or level link; the pieces placed, a
   door's open, locked, DC and name, where a link leads; remove one, remove all) and the pieces drawn on the map,
   their ends dragged, a line broken with Shift and a click.
6. Demo chapter, BACKLOG, checks, a browser check, then report for "merge".

## F4c tasks

Decisions for F4c (say if you want any changed):

- Three kinds of map part on a level, each in feet from the map's top-left corner, like F4b's structures:
  - **A tile:** an image from the world's media placed on the map, with its own position, width and height (dragged
    to move, a corner dragged to size it), a turn in degrees, and its order among the level's tiles (later on top).
    Offered images are those uploaded as tiles, then any other image.
  - **A light:** a point light shining all round, or a cone with a direction and a spread; a radius in feet, a
    colour, flicker, a name for scripts, and whether it starts on. The GM's map darkens by the level's light and
    shows each light that's on lighting its circle or cone, stopped by walls and closed doors (the engine's sight
    rule, in feet).
  - **A map effect:** rain, snow, wind, fog, clouds, fire, lightning, poison, acid, necrotic, radiant, psychic,
    force or oil (the frozen app's looks), over the whole map or a rectangle, with an intensity (0 to 1), a name, and
    whether it starts on; drawn as a tinted, patterned area.
- What they do in play (fire burns, fog cuts sight, a light switched on or off in a run) is F6's: F4c keeps their
  starting values.
- Like structures they save as they're placed, can be changed in a campaign and given back, and are read in a run.
  A level with tiles, lights or effects on it isn't removed until they are.

1. Contracts: Tile, Light, MapEffect; create and change; answers with what the map needs (a tile's image address).
2. Store: their field checks and links (level; a tile's image), both stores, contract tests.
3. API: `/levels/:id/tiles|lights|effects` to list, `/tiles|lights|effects` to make, change and remove, at world and
   campaign scope, read in a run; a level with any of them isn't removed; a tile's image counts as a use of the asset.
   Engine: a light's lit area in feet, stopped by walls and closed doors.
4. Client.
5. Screens: on a level's page, the panel gains Tiles, Lights and Effects beside Structures: place by clicking or
   dragging on the map, change in the list, remove; the map shows tiles under everything else, the darkness and the
   lit areas, and the effects.
6. Demo chapter, BACKLOG, checks, a browser check, then report for "merge".

## F4d tasks

Decisions for F4d (say if you want any changed):

- Four more kinds of map part on a level, built on F4c's parts (one set of routes, saved as they're placed, changed
  in a campaign and given back, read in a run; a level with any isn't removed):
  - **An ambient sound:** a named playlist of the world's audio clips with a volume, each clip played in one of the
    frozen app's modes (looped in sequence, looped together as a layer, triggered by a map event, played manually).
    Everyone on the level hears it; playing it is F6's.
  - **A positional sound:** an audio clip at a spot, with its reach in feet, volume and whether it loops; loudest at
    its centre and silent past its reach (heard by who's near it, in play).
  - **A note:** the GM's text in a rectangle on the map, seen only by the GM.
  - **A control:** a button along one edge of the map (top, right, bottom or left) with a label and an icon, which
    runs one of the world's scripts when pressed in play.
- A clip or a sound's audio counts as a use of the asset in the media library, as a tile's image does.
- On the level's page the GM can listen to a clip or a sound (the browser's player); nothing plays for players yet.

1. Contracts and store shapes; their links (level; a clip's or a sound's audio; a control's script), both stores.
2. API on F4c's routes: `/levels/:id/ambient|sounds|notes|controls`; the audio is an audio asset of the world's media,
   the script one of the world's scripts; uses counted; a busy level isn't removed.
3. Client.
4. Screens: on a level's page, a "Sounds, notes and controls" section: a sound placed by clicking, a note dragged out,
   a control added to an edge; the ambient playlists in a list with their clips; changed in their list, removed.
5. Demo chapter, BACKLOG, checks, a browser check, then report for "merge".

## F4e tasks

Budget: Loren raised F4's stop to 16% of the weekly limit for F4e and F4f (2026-12-16, "raise the weekly limit to
accommodate F4e-f"); at 9% when F4e started.

Decisions for F4e (say if you want any changed):

- **A placement** is where one creature (of the world's) or one of the campaign's characters starts on a level: a spot
  in feet, and an optional name ("Guard 2"). Several placements can be of the same creature. A world places creatures;
  a campaign places creatures and its characters, and can change or give back the world's placements.
- **The party's start** is one rectangle on one level (a campaign's, or the world's for every campaign): the campaign's
  characters with no placement of their own start there, set out in a row.
- **Tokens:** when a run is made, and each time it's updated to a newer campaign version, the run records a
  TokensPlaced event with every token (its placement or party start, the level, the spot, what it is and its name),
  worked out from the version the run reads. The run's state keeps the latest set (the rules' version goes up, so
  saved projections are rebuilt). Moving tokens, and keeping moved tokens across an update, is F6's.
- **The run's map:** a run gets a Map page for its GM: its location's levels, and a level's map with its walls and
  doors and the tokens on it, read only.

1. Contracts and store shapes: placement (links level, creature or character), party start (links level).
2. API on F4c's parts routes: `/levels/:id/placements`, `/party-start`; the creature or character is checked to be in
   the scope; a busy level isn't removed. Engine: the TokensPlaced event and the tokens worked out from placements
   and the party start; the run's create and update record it.
3. Client.
4. Screens: on a level's page, "Placements and the party's start": choose a creature or character and click where
   it starts; drag out the party's start. A run's Map page.
5. Demo chapter, BACKLOG, checks, a browser check, then report for "merge".

## F4f tasks

Budget: within F4's 16% stop (9% of the weekly limit when F4f started).

Decisions for F4f (say if you want any changed):

- **A shape** is shared by all three: a circle (centre and radius), a rectangle, or (triggers only) a tripwire line or
  a thing at a spot (a lever, a chest), in feet.
- **Terrain:** a name (like "Mud"), a shape, and traits from a fixed list the rules know: difficult, deep, slippery,
  flammable, frozen, impassable, obscures sight.
- **A hazard** (traps and areas): a name, a shape, a look (one of the map effects' looks); always active or dormant
  until set off; lasting an instant, some rounds, or until switched off; catching someone when they come in, start or
  end a turn in it, stay in it, or leave; for everyone, the players' characters, or the creatures; once (then spent)
  or every time; whether it stops a mover; shown always, once set off or found, or never; damage (dice) and a save
  (an ability and a number); effects of the world's; a sound heard while it's hidden; traits as terrain's. **Presets**
  are a "Copy" of a hazard you've made (a world's copies can be its presets); no built-in hazards. Build-up and decay,
  and how hazards change each other (fire lights the flammable, cold freezes deep water, fire thaws ice), are play's
  (F6), as are the run values (armed, found, active, spent).
- **A trigger:** a name, a shape or a thing; fires when someone comes in, starts or ends a turn in it, ends a move in
  it, or on an Interact; for whom (as a hazard); once or every time; shown always, hidden until found or set off, or
  never; its outcomes in order: open, close, lock or unlock a door; a light or a map effect on or off; a hazard set
  off or switched off; run a script; stop. A discovery as an outcome comes with discoveries (F5).
- Edited as forms in the level's panel, not as an interview (UI style is being revisited later).

1. Contracts and store shapes for terrain, hazards and triggers (no migration: the kinds are in the store).
2. API on F4c's parts routes (`/levels/:id/terrain|hazards|triggers`); what an outcome or effect points at is checked
   to be in the scope; a busy level isn't removed.
3. Client.
4. Screens: on a level's page, "Triggers, hazards and terrain": drag out a shape, place a thing, edit in the list;
   drawn on the map.
5. Demo chapter, BACKLOG, checks, a browser check, then report for "merge".
