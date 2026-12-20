# U3d. The map editor: plan (for Loren's review)

U3d restyles a level's page, which holds its map editor, to Figma's map-editing frames on the Worlds page: "Location
map · Browse and choose tools", "Setup and structure", "Triggers and levels", "Location layers · Creatures", and
"Lights and sounds". The data, the way it saves and the rules all stay as they are today. Only the layout and the
look change, and the map gains zoom and pan. Nothing is built until Loren approves this plan.

## Today and Figma

- **Today:** the level's fields sit under its map, which is the image with SVG drawn over it. You can measure on the
  map, and set its scale with a circle. Below the map are six stacked panels: structures; tiles, lights and map
  effects; sounds, notes and controls; areas; placements; and discoveries. There's no zoom or pan, and things are
  saved as they're drawn.
- **Figma:**
  - The page header has the name, a draft chip, where the map sits, and Save map at the top right. Tabs for each
    layer sit below it.
  - The map fills the page. A floating toolbar at the top left holds select, pan, the group's tools, and undo and
    redo. Zoom, 100%, Fit and layers sit at the bottom right.
  - A bar appears over the map while you draw a wall, and another when something is selected.
  - The Tools panel on the right, "Map tools", lists the groups with a search: Map setup, Structure, Creatures, Items,
    Lights, Sounds, and Triggers & transitions. Opening a group shows its options, and Creatures has Placed and
    Library tabs.

## Tasks, in two parts

Each part has its own usage budget. The second part starts when Loren says "on to U3d2".

**U3d1**
1. **The level's page.** The header shows the level's name, the location's trail as crumbs, and Save at the top right
   for the level's own fields, with the Unsaved chip. Below it are two tabs, Overview and Map.
2. **The map canvas.** It fills the page.
   - Zoom with the buttons or the wheel, and pan with the hand tool or by dragging with Space held. Fit and the
     percentage sit with the zoom buttons.
   - The floating toolbar sits over the map, along with the drawing and selection bars.
   - Drawing and measuring work as they do today.
3. **The Tools panel** on the level's page, open by default. It is titled "Map tools" and lists the groups with a
   search, with a way back out of a group.
4. **Map setup:** the image, perspective, background, scale and measuring.
5. **Structure:** wall, window, door and level link as chips. Cancel and Finish show while drawing, along with the
   chosen piece's fields.
6. **Creatures:** Placed and Library tabs with a search, + to place a creature, and the party's start.

**U3d2**
7. **The other groups:**
   - Lights: lights, darkness and map effects.
   - Sounds: ambient, positional and controls.
   - Triggers & transitions: triggers, hazards and terrain.
   - Points of interest: notes and discoveries.
   - Tiles.
8. **The look of what's drawn on the map:** labels become Figma's dark chips, and tokens become initials in rings.
9. **Close, for each part:** tests, typecheck, dependency rules and build; a browser check against the frames at
   1440 px; and the BACKLOG.

## Questions for Loren (each with a proposed answer)

- **Q1. Location or level?** In Figma, the map belongs to a location. Ours belongs to a level, and a location can have
  several. Proposed: keep the editor on the level's page, with the location's trail as the crumbs. Figma's "Connect
  levels" is our level link.
  **Agreed, with Loren's model:** Location → Level → Map. The editor edits the map of one level. A level link moves a
  token from one level's map to another's within the same location, so "level link" is the right name.
- **Q2. Tabs.** Figma has a page tab for each layer, as well as the tool groups. Proposed: only two tabs, Overview and
  Map. The layers go in the Tools panel as groups over the one map, so you never leave the map to change something
  on it.
  **Agreed, as long as you can switch between a location's levels.** A level switcher goes in the page header beside
  the level's name. It lists the location's levels in order, from top to bottom, and picking one opens that level's
  map on the same tab, with the same Tools group open. It's added to task 1.
- **Q3. Groups.** Proposed: this is how Figma's groups would hold what we have.
  - Map setup: the image, perspective, background and scale.
  - Structure: walls, doors, windows and level links (**Loren**).
  - Creatures: creatures, the campaign's characters and the party's start.
  - Lights: lights, darkness and map effects.
  - Sounds: ambient and positional sounds, and controls.
  - Triggers & transitions: triggers, hazards and terrain (level links moved to Structure).
  - Points of interest (notes and discoveries; **Loren: say "discoveries", not "spots"**) and Tiles are added as two groups Figma doesn't have.
  - Items and Related are left out, because items can't go on a map yet. Both go to the backlog. **Agreed, reluctantly (Loren: "worrisome").** Placing items on a map is a
    missing engine and data feature, not a UI gap, so it goes to the build work's backlog as well as U3d's.
- **Q4. Saving.** Proposed: things keep saving as they're drawn, which is safer when two people edit at once. The
  status bar says "Draft · saved". Save at the top right is only for the level's own fields on Overview. **Agreed.**
- **Q5. Undo, redo, Duplicate and the Layers button.** We have none of these. Proposed: leave them out for now, with
  each one going to the backlog. Moving things stays as dragging. **Agreed.**
- **Q6. Wall options.** Figma's "Blocks: Movement, Sight, Light" checkboxes don't exist in our rules, where each kind
  of wall blocks as it always has. Proposed: show the kinds as chips with no checkboxes. The flags would be a later
  change to the rules.
  **Changed by Loren: structure segments get properties.** Today's kinds force hacks, like using a window to let
  players see into a space they can't enter. A segment should carry its own properties instead. For example, a cell
  door blocks passage like a wall, can be seen through like a window, and opens like a door. Proposed model: each
  segment has flags for blocks movement, blocks sight, blocks light, and opens (with open or closed and locked
  state). Wall, door and window become presets that set those flags, and any flag can then be changed. This is a
  data, engine and rules change, and play's sight (F6b) reads it, so who builds it is settled with Loren and the
  build thread. The Structure group shows the presets as chips and the flags as checkboxes, as Figma draws.
  Details proposed:
  - **Presets:** Wall (blocks all three), Door (blocks all three and opens), Window (blocks movement only), Cell door
    (blocks movement and opens), and Curtain (blocks sight and light, not movement). Changing any box shows the chip
    as "Custom". Level links stay a kind of their own, because they're an area, not a line.
  - **Opens:** a door's open, locked and lock DC apply only when this is on. An open segment blocks nothing.
  - **On the map:** a solid line if it blocks sight, a light dashed line if you can see through it, and a door mark if
    it opens.
  - **Existing maps behave exactly as they do now.** Sound isn't a flag, since walls don't stop sound in today's rules.
  - **Where the rule lives:** one engine function, `blocks(segment, "movement" | "sight" | "light")`, used by
    visibility, light, movement and F6b's sight code. Today the rule is repeated in three engine places and in
    `f6b.sight.ts`.
- **Q7. Not colliding with the play screen (F6b).** The other thread is turning the run's map into the play screen,
  also with zoom and Fit at the bottom right. That map is drawn in MapParts.tsx, and the editor shares its drawing
  code. The F6b branch hasn't touched these files yet. Proposed:
  - (a) The first commit puts the canvas in one new shared file, `packages/ui/src/MapCanvas.tsx`. It holds the zoom,
    pan, Fit and floating bars, and knows nothing about maps. F6b can use it once it's merged, and neither side has to
    wait.
  - (b) U3d changes only the editor's side: LevelEditor.tsx, the panel in Structures.tsx, and the panels in
    MapParts.tsx. It doesn't touch the run's map, its page, or the signatures of the shared drawing code.
  - (c) Task 8, the look of the shared drawing, comes last in U3d2, after checking with the F6b thread whether it has
    changed that code.
  - (d) Whichever of the two merges second merges main in first.

  **Changed by Loren: one map, not two.** The map must be as editable during a run as in design. The GM tweaks
  hazards, visual effects and the like on the fly. So there is one interface for viewing a map, with more
  capabilities for a GM, not separate editor and play experiences. During play the map is full screen, so the editor
  should work the same way, perhaps by opening the map in a new tab. What this means for the plan:
  - **One full-screen map view,** used for a level in design and for a run in play. A level's page gets "Open map",
    which opens the map full screen in a new tab. Players get the view only. A GM gets the Tools panel with the
    editing groups, in both places.
  - **This merges U3d's editor with F6b's play screen,** so the two threads share one map view rather than MapCanvas
    alone. Who builds which part, and in what order, has to be settled with the F6b thread before U3d1 starts.
  - **New question, Q11:** when a GM edits the map during a run, does the change go to the world's level (every run
    sees it) or only to this run? Proposed: only to this run by default (the run's copy of the level), with "Save to
    the world" as an explicit choice.- **Q8. Campaign levels.** Proposed: they use the same editor, with the world's parts read-only, as they are today.
- **Q9. Mobile.** Proposed: desktop first, as in U3. Below 768 px, the Tools panel becomes U2's bottom sheet, and the
  map pans and zooms by touch. **Agreed.**
- **Q10. Out of scope.** Proposed: Figma's "Isometric terrain" section, the location page's large map and counts (left
  over from U3c), and the run's map page, which belongs to F6b. **Agreed.**

## The F6b thread's answer (on Q7)

F6b doesn't touch MapParts.tsx or packages/ui. It adds apps/web/components/PlayScreen.tsx, which has its own small
SVG canvas with zoom, Fit, and tokens drawn as initials in rings (party in teal, the picked token in amber, others in
red). It also appends `.play-*` styles to the end of globals.css. The F6b thread agrees with Q7. Once MapCanvas.tsx is
on main, PlayScreen moves onto it. MapCanvas's props must stay free of editor ideas, so the play screen can pass its
own SVG children and a fog mask. Task 8 should reuse PlayScreen's token look and the `.play-token` styles. The only
likely conflict is that both append to globals.css, and whichever merges second merges main first.

## Revised order, after "one map" (pending Loren and the F6b thread)

- **One full-screen map screen,** outside the shell as play is today. A slim top bar holds the name, a Design, GM or
  Player chip, and the level menu. The Tools panel on the right holds the map groups, plus F6b's run panels (At the
  table, the selected token).
  - Design: a level's map, GM only, where edits change the world's (or campaign's) map.
  - Run: the GM sees everything and has the same tools. A player sees what their character sees. A spectator only
    watches.
  - A level's page in the shell keeps Overview and gains "Open map" (a new tab). This departs from Figma's map frames,
    which sit inside the shell, but their panels and toolbars still set the look.
- **Q7a:** a GM's edit during a run changes only that run (the run's state over the map). "Keep this in the world"
  comes later.
- **Q7b:** F6b1 builds PlayScreen as the one map screen, with SVG layers passed in, a tools slot, and role and mode as
  props. U3d adds the GM's editing groups after F6b1 merges. The separate MapCanvas is dropped.
- **Q7c:** today's level page keeps working until U3d moves its tools into the map screen.
- **Order:** F4b2 (what a structure blocks), then F6b1 (the one map screen), then U3d (the GM's tools in it).

## Agreed with the F6b thread (supersedes the "Revised order" above; pending Loren)

1. **One component tree.** MapCanvas (zoom, pan, Fit, floating bars) is the frame. Layers stack in this order: map
   image, structures, hazards, effects and lights, tokens, fog, then markers.
   - Player: views, and moves their own character.
   - Spectator: views only.
   - GM in a run: sees everything, moves any token, and gets the editing toolbar and panels.
   - Design mode: the same GM tools, without tokens in play, fog or the log.
2. **Full screen in both places.** /play/{w}/{c}/{r} becomes the full-screen map, with session controls and the log in
   drawers on the bottom bar. Design mode gets its own full-screen route for each level, opened in a new tab from the
   level list.
3. **Run edits.** F6b builds a run layer for map parts. A GM's changes become run events folded over the pinned
   version. U3d's editing pieces take a "where writes go" prop: a draft write to the world or campaign in design, and
   a run-layer write in play, with the same field shapes in both. Run edits stay in that run by default.
4. **Wall flags.** `blocks(structure, "movement" | "sight" | "light")` falls back to the preset when a flag isn't set,
   and F6b's sight and movement code calls it.
5. **Order.** U3d's first commit lands MapCanvas, `blocks()` and the structure flags on main, so F4b2 folds into it.
   F6b then moves PlayScreen onto MapCanvas. U3d next builds the editing pieces with the write-target prop, and F6b
   mounts them for the GM in F6b3 or F6b4. Whoever merges second merges main in first.

## Final, agreed with the F6b thread at 02:22 (supersedes both sections above; pending Loren)

- **PlayScreen becomes the one map screen.** Design mode is a level with no run. There's no separate MapCanvas.
  PlayScreen's props become: mode ("design" | "run"), a level and its layers, and an optional `run` (view, sight,
  party, spectators, live, log). The tools slot gets role and mode.
- **Order.** F4b2 lands `blocks(fields: StructureFields, "movement" | "sight" | "light")` on main first, so the server
  needs no knowledge of structure kinds. F6b1 and F6b2 then merge main, switch sight and walking to `blocks()`, and
  merge when Loren says so. Players get the resolved flags for drawing. U3d builds the GM's editing groups on that,
  each taking a write target (a design draft, or the run layer F6b builds in F6b3 or F6b4).
- **Session controls and the log** move into the bottom-bar drawers, on F6b's side.
- **Q7a, reworded:** a run edit stays in that run. The explicit save is "Save to the campaign", because a run plays a
  campaign version and a world change reaches every campaign. "Save to the world" can be a second option.

## After the map parity check (Loren, 2026-12-16)

U3d also takes on: straight lines and joining wall ends (D); Lights out / Lights on for a level (G); token art, with
initials only as a fallback (I, task 8); hover names and auto-pan (K); and the Layers button (O), which replaces its
deferral in Q5. The GM shows or hides each layer, players never get GM-only layers, and the choice is saved for each
level. Side-on maps are descoped, and the grid stays dropped.
Picked up from F6P (docs/spec/f6-parity.md, Deferred, parity 22): the same token art on the play screen's tokens, for the
GM, players and spectators (F6P4 left the play screen with initials). From F6P6 (Loren, 2026-12-20): the trigger and hazard
editors offer the old app's three choices, once (then spent), once for each creature, and every time.
