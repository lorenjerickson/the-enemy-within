# Figma journey pages

BACKLOG item W, steps 5 onward. Loren, 2026-12-21, on the decision card "Start reorganising your Figma file now, beginning with the spine?": chose "Start with the spine" ("New journey pages are added to your Figma file, and your existing pages and screens are left untouched until you approve the new ones").

The views follow the approved [views.md](views.md), the guides follow [quick-start-guides.md](quick-start-guides.md), and the look follows Figma's foundations (see [visual-design.md](visual-design.md)).

## Page 1: Journey: From nothing to your first session

**Approved by Loren, 2026-12-22 ("looks good,proceed").**

Figma: https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust?node-id=3049-1358 (the prototype flow starts at "Home · first run").

- **What was added:** one new page, with nothing else in the file changed.
- **Frame size and order:** every frame is 1920 × 1080 (16:9), laid out in journey order. A label above each frame gives its view, its one responsibility, and how you arrive and leave.
- **Ultrawide checks:** two frames at 2560 × 1080, one for Location and one for the GM's session.

| # | Frame | Persona | What it shows | Guide |
|---|---|---|---|---|
| 0 | Home · first run | GM | A welcome, one line on what a world is, and "Create a world" | Right drawer: the spine, on step 1 "A system to play" |
| 1 | New world | GM | The name field, then "Played on": shared systems as cards with one line each (Turn of the Century is selected) | Right drawer: "Build a world", step 1, marked as part of the spine's step 2 |
| 2 | World home | GM | First missing thing first ("Harbour Ward has no map yet", with "Add the map"), then one tile each for locations, characters and creatures, character creation, items and discoveries, each with a count and what's missing | "Build a world", step 2 |
| 3 / 3b | Location · Harbour Ward (and its ultrawide check) | GM | The map fills the screen, with its header and scale. A notice reads "no lighting yet", with "Add illumination". Below: "Place a character or creature" and "See it as the party will" | "Build a world", step 3 |
| 4 | Map editor | GM | The map on its background, with the old app's layers panel (top first, each with show or hide), opened on the Lighting layer: global illumination (dark to bright) and light sources (point or directional, range, flicker; click the map to place one). Also the token's view, the scale measurement, and "Done" | "Build a world", step 3 |
| 5 | Character creation | GM | The steps a player follows, and a preview "as a player will see it" | "Build a world", step 7 |
| 6 | New campaign | GM | Name, premise, and where it starts (a world location, or add one for this campaign) | "Build a campaign", step 1 |
| 7 | Campaign home · set-up | GM | Sections for set-up and for the party's progress (one view, Loren: "one view"). The first missing thing comes first ("Nothing moves the story yet", with "Add a discovery"), then tiles for start place, cast, discoveries, milestones and the table | "Build a campaign", step 3 |
| 8 | Cast | GM | The world's characters, each with its role in this campaign | "Build a campaign", step 3 |
| 9 | Discovery · The bell's ledger | GM | Where it's found, what the party learns, and a GM-only note. "What it gives" lists the objective grant first (to the party, with its reward and penalty), then ways to add knowledge, an item, a modifier or an assertion | "Build a campaign", step 4 |
| 10 | The run's table | GM | The user roster to invite from, and the table: joined, a character waiting, invited, and "Make a character" | "Seat the table", step 2 |
| 11 / 11b | Session (GM) · alone (and its ultrawide check) | GM | The map as one token sees it, with the unseen area in fog. Left drawer: the selected character. A roster strip. "Alone" and "End" | Right drawer tabs Planning and Guide, with Guide first (nothing is asked of the GM) |
| 12 | Session (GM) · session zero | GM | Left drawer: what's agreed (expectations, tone, boundaries, each showing who added it) and "Mark it agreed". Roster badges: here, or adding | Guide tab first: session zero, step 1 |
| 13 | Session (player) · first session | Player | Left drawer: my character, with what the system says matters most first. The map as my character sees it. Planning tab first: "Asked of you: roll for searching the ledger", seen by you and the GM, with "Roll" | Guide tab marked with a dot, not opened |

**Prototype links:**

| From | Action | To |
|---|---|---|
| Home | Create a world | New world |
| New world | Create world | Location |
| World home | Add the map, or the Locations tile | Location |
| World home | The Character creation tile | Character creation |
| Location | Add illumination | Map editor |
| Map editor | Done | Location |
| Location | See it as the party will | Session, alone |
| Session, alone | End | Location |
| New campaign | Create campaign | Campaign home |
| Campaign home | Add a discovery, or the Discoveries tile | Discovery |
| Campaign home | The Cast tile | Cast |
| Campaign home | The table tile | The run's table |
| The run's table | Start session | Session zero |

## The map editor follows the old app

Loren, 2026-12-21: "i'm not really sure I like the "make the map behave", I think this will confuse the GM, what is a misbehaving anyway? why just call the task what it is: add illumination, also note that most maps will start with a background layer and won't be constructed on a blank canvas with walls and doors. This was working very well in the old app and should be preserved."

The old app's editor (legacy/apps/web, the location's map view) is the baseline:
- The map fills the screen, drawn layer by layer over its background.
- A docked panel lists the layers, top first: Notes, VFX, Lighting, Sounds, Hazards, Triggers, Secrets, Tokens, Structure, Tiles, Templates, Grid, Map, Background. Each has an eye to show or hide it.
- Choosing a layer opens its editor below the list ("Lighting layer", for example).
- The Lighting layer has:
  - a global illumination slider, from dark to bright;
  - light sources (point or directional), with range, direction and spread, and flicker;
  - "Click the map to place a light", then each light listed with on or off, a name, and remove.

Changed for the principles, for Loren:
- **The task names the layer:** "Add illumination" opens the editor on the Lighting layer, so the GM doesn't pick it from fourteen layers (R1).
- **The guide sits in the right drawer**, so the layers panel docks on the left.
- **Everything else** is the old app's layout, tools and names.

**In Figma:**
- Loren's link points at "Next on this map", the notice on the Location frame. It now reads "This map has no lighting yet, so every token sees all of it", with "Add illumination".
- The Map editor frame is rebuilt on the old editor's layers panel, and opens on the Lighting layer.
- "Build a world" step 3 is now "Add illumination" in every guide.
- Every map on the page starts from a background layer, the map image already in the file (from the Locations screens), instead of drawn room outlines. That image is a scene illustration, not a top-down map, so it's a placeholder until a real map is added.

## Built from the design system, and gaps

**Used as they are:**
- the Ember & Brass variables, for every color;
- the Redesign text styles (Display, Heading, Body, Small, Label, Caption, Numeric);
- the Button, Chip and Status bar components;
- the icon set.

**Gaps.** These are noted here rather than invented as new styles. Each was built from the variables and text styles:
1. **Top bar.** The App bar component's destinations (Home, Setup, Systems, Worlds, Campaigns) are the old inventory's navigation. The journey views use a top bar with a switcher, and no section tabs.
2. **Guide drawer.** The guide steps follow the existing quick-start panel (Home page, "Quick start · Guide in progress"), but there's no component for them.
3. **No component yet** for any of these: an input field, a drawer, drawer tabs, a roster strip, a map surface, or tokens.

## Review and what changed

The UX Researcher and UX Architect desk-reviewed the page once, against views.md and the personas, with a contrast check where it was cheap.

**Fixed in Figma:**
- **Token labels:** every token now has its name under it (Location, Map editor, the sessions).
- **Location:** "See it as the party will" is now a Secondary button, so it has more contrast.
- **Session zero (GM):**
  - an "Add" control sits beside the field "Add to what we agree";
  - Maya's badge is "Here" (badges are only here, absent or GM-played, something asked, or can act now);
  - the map is dimmed, because tonight's task is the agreement.
- **Session (player):**
  - the planning tab says only "You can act again once you have rolled";
  - the left drawer links to "What we agreed at session zero";
  - the label and value rows no longer have gaps. Empty spacer frames had been 100 px tall, and are flattened.

**Left as they are, with the reason:**
- **World home's banner** stays as designed. This frame shows the state before a first campaign's minimum is met. Once it's met, views.md's "first missing thing" rule makes the banner the next thing, "Start a campaign".
- **Text size:** the reviewer read about 9–10 px from half-scale screenshots. The frames use the Redesign styles (Small 12 px, Body 13 px, and Caption 10 px for labels only), and the look is fixed. A minimum size or contrast change is a design-system question for Loren, not a journey-page change.
- **The guide tab first in session zero:** this follows "Which tab is shown first" in quick-start-guides.md (a step is waiting and nothing is asked of the GM).
- **The fog's hard edge:** a placeholder for what a token sees. The real edge comes from the map's structure and lighting.
- **Reopening the guide:** "Hide guide" collapses the drawer to the panel icon in the top bar. That collapsed state isn't drawn yet.

**Loren's answers (2026-12-21):**
1. **Map scale:** "squares are irrelevant, scale is determined by taking a measurement on a map level that corresponds to the space a token should take up (5 ft)". In Figma:
   - the grid squares are removed from every map on the page;
   - Location's scale reads "one token's space = 5 ft (measured)";
   - the Map editor shows the measurement: drag across the space one token takes up, then say what it is in the system's distance.
   - use-cases.md (GP2), views.md (Location) and quick-start-guides.md now say the same.
2. **Text size:** "10px is too small, 12px min". In Figma:
   - the design system's Caption style is raised from 10/14 to 12/16;
   - the Chip label text is raised from 11 to 12 px;
   - nothing on the spine page is under 12 px.
   - Because the style and the component are shared, the older pages' captions and chips are 12 px now too.
   - design-principles.md (rule 18 and the checklist) and visual-design.md record the minimum.

## Page 2: Journey: Make a system of my own

**Accepted by Loren, 2026-12-22 ("go").** The coordinator's picks on the two questions stand as defaults, open to Loren's revision:
1. Advancement starts with the designer choosing how advancement works. "Award a currency, then spend it" is one option among others (milestones raise a level, advance what you use, describe my own), not the only model. This is drawn on the Advancement frame.
2. The three noted details wait for a later pass (deferred, below).

Page: https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust?node-id=3057-1358 (flow starts at New system, 3057:1362). Built 2026-12-22 after Loren's "looks good,proceed" on the spine page. Same rules as the spine: a new page only, the design system only, 12 px minimum, guide in the right drawer ("Make a system of my own", five steps).

| # | Frame | Id | Shows |
|---|---|---|---|
| 1 | New system | 3057:1362 | Name; start from scratch (the platform's own concepts only) or a copy of a shared system; "Create system" |
| 2 | Domain model · Character | 3057:1450 | Kinds on the left (platform kinds marked); the character's data; what happens to a character (events; platform events marked, rule counts); next: how characters advance |
| 3 | Advancement | 3057:1649 | What can advance and how (an example currency, Insight, and costs); milestones and objectives in a campaign award into it |
| 4 | Rule · Harm past Nerve | 3057:1767 | Reacts to an event; the rule text in the old app's script-editor style; values in scope; what players see; "Prove it" |
| 5 | Rule examples | 3057:1883 | Failing example first, with expected and got; "See it in a session" disabled until every example passes |
| 6 | System overview | 3057:2003 | Rules with no example first; kind, event, rule, example state |
| 7 | Domain model · system in play | 3057:2130 | The SD9 notice: where a change goes live at once (no players present) and where the GM chooses now or next session |

Prototype links: Create system → Domain model; "How characters advance" → Advancement; "Write a rule" → Rule; "Prove it" → Rule examples; "Back to the rule" → Rule; overview's "Add an example" → Rule examples.

Example content (Saltwater, Resolve, Nerve, Omens, Insight) is a designer's own system, not a mechanic the platform assumes.

Gaps in the design system (as on the spine): no input, list-row, code-block, toggle or disabled-button components; the disabled "See it in a session" is a Secondary button at 50% opacity.

Review (UX Researcher and UX Architect, one sonnet agent, from the page description and two screenshots, against the system designer persona, the SD use cases and views.md):
- **Fixed:**
  - Rule shows the rule in plain words (when / if / then), with the script view only on request.
  - Rule examples' failure is now a real one: Resolve 4, Nerve 2, harm 2, expected 3, got 4, because the rule reads "more than". Every example now states its starting Resolve.
  - The guide drops "Continue" and "Done" wherever the page already offers the next action. Rule examples and System overview say what's left (1 failing example, 1 rule with no example).
  - The system-in-play frame has no first-run guide, and the notice has no extra button.
  - Character is marked as a platform kind, as New system says. "Stand-in" is replaced by "including the ones the GM places".
  - Advancement says award-then-spend is the designer's choice and Insight is their own data.
  - System overview's event with no rule offers "Write a rule".
- **Deferred to a later pass (Loren's "go", 2026-12-22):**
  - Advancement's add and edit controls.
  - Overview column headers, ordering failing rules first, all events listed, and rows opening the Rule.
  - Domain model's related kinds shown as links, and event rows expanding to who takes part and what they carry, with "Open rule".

## Page 3: Journey: After the session

**Accepted by Loren, 2026-12-22 ("very good, now \"at the table\"").** The two questions are settled as drawn:
1. Each player's version is the shared recap plus what only their character knew (GA6, Loren's earlier confirmation).
2. The example data stands: Maya plays Wren Ashdown, Jonas plays Ilse, Sam plays Tobin Reed.

Page: https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust?node-id=3061-1613. Flows start at Recap (the GM) and Recap (player). Built 2026-12-22 after Loren's "go". The same rules apply:
- a new page only, built from the design system only;
- 12 px minimum text;
- guides in the right drawer: "Wrap up tonight" and "Prepare for where the party is heading".

The old app has no recap or session plan. The objectives on Campaign home settle as in its story screen: Succeeded or Failed, with the reward or penalty.

| # | Frame | Id | Shows |
|---|---|---|---|
| 1 | Recap · Session 4 | 3076:1053 | Tonight's log on the left, in the order it happened, with GM-only entries marked. The draft, written from the log, with what was left out named. Each player's version. My note. "Share the recap" |
| 2 | Recap (player) · Maya | 3061:1758 | The shared recap, and Maya's own version to revise (the GM sees it, the other players don't). No secrets, no other player's version |
| 3 | Consequences | 3061:1806 | Changes proposed from the log, each with its source, for this campaign's world only: apply or dismiss |
| 4 | Campaign home · after Session 4 | 3061:1917 | Where the party stopped. Open objectives, with Succeeded or Failed. What they've discovered, milestones, what they set in motion. "Plan the next session" |
| 5 | Session plan · Session 5 | 3061:2035 | Likely scenes, proposed from the objectives and discoveries, each with its location and characters, and its warning and fix ("Add its map", "Set up the encounter"). Open objectives and my notes beside them |

Prototype links:
- "Share the recap" → Consequences;
- "Apply" → Campaign home;
- "Plan the next session" → Session plan;
- "Back to the story" → Campaign home.

The prep guide's step 3 ("Get those scenes ready") happens in each scene's Location or Discovery, which are already drawn on the spine page.

Review (UX Researcher and UX Architect, one sonnet agent, from five screenshots, against the GM and player personas, GA1, GA2, GA5–GA7, GP17–GP19, GR9, views.md and the two guides). All eight findings were fixed:
1. **Roll visibility:** Wren's tide-mark reading came from a roll seen only by her player and the GM. It is now left out of the shared recap and appears only in Maya's version, marked "Only in your version".
2. **Players' versions before sharing:** each is shown as a preview (the shared recap plus what only that character knew). Players add to theirs after sharing.
3. **Characters, not players, act:** the log and the recap name characters (Wren Ashdown, Ilse, Tobin Reed). Version rows read "Character · player". The new names follow the spine page: Wren Ashdown and Jonas · Ilse. Maya playing Wren and Sam playing Tobin Reed are this page's assumption.
4. **Log copy:** "Select an outcome to correct it". "Seen by Maya (Wren) and you", not "the GM". No use-case ids on screen.
5. **Optional guide steps:** shown as skipped, not done, and the count no longer includes them.
6. **Consequences:**
   - each change says what changes, with before and after;
   - applied changes offer "Undo";
   - "Apply" no longer leaves the view, and Campaign home opens only once none are left.
7. **Campaign home:**
   - each open objective shows what Succeeded and Failed give;
   - the milestone shows what it awarded.
8. **Session plan:** each scene says why it was proposed ("from: …") and can be removed.

## Page 4: Journey: At the table

**Accepted by Loren, 2026-12-22 ("go").** The coordinator's picks on the two questions stand as defaults, open to Loren's revision:
1. The GM can play a round before everyone is ready. It's an override with a confirm, "Play now anyway…", which says who will do nothing this round. It is drawn on the Encounter frame.
2. The roster shows exceptions only, with no "Here" badge.

Page: https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust?node-id=3064-1358 (flow starts at Open tonight's session, 3064:1362). Built 2026-12-22 after Loren's "very good, now "at the table"". Same rules as before.
- **Layout:** each frame is Session (GM). The map fills the middle, on its background. The left drawer holds the GM panel, or the selected character's or outcome's context. The right drawer has two tabs, Planning and Guide, and the guide tab holds the task's step strip. The roster floats on the map with badges only.
- **Based on the old app's play screen** (legacy/apps/web/app/(play)/play):
  - rounds where each side plans and the round plays out when everyone is ready ("Ready" and "Still planning");
  - its improvisation choices;
  - "End encounter".
- **Dice:** players roll their own dice. The GM sees one result line per player, never dice. Visibility is only blind, or seen by the player and the GM.

| # | Frame | Id | Shows |
|---|---|---|---|
| 1 | Open tonight's session | 3064:1362 | Strip "Start". Where they left off; the recap shown to the table; Sam is absent, so Tobin Reed is offered as GM-played, and starting confirms it |
| 2 | Set the scene | 3064:1446 | Strip: where, then reveal. A planned scene (the bell tower); "Reveal to the party" |
| 3 | Ask for a roll | 3064:1531 | Strip: who, then what (from a Saltwater rule), and who sees the result (seen by the player and me, or blind). The GM panel's roll results: one line per player, with "Why" |
| 4 | Outcome explained | 3064:1636 | The left drawer shows the rule, the roll and the sources. "Correct" adds to the log, never rewriting it |
| 5 | Improvise | 3064:1734 | Strip: what, then where. The old app's five choices; placing an area with what they're told happens |
| 6 | Encounter · round 2 | 3064:1830 | My side in the left drawer, each with what it plans. Planning shows the system's order of play, round readiness, "Play the round" and "End encounter". Roster badges show who's ready |
| 7 | Aftermath | 3064:1933 | Who's down, who's hurt, what was won or lost; "Back to the story" |
| 8 | Reward progress | 3064:2016 | Strip: the milestone or objective, then confirm. Each character's award from the system's advancement |
| 9 | A roster member's view | 3064:2112 | Clicking Wren in the roster opens her view in the left drawer: what she sees, and what's asked of her. "Back to the GM panel" |
| 10 | Ultrawide check (2560) | 3064:22xx | The map takes the extra width; the drawers keep their size |

Prototype links:
- Start → Set the scene
- Reveal → Ask for a roll
- Why → Outcome explained → Back
- End encounter → Aftermath
- Back to the story → Reward progress
- Roster view → GM panel

Gaps in the design system:
- no tabs, roster, token or step-strip components (the step strip is a row of chips);
- token name labels on the map are not drawn on this page.

Review (UX Researcher and UX Architect, one sonnet agent, from four screenshots and the page description, against the GM persona, GR1–GR18, Session (GM) and the at-the-table strips). All eight findings were fixed:
1. **Open tonight's session:** the log is empty and "End session" is hidden until the session starts.
2. **Encounter count:** the round counts every character and my side ("6 of 9 ready").
3. **"Play the round":** it is disabled ("Plays when everyone is ready"), as in the old app.
4. **"Who I act for":** this list includes GM-played Tobin Reed as well as my side. Tonight's log and roll results stay in the GM panel.
5. **Planning actions:** Planning has the actions themselves ("Ask for a roll", "Improvise", "Start an encounter", "Reward progress"). The strips only walk the GM through them.
6. **Ask for a roll, once sent:** the request shows as sent and can't be sent twice. Results show only the outcome ("succeeds"), and the roll itself appears only in the explanation (GR8).
7. **Roster:** it is docked in the top bar, off the map, with six players. Each shows at most one badge, and only for exceptions (absent, GM-played, asked to roll, ready or still planning), never "Here".
8. **A roster member's view:** the main map shows what Wren sees ("Viewing as Wren Ashdown", with what she can't see dimmed). The drawer keeps who she is and what's asked of her.

The three added players (Bram Holt, Odile, Kestrel) make the party of six that GR2 describes. Their players aren't named.

## Page 5: Journey: Player

Page: https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust?node-id=3067-1589. Flows start at Home with the session started (weekly) and at Joining late. Built 2026-12-22 after Loren's "go". Same rules as before.

Session (player) layout:
- the map as the character sees it, with what they can't see dimmed;
- the left drawer is my character, with what the system says matters most first;
- the right drawer has Planning and Guide.

It is based on the old app's player screen: the 3D dice, the roll prompt with its source named, the character sheet, and the journal on the character.

| # | Frame | Id | Shows |
|---|---|---|---|
| 1 | Home · session started | 3067:1593 | "Your GM has started the session" with Join (one step); last time's recap |
| 2 | Session (player) · you can act | 3067:1634 | Wren's sight. Her character: Resolve and Nerve first, what she carries, omens. Planning: only valid actions, each saying what it needs and how it works, with a suggested chain |
| 3 | Asked to roll | 3067:1721 | The request first in planning, kept until answered, with its source named and "Seen by you and your GM". The player's own 3D dice on the map |
| 4 | Blind roll | 3067:1795 | "This is a blind roll for GM's eyes only". The player still rolls |
| 5 | Why it happened | 3067:1870 | The left drawer: the rule, what happened, and the change now (Resolve 4 → 3) |
| 6 | Take my advancement | 3067:1952 | Strip: choose, then confirm. The award and the balance; choices from the system's advancement, with what's unaffordable shown |
| 7 | Journal · Wren Ashdown | 3067:2037 | Discoveries (recorded when revealed, with my note), my recap versions, my own entries; "Write an entry" |
| 8 | Joining late | 3067:2102 | Sam takes Tobin Reed from the GM at once. What's asked of Tobin is handed over. "Since you last played" catch-up |
| 9 | Reconnected | 3067:2179 | "You're back where you were. Nothing asked of you was lost." |
| 10 | Ultrawide check (2560) | 3067:22xx | The map takes the extra width |

Prototype links: Join → Session; Roll → Why it happened → Back to my character.

Gaps in the design system:
- no dice, fog or sight components (the dice are drawn shapes, and the sight is a dimmed overlay);
- no journal-entry component.

Review (UX Researcher and UX Architect, one sonnet agent, from four screenshots and the page description, against the player personas, PW1–PW14, PL1–PL3, Session (player) and the player strips):
- **Fixed:**
  1. **Moving:** my token is ringed and labelled ("Wren (you)"), with "Drag your token to move: the path and what it costs show as you drag" (PW7). "You can act now" says why.
  2. **Sight:** what the character can't see is opaque, not faintly dimmed. Only her sight is visible (PW2).
  3. **Action wording:**
     - "Climb" no longer reveals the stair's harm, only "You'll be asked to roll (Saltwater: Climbing under pressure)";
     - the suggested chain reads "Light the lantern first: you'll see the stair when you climb".
  4. **Roll requests:** they say what is rolled ("one die, as Saltwater's rule asks") and who sees it. The blind request adds "Neither the dice nor the result are shown to you".
  5. **Journal:**
     - the recap entry shows its opening line, with my addition beneath it and "Open recap" (editing stays in Recap (player));
     - each entry has its own "Add a note" or "Edit".
  6. **Joining late, Tobin's own data:** Tobin has his own values, items, omens and discovery.
  7. **Joining late, the catch-up:**
     - the handover comes first, with "Seen by you and your GM";
     - the catch-up covers only what Tobin saw or was told, links the recap, and ends with "Hide catch-up".
- **Left as it is, for Loren:**
  8. **Why it happened:** it still opens in the left drawer, as an outcome does for the GM (GR8), and says it opened from Resolve. For a blind roll it shows only what the character noticed. The reviewer suggested an expandable line under Resolve instead.

## All five pages approved

Loren, 2026-12-22: "pages are approved, go". The player page's two questions take the coordinator's defaults, open to Loren's revision:
1. "Why it happened" is a line that expands under the value that changed, so the character stays in view. This is drawn on frame 3067:1870.
2. A late joiner sees what's asked of them first, then the catch-up. This is drawn, and views.md is updated to match.

Figma's journey pages are the source of truth for UI/UX again. AGENTS.md, visual-design.md, working-agreement.md and BACKLOG W record it.

**Archived (proposal step 1, done 2026-12-22):**
- The page order is now the five journey pages, then "Design system" (formerly Setup), then "Archive · Home", "Archive · Systems", "Archive · Worlds", "Archive · Campaigns" and "Archive · Missing".
- Their frames are untouched and nothing was deleted.
- Undo: rename and reorder the pages.

## Proposal: archive the old pages, then Figma is the source of truth again

These are proposals only. Nothing changes in Figma or in the repository until Loren approves.

**1. Archive the old inventory pages, without deleting anything.**
- Rename the old pages to "Archive · Home", "Archive · Systems", "Archive · Worlds", "Archive · Campaigns" and "Archive · Missing", and move them after the journey pages.
- Their frames stay exactly as they are, for reference and for the old app's importer (F8).
- Setup stays where it is: it holds the design system (variables, text styles, Button, Chip, icons), which every journey page uses. Rename it to "Design system".
- Undo: rename the pages back and move them to the top.

**2. Close the design-system gaps the journey pages found, before any code.**
- These parts are drawn by hand on the pages, and become components on the design-system page:
  - top bar with switcher;
  - guide drawer and step strip;
  - drawer tabs;
  - input field;
  - list row;
  - roster member;
  - map token with name label;
  - sight and fog;
  - 3D dice;
  - journal entry;
  - disabled button.
- Then swap the journey pages' hand-drawn parts for instances.

**3. Then make Figma the source of truth again, once Loren approves all five journey pages.**
- Update AGENTS.md, docs/visual-design.md and BACKLOG item W, closing step 9 and recording the approval. Figma becomes the source of truth for layout, navigation and screens, organized by journey pages, as well as its aesthetic.
- Carry forward the deferred details: Advancement's editing controls; System overview's headers and ordering; Domain model's links and event rows.
- Item 10 (every UI/UX choice reviewed with agents) continues for each new page or change.
- Code starts only after that, slice by slice, from the approved journey pages.

## Components (proposal step 2, 2026-12-22)

On the "Design system" page, section "Components · journeys (2026-12-22)", in the design system's variables and text styles:
- **Top bar / Desktop:** Context and Initials.
- **Guide step:** Done, Current, Todo and Skipped; Label and Number.
- **Drawer tab:** Active and Inactive.
- **Input:** Default and Focus; Label and Value.
- **List row.**
- **Roster member:** Default and Selected; Name, Initial and a Badge chip.
- **Map token:** Default, Me and Selected; Name.
- **Sight overlay:** a placeholder gradient.
- **Die (3D, player's roll).**
- **Journal entry:** Discovery, Recap and My entry.
- **Button · disabled.**

**Swapped into the journey pages:**
- top bars without extra parts: 26;
- guide steps: 131;
- drawer tabs: 36;
- roster members: 60;
- journal entries: 3.

**Two frames rebuilt:** the swap matched two whole frames by name ("Recap · Session 4" and "Discovery · The bell's ledger") and replaced them.
- Discovery is rebuilt from its original build script, now 3075:806.
- Recap is rebuilt with its review fixes, now 3076:1053.
- Their prototype links are restored, and no link on the spine page points at a missing frame.

**Still hand-drawn, to swap later:**
- session top bars, which carry a state chip, the roster and "End session" (the top bar component has no slot for these);
- inputs, list rows, map tokens, sight and dice inside frames;
- disabled buttons, which are still opacity overrides.

## Finishing the swaps (2026-12-22)

Loren chose "Finish the swaps first" on the card "What comes next: finish the component swaps, or lift the code freeze?". Loren, 2026-12-22, on the two rebuilt frames: "recap and discovery look fine".

**Before swapping:**
- I saved a Figma version: "Before finishing component swaps (2026-12-22)".
- This time the swaps matched parts by type and structure inside frames, never whole frames by name.
- Frame counts and prototype links were checked on each page before and after. The counts are unchanged and no link is broken.

**New and changed components** (Design system page, section 3072:2250):
- **Top bar / Session (3077:4000):** Context, Initials, Show roster, Show End session and Show search. A State chip and six roster members are overridden per frame, and unused members are hidden.
- **Input:** fills its width and wraps. A new Multi-line variant (3079:4566) is for long values.
- **Die:** now shows a face. Settled shows four pips; Rolling shows three pips, blurred.

**Swapped:**
- **Top bars:** 22 session and other top bars. The state chip, roster, End session or Done, search and avatar are carried over, along with the prototype links on their buttons.
- **Tokens:** 65 tokens, each keeping its color. Tokens named "me" use the Me variant.
- **On the player page:** 8 sight overlays and 2 dice.
- **Disabled buttons:** 3.
- **Inputs:** 6, on the spine page.

**Fixed after a quick visual check** (one read-only reviewer, 6 findings):
- The dice were blank boxes; they now have faces.
- "Asked to roll" showed two dice while its card says "You roll one die"; it now shows one.
- The roster member's view dimmed the whole map, with Wren's token under the dim. It now uses the sight overlay, and Wren's token sits above it as "Me".
- The "Wren (you)" label is moved above her token in all eight player maps.
- The map editor's slider label "bright" was clipped; it now fits.

**Left as they are, for Loren:**
- The GM-alone session's fog is a hard-edged half of the map. It was drawn that way and is not a swap artefact.
- The disabled "Sent: 1 of 2 answered" button carries status at low contrast. A status line beside an enabled or absent button may read better.

**Still hand-drawn:** list rows. They carry an avatar, a title and subtitle, and trailing actions or chips, and the List row component (label and meta) would lose these. They need a list row with an avatar and a trailing slot.

## Proposed: the first code slice (for Loren's approval; code stays frozen until then)

**The outcome:** a GM signs in with no world, creates a world on a shared system, and lands on World home. World home shows what is missing first. The guide in the right drawer shows where they are in "From nothing to your first session". This is the spine's steps 1 and 2 up to the first missing thing: frames 0 (Home · first run), 1 (New world) and 2 (World home) on page 1.

**Views:**
1. **Home · first run.** A welcome, one line on what a world is, and "Create a world".
2. **New world.** The name, then "Played on": the shared systems as cards with one line each.
3. **World home.** The first missing thing first, then tiles for locations, characters and creatures, character creation, items and discoveries, each with a count and what's missing.
4. **The right-drawer guide**, on every view. Its steps are done, current, to do or skipped, worked out from the data. It can be hidden.

**Every tier:**
- **domain:** a world names its system.
- **db:** the world's system.
- **api:** the world routes return the system and what's missing.
- **web:** the three views and the guide, in `apps/web`, using `packages/ui`.

Today no world records which system it uses (use-cases.md, the spine, step 1). This slice adds that record, as GP1.

**Figma components mapped to code** (`packages/ui`, extended rather than replaced):

| Figma component | Code |
|---|---|
| Top bar / Desktop and / Session | Shell's top bar (the session variant is not needed in this slice) |
| Guide step and the right-drawer guide | a new Guide drawer in `packages/ui` |
| Drawer tab | the drawer's tabs |
| Button and Button · disabled | Button, with a disabled state |
| Chip | Chip |
| Input | Form's field |
| List row and the tiles | Lists |

The Ember & Brass colors and type styles map to `theme.css` and `tokens.ts`.

**Acceptance criteria** (from the spine guide, GP1, GP22 and the design rules):
1. A GM with no world sees Home · first run, and the guide is on "A system to play".
2. **New world:**
   - lists the platform's shared systems as cards with one line each (today Turn of the Century);
   - "Create world" is disabled until there is a name and a system;
   - the created world records its system.
3. **World home:**
   - names the first missing thing first, with one action (for a new world: no locations yet, "Add a location");
   - shows the tiles with counts and what's missing;
   - in the guide, "A system to play" is done and "Build the world" is current.
4. The guide's progress comes from the data, not from clicks. Hiding the guide keeps it hidden on the next view.
5. **Design rules:**
   - domain words only;
   - no mechanic the system doesn't define;
   - no text under 12 px;
   - laid out at 1920 × 1080, and checked at 2560 × 1080;
   - matches frames 0–2 in Figma.
6. World creation behaves as in the old app (`legacy/apps/web`), unless Loren approves a difference.

**Verification:**
- unit tests for the guide's progress;
- API tests for creating a world with a system and for what's missing;
- a Playwright journey from Home to New world to World home, at both sizes;
- a visual comparison with Figma frames 0–2;
- one independent UX check.

Release readiness means `pnpm test`, `pnpm typecheck` and `pnpm build` pass. Deploying is separate.

**Not in this slice:**
- Location, the map editor and placing a character (slice 2);
- character creation, the campaign, the table and the session;
- importing old data (F8).

**To confirm with Loren:**
1. Lift the freeze for this slice only.
2. The slice boundary: does it end at World home, or include adding the first location?
3. Is Turn of the Century the only shared-system card for now?

## Slice W1: Loren's approvals and matching the Figma frames (2026-12-22)

Loren, 2026-12-22, "approved" two things:
- **Creating a world:** it asks for a name and a system on its own page, then lands on World home. The old app used a name-and-description form on the dashboard.
- **The guide's temporary stand-ins:**
  - a map counts as lighting done;
  - creatures count as "who lives there";
  - professions count as character creation.

  Each stand-in is replaced once its real feature exists.

Loren chose "Use my signed-in browser pane" for the walkthrough, so no test sign-in is added.

**Matching the frames** (branch `slice/w1-world-home`):
- **The top bar** now has the context switcher from the "Top bar / Desktop" component. It names the world you're in and opens All worlds to switch. Search is left out, because the app has no search yet and a control that does nothing would mislead.
- **World home** is laid out on its own, as frame 2 shows it, without the world's side navigation and its Rename and Versions header. Every other world page keeps both, one click away through any tile. The frame doesn't show where Rename and Versions go on World home itself.

## Proposed: slice W2, a location with its map and scale (2026-12-22; for Loren, before any code)

**The outcome:** from World home, a GM adds the world's first location, gives it a map, sets the map's scale by measuring one token's space, and lands on Location. Location is frame 3 (and 3b at 2560) on page 1: the map fills the screen, with its header and scale, and a notice says the map has no lighting yet, with "Add illumination". World home and the guide then show "A location and its map" as done.

**Where it starts.** Most of the pieces already exist in the new app from F4a–F4c, built on the old app's editor:
- locations, with levels inside them;
- uploading a level's map image;
- the scale circle, so many feet across over something on the map (5 ft unless changed);
- measuring in feet by dragging;
- lights.

What doesn't exist is the journey's shape. Today a location is a form page, with its levels as a list. W2 keeps the existing data and routes, and builds the views around them.

**Views:**
1. **Add a location** (from World home's "Add a location" and the guide's Continue). It asks for a name and the map image, uploaded as the background layer first; most maps start from one. Creating it makes the location and its first level in one step, then opens the scale step.
2. **Set the scale.** The map with the scale circle on it: drag or resize the circle over the space one token takes up, and say what that is in the system's distance (5 ft). Then measuring by dragging, as today. "Done" goes to Location.
3. **Location (frames 3 and 3b).** The map fills the view, drawn as it is today, with a header showing the name and "one token's space = 5 ft (measured)". The notice "This map has no lighting yet, so every token sees all of it" carries "Add illumination". The level's page and everything already on it stay one click away.
4. **The guide and World home.** "A location and its map" is done once a location has a map and a scale. The next missing thing follows: "Add illumination" for now, then "Who and what lives there".
5. **Leftovers from W1 on these views:** the 48 px page margins from Figma, on World home, New world and Location only. The app-wide 28 px margin stays until Loren asks.

**Ends here** (to keep it one slice):
- **"Add illumination"** opens today's level page until W3.
- **W3, the map editor (frame 4):**
  - the old app's layers panel, top first, each with show or hide, docked on the left;
  - opened on the Lighting layer: global illumination from dark to bright, and light sources;
  - replaces the W1 stand-in "a map counts as lighting done".
- **Later:**
  - generating a map from a description (the old app had it; the new app has no image generation yet, so it needs its own slice and a choice of provider);
  - "Place a character or creature" and "See it as the party will" (Location's other two actions) are shown only once they work.

**Every tier:**
- **domain:** the spine's "location and its map" fact counts a map only when it has a scale.
- **api:** World home's facts and `unmapped` follow that rule.
- **The location and its level** are created through the existing routes, in one action.
- **web:** the three views, in `apps/web`.

No migration is expected, because the level already holds its map, scale and lights.

**Acceptance criteria:**
1. From World home, "Add a location" leads to a name and a map upload. Create stays disabled until both are given, and says what it waits for.
2. After the upload, the scale step opens. Done stays disabled until the circle is set.
3. Location shows the map filling the view, the scale line, and the "no lighting yet" notice with "Add illumination".
4. Back on World home, the tiles show 1 location with a map. The guide shows "A location and its map" as done, and the next missing thing comes first.
5. **Old app as the spec:** the location, its map and its scale behave as in the old app (the location page's map view, and its Map and Background layers). Loren approves any difference.
6. **Design rules, as in W1:**
   - domain words only;
   - nothing under 12 px;
   - laid out at 1920 × 1080 and checked at 2560 × 1080;
   - matches frames 3 and 3b.

**Verification, as in W1:**
- unit and API tests;
- a walkthrough in Loren's signed-in browser pane at both sizes, adding one location with a map only to "W1 walkthrough test world";
- screenshots beside Figma frames 3 and 3b in `docs/evidence/w2/`;
- one independent UX check;
- typecheck, the dependency check, tests and build.

The slice is built on `slice/w2-location`, off `main`, and isn't merged without Loren.

**To confirm with Loren:**
1. Lift the freeze for W2.
2. W2 ends at Location, with lighting as W3.
3. Map generation waits for its own slice.

## Proposed: slice W3, add illumination in the map editor (2026-12-22; for Loren, before any code)

**The outcome:** on Location, "Add illumination" opens the map editor, which is frame 4 on page 1, already on the Lighting layer. There the GM:
- sets the map's overall light, from dark to bright;
- places light sources by clicking the map;
- changes each one's range, direction, spread, falloff and flicker, and switches it on or off;
- clicks Done to go back to Location.

Once a light is on the map, Location's notice is gone. World home and the guide show "Add illumination" as done, and "Who and what lives there" comes next.

**What's built:**
1. **The map editor** (`/worlds/<w>/maps/levels/<id>/edit`):
   - **Map:** it fills the screen over its background, panning and zooming as Location does (rule 9). The old map's right-button pan is kept, because the left button places and moves lights.
   - **Header:** a header card with the location's name, its scale chip, a "← Location" link and Done.
   - **Layers panel:** the old app's panel, docked on the left (the guide is in the right drawer). It lists the layers top first, as the old app does, each with show or hide, and opens on Lighting.
   - **The other layers in W3:** they're listed and can be shown or hidden. Their editors say "Edited on the level page for now", with a link there. They aren't rebuilt in this slice.
2. **The Lighting layer**, as in the old app (`LightingEditor.tsx`):
   - **Overall light:** the "Global illumination" slider, from dark to bright, shown live on the map and saved when you let go.
   - **The tool for new lights:**
     - point or directional;
     - range, in feet;
     - direction and spread, for directional lights only;
     - falloff, a slider from soft to sharp, for every light; the map follows it while it's dragged, and it's saved when it's let go (Loren, 2026-12-22: "include falloff in this slice");
     - flicker.
     "Click the map to place a light" uses these settings.
   - **On the map:** each light is drawn with its range and cone. Drag a light to move it; click it to select it and change it.
   - **The lights list:** each light with on or off, its name, and remove. Remove asks first, in the app's dialog.
3. **The notices:** Location's "Add illumination" and World home's "… has no lighting yet" open the map editor, not the level page.
4. **Pan and zoom:** the code shared with Location and Set the scale (`useMapView`, `ZoomControls`).

5. **How light behaves is the platform's** (Loren, 2026-12-22: "how is how a light behaves any different than how sound behaves, or movement, which are platform functions, right?"):
   - **Brightness at a spot,** from 0 to 1: the overall light, plus each light that's on and reaches the spot. A light is brightest at its center and fades smoothly to nothing at the edge of its range, with distance as the inverse square softly cut to 0 at the range (Loren, 2026-12-22: "can we try B instead?"), as steep as the light's falloff: 0 is soft, exactly A, (1 − t²)², a lantern; 8, the default, is B as Loren chose it, a lamp; 24 is sharp, a candle, and across a beam with (1 − t²)²; this replaced the old app's 80%-at-60% curve, which drew a band and a rim), and lights combine smoothly rather than being capped at full. No light has a hard edge, directional ones included (Loren, 2026-12-22: "no hard edges, even for directional lights … a flashlight beam attenuates across its width"):
     - a directional light fades with distance as a point light does;
     - it also fades across its width, brightest along its direction and down to nothing at the edge of its spread;
     - walls and closed doors block light, and the shadow's edge is softened when drawn (as backlog item 30 asks for hazards, blurring the wall clip a few pixels). This lives in `packages/engine/src/light.ts`, with tests.
   - **On the map:** the editor and the play map draw that brightness, so a light's range, its beam's sides and its wall shadows have no hard edge. The light's true range and spread still show as a faint outline when it's selected in the editor. Backlog item 30 (softer edges on hazard areas) is the same rule for effects; it stays its own item.
   - **What follows is the system's:** the platform makes no rule of dim light. With no system rule, any light above zero lets a token see, as today, so nothing changes in play. Each spot's brightness (the number, plus the system's own named bands if it defines them) is there for a system's rules to read. Defining those bands and rules is part of the later system designer work.

**New data: one field.** Lights gain `falloff`, 0 to 24, default 8 (Loren, 2026-12-22: "include falloff in this slice"); lights saved before it read as 8, so nothing needs migrating. Their other fields (kind, at, radius, angle, spread, color, flicker, on, name) and the level's illumination already exist in the API (F4c). The domain and API counting from W2 already treats a placed light as lighting done. The brightness in item 5 is the only engine change. Everything else is web, with tests for the editor's word and number helpers.

**Differences from the old app, for Loren:**
- **Kind names:** the new app calls a directional light a "cone". The editor says "directional", as the old app did.
- **Units:** range is in feet, where the old app used grid squares (scale is measured, not counted in squares).
- **Color:** each light has a color in the new app's data. The old editor had no color control, so W3 shows none and new lights use the default warm color.

**Ends here** (to keep it one slice):
- **The other 13 layers:** their editors in the map editor, one slice or more each later; the level page keeps them meanwhile.
- **"See it as the party will"** and the token's view of the lighting come in a later slice, with placing a character.
- **Sight and fog in play:** unchanged.

**Checks:** the same as W1 and W2:
- typecheck, the dependency check, tests and build;
- a walkthrough in your browser pane at 1920 and 2560, on Harbour Ward only, comparing the editor with frame 4;
- one independent UX check.

**Bounds:** 5 points of the 5-hour limit, starting from today's reading.

## Proposed: light effects (flicker), slice W3b (2026-12-22; a spec for review, not built)

**Loren's requirements (2026-12-22), in full:**

> okay, I'd like the following:
> * "flickering" refers generally to any effect that causes a light source to be anything other than a steady glow
> * different flickering types: brightness, temperature, on/off
> * on/off: the light randomly turns on and off, this should include a setting for indicating favor for either the on or off state, a setting for how rapidly the state should be toggled
> * brightness: generally translates into range, the light randomly increases and decreases in intensity, also with controls that govern frequency and duration of each change
> * temperature: the light randomly switches to a different, selectable color or temperature, again with controls over frequence and duration
> * light effects should be stackable, so I can have on/off combined with temperature, for example

In the editor "Flicker" names the whole section, since flickering means any effect that isn't a steady glow.

**What the old app does:** flicker is a yes/no on a light. Every 120 ms, each browser draws one random number for each flickering light. That number moves the light's range between 85% and 105% and its strength between 55% and 100%, together, so a flare reaches further and burns brighter. Each browser rolls its own numbers, so two players see different flicker. Flicker only changes the drawing: what tokens can see doesn't change. The new app stores the same yes/no and doesn't draw it yet.

**1. A light's effects:** a list, empty by default, of effects of three kinds, in Loren's words: on/off, brightness and temperature. Each kind has its own settings.
- **On/off:** the light goes out and comes back.
  - **Bias:** from "mostly off" to "mostly on", the share of the time it's on.
  - **Rate:** how often it changes, from once a minute to several times a second.
- **Brightness:** the light swells and dims.
  - **Amount:** how far it dims, as a share of its strength; its range shrinks with it. It never goes past the range the light is set to (decision 4), unlike the old app, which reached 105%.
  - **Frequency:** how often a new change starts.
  - **Duration:** how long each change takes to happen. It eases in, so there are no jumps.
- **Temperature:** the light switches to another color.
  - **Colors:** one or more, picked as colors or as temperatures: candle about 1,900 K, lamp about 2,700 K, daylight about 6,500 K.
  - **Frequency** and **duration**, as for brightness.

**How effects stack:**
- On/off gates everything: when any on/off effect is off, the light is off.
- Brightness effects multiply: two at 80% give 64%.
- Temperature effects move the light's own color to the picked colors. With more than one, the temperature effect last in the list wins. The order can be changed in the editor.
- A light switched off in the list, or by a script, stays off whatever its effects are doing.

**2. The same flicker for everyone:** an effect isn't random in each browser. It's a fixed timeline worked out from the light's id, the effect's place in the list and the time.
- **Which time:** in play, the run's clock, kept by the server. Each browser corrects its own clock by the difference it measures over the live link. In the editor and on Location, there's no run, so the time is the browser's own clock.
- **The result:** every player and the GM see the same flare at the same moment, and a replay shows it again exactly.
- **Needs checking:** I haven't found a server clock in the live link yet. If there isn't one, adding it is part of W3b.

**3. What tokens can see:** I propose that it changes. A light that's off reveals nothing, and a dimmer light reaches less far.
- **Sight:** uses the same timeline, sampled every 250 ms in play, so the server and every browser agree on the same steps.
- **Drawing:** smooth, at about 30 frames a second while anything flickers, and not at all when nothing does.
- **What "seeing" means:** unchanged. Any light above 0 still lets a token see, as before. Only "off", and a range that shrinks for the moment, change what's in sight.
- **Performance:** working sight out four times a second for each flickering light near tokens costs something. The light's area against the walls is cached, so only its reach changes. Drawing the soft light, a 192-cell raster per frame, could be heavy with many lights. If it is, I'd draw each light once and move and fade it each frame. I'd measure this with 10 flickering lights before shipping.

**4. In the editor:** the Flicker checkbox becomes a **Flicker** section on the light, holding its effects.
- **Add effect** picks the kind. Each effect is a row that opens to show its controls, with a remove button.
- The map plays the effects as you change them.
- A new effect starts with settings that look like the old app's flicker, so a GM gets a believable candle in one click.
- The keyboard and labels follow W3's rules.

**5. Data:** a light gets an `effects` list, and `flicker` goes.
- Lights saved with flicker on get one brightness effect that matches the old app: amount 45%, range 85 to 105%, a new change every 120 ms, and changes that happen at once.
- Lights with flicker off get an empty list.
- That change is made when a light is read, and written back the next time the light is saved, so no data is lost.
- Scripts that read `flicker` get "has any effect".
- The F8 importer maps the old app's flag the same way.

**6. Where it fits:** I suggest **W3b**, after W3 is merged. W3 is finished and checked, and this adds data, a shared clock and a change to sight in play.
- **Rough size:** a little larger than W3's lighting work.
  - The data and migration, and the timeline in the engine, with tests: small.
  - The run clock: small to medium, depending on what the live link already has.
  - Sight in play, on its 250 ms step: medium.
  - The Effects editor and its live preview: medium.
  - Drawing in play: small, but the play map draws no lighting yet (noted in W3). Showing flicker in play needs that first, so either W3b includes it or it waits for the play slice.

**Decisions (Loren, 2026-12-22: "agreed", to these four answers):**
1. **Flicker changes what tokens can see:** an off light reveals nothing, and a dim one reaches less far. Sight updates four times a second (every 250 ms) while the drawing stays smooth. The cost is measured with 10 flickering lights first.
2. **W3b also draws lighting on the play map,** so flicker shows in play.
3. **When temperature effects overlap, the last one in the list wins.** They can be reordered.
4. **A brightness effect only dims:** the range a light is set to is the most it ever reaches.

W3b is not started; it waits for Loren's go. The questions as they were asked:

**Questions for Loren:**
1. Should flicker change what tokens can see, with an off light revealing nothing and a dim light reaching less far, or only how the light looks?
2. Should the play map's lighting, which W3 doesn't draw yet, come into W3b so that flicker shows in play? Or should W3b cover the editor and Location only?
3. When several temperature effects overlap, should the last one in the list win, or should they mix?
4. Should a light's brightness effect be allowed to make it brighter than its set strength, or only dimmer? The old app went to 105% of the range.

## Replaced: system building, slices S1 onward (2026-12-22)

**Replaced the same day** by "Proposed: system building through the designer's journeys" below. Loren, 2026-12-22: "you've lost sight of the journey-based focus, what does a system designer need to be able to do, how would they do it, I'd suggest answering that first then implementing thin vertical slices through those user journeys". These slices followed the bundle's parts, not what a designer does. Kept for its inventory of what exists and gets reused.


Loren, 2026-12-22: "i'd like to pivot to system building". The code freeze stays on until Loren says "go" for a slice. The source is the approved page "Journey: Make a system of my own" (Figma node 3057-1358, page 2 above), the SD use cases in docs/use-cases.md, the "Make a system of my own" guide in docs/quick-start-guides.md and docs/views.md. How systems are written is already settled (Loren: "A and a little bit of C"): typed kinds and sentence rules, plus C's event-storm overview and given/when/then examples.

**One foundation:** the designer writes a **bundle**, the format Turn of the Century already uses (`packages/engine/src/system/turn-of-the-century-v1.json`), not a new format. Every slice reads and writes parts of a stored bundle, and every save goes through the existing whole-bundle checks (`validate.ts`, `loadSystem`). A save that fails is refused, naming where. The platform keeps possession and geometry; the system keeps its rules and its words.

**What exists and gets reused:**
- **Engine:** the bundle format, the safe expression parser (`expr.ts`), the whole-bundle checks (`validate.ts`), the interpreter and its specs runner (given/when/then), all from SYS (done on main).
- **API:** `/systems` lists the shared systems (W1, `SHARED_SYSTEMS`, Turn of the Century only); a world records its `systemId`; `system.ts` loads one bundle at start for every world.
- **Web:** New world's "Played on" system cards (W1); the right-drawer guide (W1, `spine.ts`); U1's design-system primitives.
- **Old app:** it has no system designer, so there is nothing to match there. Its `ScriptEditor.tsx` is the style Figma's Rule frame follows for the script view (S4).
- **Still hard-coded outside the bundle:** damage types, duration units, modifier targets, new-effect defaults, the attribute lists in contracts and domain, and the 5 ft token space. Each moves into the bundle in the slice where the designer first edits it (marked below).

### The slices, in order

| Slice | Figma frame | Use cases | What the designer can do when it's done | Bundle |
|---|---|---|---|---|
| **S1** | 1 New system, 2 Domain model (read only) | SD1, SD15 | Make a system from scratch or as an independent copy of Turn of the Century, see it in "My systems", and land on its domain model: its kinds, the character's data, and the events that happen to each kind, platform ones marked | creates and stores a whole bundle; reads `kinds`, `events`, `lists` |
| **S2** | 2 Domain model (editing) | SD2, SD11 | Add and change kinds, their typed fields and their lists. Events belong to the kind they happen to and name the others as participants (an owning-role marker per event; the SD2 design note). Platform kinds and events can't be removed | writes `kinds`, `lists`, `events`. **Moves in:** damage types, duration units and modifier targets become the system's lists. **Later pass (page 2):** related kinds as links; event rows expand to who takes part and what they carry, with "Open rule" |
| **S3** | Domain model, a "Distances" part | SD2 | The system declares imperial or metric; its distances are predefined from it and shown on Lists; it sets one token's space (Turn of the Century: imperial, 5 ft); worlds on it use that unit for everything (Loren, 2026-12-23, 01:25 UTC; no grids) | writes `moving` (it already has `feetPer`) and a new `space`. **Moves in:** the 5 ft token space, today fixed (W2, Loren: "agreed") |
| **S4** | 4 Rule | SD3, SD7 | Write a rule that reacts to an event, in plain words (when, if, then), with the script view on request; see the values in scope and what players see. Actions carry their requirements and explanation | writes `rules` (when, inputs, where, let, if, then, else), `formulas`, `dice`; the parser and checks answer as you type |
| **S5** | 5 Rule examples | SD4 | Give a rule given/when/then examples. The failing one comes first, with what was expected and what came out. "See it in a session" stays disabled until all pass | writes `specs`; runs them with the existing specs runner |
| **S6** | 3 Advancement | SD8 | Choose how characters advance (award a currency and spend it, milestones raise a level, advance what you use, or describe my own), and what can advance. Campaigns' milestones and objectives award into it | writes `progression` (today a placeholder). **Later pass (page 2):** Advancement's add and edit controls belong here |
| **S7** | 6 System overview | SD5 | See every event and the rules that react to it, with rules that have no example first and events with no rule offering "Write a rule" | reads the whole bundle. **Later pass (page 2):** column headers, failing rules first, every event listed, rows open the Rule |
| **S8** | 7 System in play | SD6, SD9, SD1 "share" | Share a system so other GMs can pick it in New world; a world plays on its own system; try a rule in a session; a change to a system in use shows the SD9 notice (live at once with no players present, or the GM chooses now or next session) | the API loads each world's bundle, not one for all. **Moves in:** the attribute lists in contracts and domain come from the world's system. New-effect defaults move in with effects |

Out of all of these: modules on a parent system (SD12–SD14, later), import and export (SD10, later), house rules as a world overlay.

### S1 in detail: New system, landing on its domain model

**The outcome:** a signed-in user makes a system, from scratch or as a copy of Turn of the Century, and lands on its domain model. They see what they have and what to define first. The guide in the right drawer ("Make a system of my own", five steps) shows step 1 done.

**What the designer sees and does:**
1. **Entry points.** "My systems" (a new list, under Setup or beside Worlds; open question 2) shows their systems and "New system". With none, it shows one line on what a system is and "New system". The spine's step 1, "A system to play", also links here.
2. **New system** (frame 1): a name, then a choice of how to start:
   - **From scratch:** the platform's own concepts only (character, creature, item, area, knowable; dice thrown, clock advanced, token moved, area entered, came into view, came to know), and no rules.
   - **A copy of Turn of the Century:** says what the copy brings (its kinds, lists, 54 rules and 32 examples), and that it's independent: later changes to the original never reach it (SD15).

   Then "Create system".
3. **Domain model** (frame 2, read only in S1):
   - **Left:** the kinds, with platform kinds marked.
   - **Middle:** the chosen kind's data (fields and their types), opened on Character, and its lists.
   - **Right:** the events that happen to this kind, platform events marked, with how many rules react to each.
   - **"Next":** "How characters advance", disabled until S6, which says so.

   Renaming the system is the one edit in S1.
4. **Validity:** every bundle S1 makes passes the whole-bundle checks. A scratch bundle is the minimal valid one.

**Data and API:**
- **New table `systems`:** id, owner, name, `bundle` (JSON text), `copiedFrom` (the source's id and version, shown only; nothing syncs), revision, and created and updated times. Its migration is additive; nothing else changes.
- **Contracts (new `s1.ts`):**
  - `MySystem` {id, name, copiedFrom, counts: kinds, events, rules, examples};
  - `CreateSystem` {name, from: "scratch" | shared system id};
  - `DomainModel` {kinds: [{id, platform, extends, fields: [{name, type}], events: [{id, platform, roles, rules}]}], lists}.
- **Routes:**
  - `GET /systems/mine`;
  - `POST /systems` (builds the bundle from scratch or by copying, checks it, stores it);
  - `GET /systems/:id/domain`;
  - `PATCH /systems/:id` {name}.

  Only the owner sees or changes their own systems in S1.
- **Engine:**
  - a `scratchBundle(name)` that returns the minimal valid bundle;
  - `domainModel(bundle)`, which groups events under kinds. Until S2 adds the owner marker, an event sits under the kind of its first role, and the view says "owner not set" (the SD2 design note).
- **What doesn't change:** `/systems` (the shared list), New world, and the system the API runs for worlds (still Turn of the Century for every world, until S8).

**Out of scope for S1:** editing kinds, fields, lists or events (S2), rules and examples (S4, S5), advancement (S6), the overview (S7), sharing and playing a world on it (S8), deleting a system.

**Checks:**
- engine tests: the scratch bundle passes the checks, and a copy is equal to its source but for id and name;
- API tests: create both ways, list, read the domain, rename; another user is refused; a bad name is refused;
- a client test; typecheck, deps, tests and build;
- a walkthrough at 1920 × 1080 against frames 1 and 2;
- one independent UX check.

**Size:** about W2's, one slice. Budget 5 points of the 5-hour limit, one implementation and one independent UX check.

**Open questions for Loren:**
1. **Who can make a system:** any signed-in user (my recommendation, since anyone can be a system designer), or only GMs, or a new "system designer" role?
2. **Where "My systems" lives:** a top-level "Systems" beside Worlds (my recommendation, since it comes before a world), or under Setup?
3. **Copy sources in S1:** only Turn of the Century (the one shared system), or also the designer's own systems?
4. **Read only in S1:** is landing on a read-only domain model a complete enough first slice? Or should S1 and S2 go together, so the designer can add a field before the slice ends? (Together is about twice the size.)

## Proposed: system building through the designer's journeys (2026-12-22; a plan for Loren, no code)

This replaces the S1–S8 plan above. The code freeze stays on until Loren says "go". The sources are the system designer persona (docs/personas.md, persona 1), the SD use cases (docs/use-cases.md), the quick-start guide "Make a system of my own", and the approved Figma page (node 3057-1358). The inventory above, "What exists and gets reused", still holds: the designer writes a **bundle**, the format Turn of the Century already runs from, and every save passes the existing whole-bundle checks.

**Loren's decisions (2026-12-22), in answer to the replaced plan's questions:**
0. **Words and role:** a designer makes a **system**, not a game, and builds no worlds or campaigns (Loren: "not a game, a system, the system designer (as a role) is not a GM (world or campaign builder)"). Every journey and slice below ends inside the designer's own tools. GMs reach a system only once it's shared (J8).
1. **A new role:** "new system designer role", beside player, GM, admin and spectator. Only a system designer sees Systems and makes systems. Admin gives the role, as with the others (the invitations rule).
2. **Where Systems sits:** "top nav before worlds". The top nav reads Home, Setup, Systems, Worlds, and Systems shows only for a system designer.
3. **Starting points:** "any system I have access to can be uses as the starting point for another system". Today that means the shared systems (Turn of the Century) and the designer's own; systems shared with them come later.

### What a system designer needs to do, and how

The persona's own terms: they know game design and the rules they want, and shouldn't need code, data formats or a rules engine. They're done when "a rule they wrote is offered to the right characters only when valid, explains itself in play, and resolves without anyone resolving it by hand". Their frustration elsewhere: homebrew is "exquisitely painful", so it's resolved by hand at the table.

**J1. Start my system from one I know, or from nothing** (SD1, SD15)
1. Open **Systems** in the top nav. My systems are listed, with "New system".
2. In New system (frame 1), name it and choose where it starts: nothing but the platform's own concepts, or any system I have access to. The view says what a copy brings, and that it's mine and independent: changes to the original never reach it.
3. **Create system.** I land on what my system is made of (J2), on the character.

What I get: a system of my own, with a name, that already works if I started from a working one.

**J2. Say what my system is made of, in my words** (SD2, SD11)
1. The domain model (frame 2) opens on the character: what a character records (attributes, health, and anything I add), then the other kinds of thing in my system. Platform kinds are marked.
2. I change what a character records: add Nerve, rename an attribute, remove one I don't use. The view tells me at once if a rule still needs what I removed, in my words.
3. I add a kind of my own (Omens), what it records and how it relates to others (an omen belongs to a character).
4. For each kind I see what can happen to it (its events, platform events marked) and who else takes part.
5. I set how far things are measured (feet or meters, and the space a token takes).

What I get: my system's things in my words, which worlds on my system use.

**J3. Make something happen by itself** (SD3, SD7, SD4)
1. From an event on a kind ("a character is harmed"), choose **Write a rule** (frame 4).
2. Write it in plain words: when it happens, if a condition holds, then what follows. I see the values I can use, and the script view only if I ask for it. For an action, I add what it needs and the explanation players will see.
3. **Prove it** (frame 5): give an example (given these values, when this happens, then this should follow). A failing example comes first, showing what I expected and what came out.

What I get: a rule I know works before anyone plays it.

**J4. Try it as it will play** (SD6, reworked: no world, no session)
1. Once every example of a rule passes, **Try it** is offered beside it.
2. It opens the system's **sandbox**: sample characters and things built from my system's own kinds, on a plain grid, with no world, campaign or players. I make the event happen to one of them (or choose the action as a player would).
3. I see the rule offered (if it's an action) only when valid, explained in the words players will see, and resolved, in a log in my words.

What I get: confidence that a table won't have to resolve it by hand, without building anything a GM builds.

**J5. Let characters grow** (SD8)
1. From the domain model, **How characters advance** (frame 3).
2. Choose how: award something and spend it, milestones raise a level, advance what you use, or describe my own. Then say what can advance, and its costs.

What I get: campaigns on my system can award milestones and objectives into it.

**J6. See my whole system, and its gaps** (SD5, a view, no guide)
1. **System overview** (frame 6): every event and the rules that react to it. Rules with no example come first, and an event with no rule offers "Write a rule".

What I get: I know what's missing.

**J7. Release a change to a system that GMs use** (SD9, reworked: a notice, no guide)
1. When I open a shared system that worlds use, the view says so: how many worlds use it, never their campaigns or sessions, which are the GMs' own.
2. I change it, prove it, and **release** it as a new version, saying in a line what changed.
3. Each GM using it is told, and chooses when their world takes it (now, or next session, as in SD9). That choice is theirs, not mine.

What I get: my fix offered to every table, without reaching into anyone's game.

**J8. Share my system** (SD1, "share"): the hand-off to world builders
1. **Share** my system, with its one line on what it is. Sharing publishes a version; my later changes reach GMs only when I release them (J7).
2. That's where my part ends. A GM building a world finds it in New world's "Played on" (GP1), with its line, and picks it. From then on worlds, campaigns, character creation (GP22) and sessions are the GM's, built on my system's kinds and rules.
3. Shared systems are also starting points for other designers (J1), as independent copies.

What I get: my system available to every GM.

### Thin vertical slices through those journeys

Each slice is a goal a designer completes end to end, from the top nav to an outcome they can see, in a narrow version. Later slices widen the same journeys rather than building a whole editor at once.

| Slice | The designer's goal | Journeys and steps | Cuts through |
|---|---|---|---|
| **V1** | "Start my system from Turn of the Century, add an attribute, and see it on a character" | J1 (all), J2 step 2 (add or rename an attribute only) | **Role and nav:** the system designer role and Systems. **UI:** My systems, New system, the domain model on the character (its attributes editable; the rest shown, not editable). **API:** a systems table, create from any system I have access to, change the attribute list, refusals in my words. **Bundle:** a copy, `lists.attribute` written and checked whole (renaming an attribute a skill or formula uses is refused, naming which). **Seen:** a sample character built from my system, in the system's own view, shows my attributes, including the new one |
| **V2** | "Make one thing happen by itself, prove it, and try it" | J3 (one rule: when an event, if a condition, then change a value), J4 | **UI:** Write a rule from an event, plain-words view, one example, the failing one first, Try it. **API:** rules and examples saved, run on save. **Bundle:** `rules`, `specs`. **Sandbox:** the sample character, the event made to happen, the rule resolving in the log, all on the system's own interpreter |
| **V3** | "Add a kind of my own and give it what can happen to it" | J2 steps 3–4 | kinds, fields, relations, events owned by their kind (the owning-role marker), all in the bundle; the later-pass notes (related kinds as links, event rows that expand, with Open rule) |
| **V4** | "Set how my system measures distance" | J2 step 5 | the system's measurement system (imperial or metric), its predefined distances on Lists and one token's space; worlds on it use that unit for all content and calculations (V4a, G1, V4b) |
| **V5** | "Let characters advance my way" | J5 | `progression`; the later-pass add and edit controls; a campaign's milestone awarding into it |
| **V6** | "Write an action players are offered only when it's valid" | J3 step 2 (actions), J4 | requirements and explanations; offered to the right characters in a session |
| **V7** | "See my whole system and find what's missing" | J6 | the overview, with its later-pass notes (column headers, failing first, every event, rows that open the rule) |
| **V8** | "Share my system" | J8 | sharing a version; New world lists shared systems (the GM's side, GP1); the API runs each world on its own system; "any system I have access to" grows to include them |
| **V9** | "Release a fix to a system GMs use" | J7 | versions and the SD9 notice: the designer releases, each GM chooses when their world takes it |

The lists still hard-coded outside the bundle move in where a slice first lets the designer change them:
- **Attribute lists in contracts and domain:** V1.
- **Damage types, duration units and modifier targets:** V3, as a kind's lists.
- **The 5 ft token space:** V4.
- **New-effect defaults:** with effects, after V6.

### V1 in detail: start from a system I know, add an attribute, see it on a character

**What the designer sees and does** (Loren holds every role, so one person can walk it):
1. **Systems in the top nav,** before Worlds, shown only to a system designer. My systems: none yet, so one line on what a system is, and "New system".
2. **New system** (frame 1):
   - Name it ("Saltwater").
   - "Start from": Turn of the Century (a shared system), my own systems, or "Nothing yet (the platform's own concepts)". Each with one line, and for a copy what it brings (its attributes, skills, 54 rules and 32 examples), and that it's mine and independent.
   - **Create system.**
3. **What my system is made of** (frame 2), opened on Character:
   - **The character's attributes** as an editable list: add, rename, remove, reorder, each saved at once. A change that breaks the system is refused, saying what needs it in my words, for example "Might is used by the skill Athletics and by the formula for melee attacks".
   - **The rest,** shown but not yet editable: the character's other data, the other kinds (platform kinds marked), and what can happen to a character (events, platform events marked, with how many rules react to each).
   - **The guide** in the right drawer, "Make a system of my own": step 1 done, step 2 current.
4. **See it hold, in the system's own view:** beside the attributes, a **sample character** built from Saltwater shows each attribute with its default value, including the one I added, as a GM's character editor will. Removing one takes it away there too. No world is made.

**Data and API:**
- **Role:** `system designer` joins the roles, given by admin in Setup, as the others are. Its migration is additive.
- **Table `systems`:** id, owner, name, bundle (JSON), `startedFrom` (the source system's id and version, shown only), revision, created and updated times. Its migration is additive.
- **Routes:**
  - `GET /systems/mine`;
  - `POST /systems` {name, from: a system id I have access to, or nothing};
  - `GET /systems/:id/domain`;
  - `PATCH /systems/:id` {name};
  - `PUT /systems/:id/attributes` [names], checked whole.

  A system designer sees and changes only their own.
- **The sample character:** `GET /systems/:id/sample/character` builds one from the bundle (the character kind's fields and defaults) with the system's own interpreter. The same code later makes the sandbox's characters (V2).
- **Worlds unchanged:** New world still lists only shared systems, and every world still plays on Turn of the Century, until V8.

**Out of V1:** everything else in J2 (other fields, kinds, events, distances), rules and examples, advancement, the overview, sharing with other GMs, deleting a system, and changing an existing world's system.

**Checks:**
- **Engine:** a copy equals its source but for its id and name; the scratch bundle passes the checks; renaming an attribute in use is refused, naming its users.
- **API:** create from each kind of start; another designer is refused; a non-designer is refused; the sample character shows the changed attributes.
- **Web:** the nav shows Systems only for a system designer.
- **The usual:** typecheck, deps, tests and build; a walkthrough at 1920 × 1080 against frames 1 and 2, ending on the sample character with the new attribute; one independent UX check.

**Size:** about W2's, now that worlds don't change in V1 (a world on its own system moves to V8). Budget 5 points of the 5-hour limit and one independent UX check.

**Questions for Loren:**
1. **V1's one change:** add or rename an attribute and see it on a character (my proposal). Or would a different first change prove more to you?
2. **Conflicts with what's approved, to settle:** the approved Figma page and the use cases have the designer in play, which no longer fits "the system designer (as a role) is not a GM":
   - **SD6 and the quick-start guide's step 5** say "try a rule on a character in a session (GR1)". **Figma frame 5** (Rule examples) has "See it in a session".
   - **Figma frame 7** (Domain model · system in play) and **SD9** have the change live at once in sessions with no players.

   My proposal: SD6 becomes "Try it" in the system's own sandbox (J4), and frame 5's button is renamed to match. Frame 7 becomes the shared-system notice of J7, where the designer releases a version and each GM chooses when to take it. Then I'd update the use cases, the guide and the two Figma frames to match. Do you agree, or should SD6 keep a real session for someone who also holds the GM role?

   **Settled (Loren, 2026-12-22: "Yes, update them to match"):** done. SD6, SD9 and the guide on main (519a99e2); Figma frame 5 now says "Try it" (the system's sandbox), frame 7 "2 worlds use Saltwater" with released versions each GM chooses to take, and the page's guide steps say "system" (Figma versions saved before and after). Frame 7 doesn't yet draw a Release button; that comes with V9.
3. **Who becomes a system designer:** admin gives the role in Setup, and you get it now (my proposal)?

### V2 in detail: make one thing happen by itself, prove it, try it

Planned 2026-12-22 (Loren: "plan V2"). It's a thin vertical through J3 and J4, from the system's view to a rule resolving in the system's own sandbox. There's no world, campaign or session. Every step is the designer's own.

**The first rule, and why this one:** "When a character is dealt damage, if the amount is more than their Nerve, they lose 1 Resolve, and are told: 'You lose 1 Resolve: the harm was more than your Nerve.'" It is Figma frame 4's rule (Harm past Nerve), on a system copied from Turn of the Century, using the Nerve and Resolve attributes V1 lets a designer add. It is the narrowest rule that proves the whole loop:
- It has one event, one condition and one change.
- The condition compares something the event carries (the amount) with something the character has (Nerve), so "the values I can use" are shown from both.
- It reacts to an event that already exists, so it needs no new kinds or events (those are V3).
- It is not an action, so there's no "offered only when valid" (V6).
- It throws no dice, so nothing waits on a roll.

What it leaves out (`let`, `else`, `forEach`, more than one step, actions, dice) comes in later slices, which widen the same views.

**What the designer sees and does:**
1. **From what can happen** (the system's view, frame 2): each event row under "What happens to a character" offers **Write a rule**. I choose it on "damage dealt".
2. **The rule** (frame 4):
   - Name it ("Harm past Nerve"). The heading says what it reacts to ("Reacts to: a character is dealt damage") and carries a "No examples yet" tag.
   - **The rule in plain words:** a sentence of parts, each chosen from what's in scope and none typed as code:
     - "When a character is dealt damage,"
     - "if [the amount] [is more than] [their Nerve]," (the condition is optional)
     - "they [lose] [1] [Resolve],"
     - "and are told: [the words players will see]."
   - **Values in scope** (frame 4's panel): the event's roles and fields in words ("character: the one dealt damage", "amount: a number", "source: what caused it"), and each role's data, from the system itself. **Script view** shows the rule as the bundle holds it, read only, on request.
   - **Save.** The rule is checked against the whole system, the same load checks every system passes. A rule that doesn't fit is refused in my words, naming what's wrong. Then "Saved. Prove it does what you mean with an example" and **Prove it**.
3. **Prove it** (frame 5):
   - **Add an example:** given values for the character (Resolve 4, Nerve 2) and for the event (amount 3), then what should follow (Resolve becomes 3, and they're told why).
   - Examples run as soon as they're saved, and again each time the rule is saved. **Failing ones come first:** "Expected: Resolve 4 → 3 · Got: Resolve 4 (the rule reads 'more than', and an amount of 2 equals Nerve 2)". The heading counts them ("2 of 3 pass").
   - **Back to the rule** to fix it. The examples run again.
4. **Try it** (J4, the updated SD6): offered beside the rule once every example passes. It opens the **system's sandbox**:
   - two sample characters built from my system (as V1's sample character is), whose values I can set;
   - "Make something happen": choose an event and fill it in (damage dealt to the first, amount 3), then **Make it happen**;
   - a log in my words. Each event says what happened in the system's own words ("It deals Ada 3 damage."), my rule's told line appears, and the sample character's values change on screen (Resolve 4 → 3). Other rules in the system that react also show, as they would at a table (damage takes health first).

   It is all on the system's own interpreter, on the server. Nothing is saved, and there are no players.
5. **The guide** ("Make a system of my own"): step 4 (Write a rule) is done once a rule is saved. Step 5 (Prove it with an example) is done once its examples all pass. Step 3 (How characters advance) stays to do until V5. The guide doesn't force the order.

**Behind it:**
- **Bundle format** (additive, still `wanderlust.system-bundle/0.1`):
  - **A rule written here** is an ordinary bundle rule: `id`, `when` (the event), `inputs` (the character, from the event's role), `if`, and `then`. It carries a `name` and the `say` step for the words players see.
  - **New: a `change` step** (`{"change": "character.resolve", "by": "-1"}`, or `"to"`). Today only health has its own event (HealthChanged), and a system can't change any other value a thing holds. Changing a value a kind defines is the platform's (platform physics: the platform keeps a thing's values). So the step emits a platform event, `ValueChanged` {thing, value, from, to}, which the platform folds.

    The load checks refuse a `change` of a value its kind doesn't define, or isn't a number.
  - **Examples** stay the bundle's `specs`: `name`, `given`, `when` {event, with}, `then`. Two additions:
    - a `rule` naming the rule it proves;
    - `then` entries of the form `{"value": "resolve", "of": "Ada", "is": 3}` and `{"told": "Ada"}`, beside today's expected events.
- **Engine** (`packages/engine/src/system/`):
  - `designer.ts`:
    - a rule from the sentence's parts, and back again: words for any rule the builder can show; script only for the rest, such as the 54 rules a copy brings;
    - the values in scope for an event, from the event's roles and fields and each role's kind;
    - adding or changing a rule or an example, each checked whole as V1's attributes are.
  - **A generic example runner:** given/when/then run on `loadSystem` with an in-memory platform. It answers each example's pass or fail, what was expected and what came out. Today the 32 examples are translated into tests by hand, so this is new. The copy's own examples should run on it too; that's a check (see below).
  - The interpreter learns `change`.
  - **The sandbox platform:** in-memory things built from the system's kinds, folding `ValueChanged` and the health events, and reporting the log in each event's `say` words.
- **API** (a system designer, their own systems only, as in V1):
  - `GET /systems/:id/rules/:rule`: the sentence, the script view, values in scope, and the examples with their results.
  - `POST /systems/:id/rules` and `PUT /systems/:id/rules/:rule` {name, when, if?, then, told?, revision}: checked whole, then its examples run.
  - `POST /systems/:id/rules/:rule/examples` and `PUT /systems/:id/rules/:rule/examples/:n`: saved, then run.
  - `POST /systems/:id/sandbox/happen` {things, event}: answers {log, things}. It's stateless, and the page keeps the sandbox's state.
- **Web:**
  - "Write a rule" on event rows, in the existing system's view;
  - Rule (frame 4) at `/systems/:id/rules/:rule`;
  - Examples (frame 5) at `/systems/:id/rules/:rule/examples`;
  - the sandbox at `/systems/:id/sandbox` (opened from Try it, with the rule's event chosen).

**Out of V2:**
- more than one condition or step, `let`, `else` and `forEach`;
- actions and "offered only when valid" (V6);
- dice, and rules that wait on a roll;
- the sandbox's grid and tokens (until a rule needs places or reach, V6);
- editing the rules and examples a copy brings (they're listed with their script view);
- new kinds and events (V3);
- typed plain-words authoring with names offered as I type (V2 builds the same sentence from choices; see question 3);
- the system overview (V7).

**Checks:**
- **Engine:**
  - a rule built from the sentence reads back as the same words;
  - a `change` of an undefined or non-number value is refused;
  - an example passes and fails as expected, and a failure says what came out;
  - the copy's own 32 examples run on the generic runner: those that use only what the runner supports must pass, and the rest are listed, not hidden;
  - the sandbox's log for frame 4's rule.
- **API:**
  - only the owner;
  - a rule refused in words;
  - examples run on saving the rule and on saving an example;
  - a stale revision is refused;
  - the sandbox changes Resolve 4 → 3 and tells why.
- **Web:** typecheck, deps, tests and build.
- **Walkthrough:** at 1920 × 1080 against frames 4 and 5. It starts from the V1 walkthrough test system and ends in the sandbox's log.
- **UX check:** one independent check.

**Size:** larger than V1. The example runner, the `change` step and the sandbox are new in the engine, and there are three new views. I'd budget 7 points of the 5-hour limit and one independent UX check, and stop and ask before going over. If you'd rather have it smaller, it splits cleanly into V2a, which writes and proves (J3), and V2b, Try it (J4). But V2a alone ends without the "it resolves as it will play" outcome.

**Questions for Loren:**
1. **The first rule:** frame 4's "Harm past Nerve" on a copied system's damage event (my recommendation, for the reasons above), or another?
2. **A platform `change` step** (a thing's value changed by a rule, emitted as the platform's `ValueChanged`): yes, as the platform's own, as light and movement are (my recommendation)? Without it, a rule can only change health.
3. **How the sentence is written:** frame 4 shows typed words with the system's names offered as I type. For V2 I'd build the same sentence from choices (When, if, then, told), with the script view on request, and leave free typing to a later slice. The sentence reads the same either way. Is that difference from frame 4 OK?
4. **The sandbox without a grid** for V2 (two sample characters, an event made to happen, the log), with the grid and tokens once a rule needs places or reach: OK?
5. **One slice or two** (V2, or V2a then V2b): I recommend one, at 7 points.

**Settled (Loren, 2026-12-22: "agreed, go"):** yes to all five: "Harm past Nerve" first; `change` is a platform step; the sentence is built from choices for now (free typing later); no grid in the sandbox until a rule needs places or reach; one slice.

### V3 in detail: add a kind of my own and give it what can happen to it

Planned 2026-12-22 (Loren: "merge it and continue"). It's a thin vertical through J2 steps 3 and 4, and it ends where V2 begins: a rule written on my kind's event and tried in the sandbox. As before, there's no world, campaign or session; every step is the designer's.

**The first kind, and why:** "Omen", J2's own example. An omen records a strength (a number) and words (what it foretells), belongs to a character, and has one event of its own: "an omen is revealed", whose owner is the omen, with the character it belongs to taking part.
- It needs one kind, two fields, one relation and one event: the narrowest set that exercises each part J2 names.
- It links to V2 without new engine work. A rule on "an omen is revealed" can change the character who takes part ("they lose 1 Resolve"), which V2's `change` step already does.

**What the designer sees and does:**
1. **Add a kind** (in the system's view, under the kinds on the left). Name it ("Omen"). It opens on its own page, laid out like frame 2: its data, how it relates to other kinds, and what can happen to it.
2. **Its data:** add, rename, reorder and remove fields, as V1 does for attributes. Each field has a name and a type in words:
   - a number;
   - words;
   - yes or no;
   - one of a list I write (e.g. "faint, clear, dire");
   - another kind (a link, e.g. "its character").

   Refusals are in my words. A field a rule or example uses can't be removed or renamed, and the refusal names which ones use it.
3. **How it relates:** "an omen belongs to a character" is a link field. A related kind shows as a link to that kind's page (the later-pass note), and the character's page lists "Omens (belong to it)".
4. **What can happen to it:**
   - **Add an event:** I write the phrase players and I will read, "an omen is revealed". The platform keeps the event's name from the phrase (OmenRevealed).
   - I say who takes part (the omen is the owner, a character takes part) and what it carries (e.g. "how clearly", a number). This is the owning-role marker, the SD2 design note.
   - Event rows expand to show who takes part and what each carries, with **Write a rule** (or **Open rule** where I've written one).
   - Platform kinds and events can't be removed; they show "Platform" as now.
5. **Then V2, unchanged:** Write a rule on "an omen is revealed", prove it with an example, and Try it. The sandbox gains a sample of each kind the event involves ("Omen 1" beside Ada and Wren), built from the kind's fields.

**V2's leftover, folded in (it fits here):**
- **Each event has a phrase in the system's words.** A new event gets one as it is made. For each event a copy brings, the phrase can be edited on its row, starting from a guess ("a character is dealt damage" for DamageDealt). The rule's sentence reads it ("When a character is dealt damage, …"), and so do "Reacts to" and the sandbox's "What happens". Events are what V3 edits, so this belongs here rather than in a V2b.
- **The "a number" choice:** in the sentence, a number is typed in place. The choice of a value appears only on asking ("use a value instead").

**Behind it:**
- **Bundle** (additive, still `wanderlust.system-bundle/0.1`):
  - `kinds.<id>`: `fields` (each with `type`, and `values` for a list), `extends` for platform kinds, and a `name` in my words.
  - `events.<Name>`: a `phrase`, an `owner` (the owning role), `roles` and `fields`.
  - Both are checked whole by `validateBundle`, as now. New checks: an event's owner is one of its roles, and a link field names a kind that exists.
- **Engine** (`designer.ts`), each checked whole, as V1 and V2 are:
  - `withKind`, `withField`, `withEvent`;
  - `domainOf` groups events by owner (falling back to the first role until each has one);
  - `kindUsers(b, kind, field)`, which names the rules and examples that use a field;
  - sample things of any kind for the sandbox (`thingsFrom` generalised);
  - an event's phrase guessed from its name.
- **API** (designer and owner only):
  - `POST /systems/:id/kinds`, `PATCH /systems/:id/kinds/:kind` (name, fields);
  - `POST /systems/:id/events`, `PATCH /systems/:id/events/:event` (phrase, roles, fields);
  - each with a revision, refused in words.
- **Web:**
  - Add a kind in the kinds nav;
  - the kind page's data, relations and events become editable, for my kinds and for copied ones that aren't the platform's;
  - expanding event rows;
  - the phrase on the rule's sentence, Reacts to and the sandbox.
- **Figma first:** frame 2 shows the character read only, and no frame shows a kind being made or its events being edited. Before code I'd add one frame to the "Make a system of my own" page, "Domain model · Omen (a kind of my own)", for Loren's approval (see question 1).

**Out of V3:**
- **Damage types, duration units and modifier targets becoming the system's lists** (the "Moves in" note). These are hard-coded across contracts, domain and the GM's editors, so moving them is a cross-cutting change of its own (see question 3).
- **Rules that change a value on my kind** (an omen's strength). V2's `change` step targets the character input; widening it is small, but I'd keep it for the slice that needs it.
- **Removing a whole kind that rules use** (refused, naming which).
- **Distances** (V4), **advancement** (V5), **actions** (V6).

**Checks:**
- **Engine:** add, rename and remove a field, and a field in use refused; an event's owner and its participants; a link to a kind that doesn't exist refused; phrases guessed and kept; the sample omen in the sandbox.
- **API:** owner only, refusals in words, stale revision refused (memory and PostgreSQL).
- **Web:** typecheck, deps, tests and build.
- **Walkthrough:** in Loren's pane on "V1 walkthrough test system". Add Omen and its fields, link it to the character, add "an omen is revealed", write a rule on it, prove it, and try it.
- **UX check:** one independent check.

**Size:** about V2's (V2 used 2 points). I'd budget 6 points of the 5-hour limit and one UX check, plus the one Figma frame, and stop and ask before going over.

**Questions for Loren:**
1. **The Figma frame first** ("Domain model · Omen (a kind of my own)", editing a kind's data, relations and events) for your approval before code, since no frame shows this yet. Yes (my recommendation)?
2. **Omen as the first kind** (strength, what it foretells, belongs to a character, "an omen is revealed"): OK?
3. **The hard-coded lists** (damage types, duration units, modifier targets) as their own slice after V3, not inside it: OK (my recommendation, because it touches the GM's editors)?
4. **V2's leftover in V3** (event phrases, and the number typed in place): OK, rather than a separate V2b (my recommendation)?

**Frame:** 8 · "Domain model · Omen (a kind of my own)", node 3094:1377, waiting for Loren's approval.

**Settled (Loren, 2026-12-22: "agreed, and go"):** yes to all four. The Figma frame comes first, for approval before code. Omen is the first kind. The hard-coded lists get their own slice after V3. V2's leftover is part of V3.

### V3b in detail: my system's own lists (damage types, durations, what modifiers change)

Planned 2026-12-22 (Loren: "plan the lists slice"). A plan, no code: the freeze stays on until Loren's go. It's a thin vertical through J2 (what my system is made of) into J3 and J4. It ends as V2 and V3 do: a rule that uses my new list value, proved and tried. Every step is the designer's; there's no world, campaign or session.

**What's there today:**
- **Damage types:** the copy already has `lists.damageType` (13 values). The code doesn't read it, though: the engine (`DAMAGE_TYPES` in `actions.ts`), the domain (`DamageType` enum in `basics.ts`) and the GM's editors (ActionInterview) use their own copy.
- **Duration units:** only in code (`DURATION_UNITS` in `actions.ts`; `durationUnit` enum in contracts `f2b.ts`): minute, hour, day, turn, round, short rest, long rest. Minute, hour and day are the platform's time (platform physics). Turn, round and the two rests are Turn of the Century's.
- **Modifier targets:** not one list. `MODIFIER_TARGET_GROUPS` (`modifiers.ts`) is built from the attributes, skills and movement types, plus fixed targets: health, attack, damage, defense, saves and checks. The GM's DiscoveryForm, RankEditor and ActionInterview use it. Attributes have been the system's own since V1; the fixed targets are Turn of the Century's mechanics, written in code.

**The first list value, and why:** a damage type "brine" (salt water, for Saltwater). It's the narrowest change a designer can see end to end: one value, added to an existing list, used by one rule on an event that already carries a damage type ("damage is dealt"), tried in the sandbox. It needs no new kind and no new event.

**What the designer sees and does:**
1. **Lists** is a new item in the system's nav, after the kinds and Add a kind. A list serves several kinds (an action's damage, an item's, a hazard's), so it doesn't sit under one kind. The page shows each list as a card with its values and, beside each value, what uses it ("used by 3 rules, 2 examples"). Platform values are marked Platform.
2. **Damage types:** the 13 from the copy. The designer adds "brine". A value can be added, renamed, reordered and removed, each change saved at once and checked whole (V1's attributes' shape). Renaming or removing one a rule or example uses is refused, naming which.
3. **Write a rule** from "damage is dealt" (V3's event row, or a link on the value: "Write a rule on brine damage"). The sentence gets one new kind of condition: something the event carries that's one of a list, compared with a value of that list. "When damage is dealt (about the target), if the damage type is brine, they lose 1 Resolve." The value is chosen from the list (the number typed in place stays for numbers). "Is" and "is not" are the only comparisons.
4. **Prove it:** the example's "when" offers the damage type as a choice (brine), and a second example with fire shows it doesn't fire. The failing one first, with "reads", as in V2.
5. **Try it:** the sandbox's "What happens" offers the damage type from the system's list. The log reads "Wren deals Ada 3 brine damage. Ada: 17 health left. Ada: Resolve 4 → 3."
6. **Durations** and **What modifiers change** are on the same Lists page. Durations: the platform's minute, hour and day, marked Platform, then the system's turn, round, short rest and long rest. What modifiers change: by group (Attributes, Skills, Movement from their own lists, and the system's Combat and Rolls targets). For this slice both are shown, with where each is used; editing them comes with the slice where a designer first uses them (effects, after V6). See question 1.

**What's behind it:**
- **Bundle:** `lists.damageType` (as now); new `lists.durationUnit` (the system's own units; the platform's are platform physics, not in the bundle) and `lists.modifierTarget` (the system's fixed targets with labels, and its groups naming the lists they're built from). A system made before this slice gets the two new lists filled from Turn of the Century when it's read, and written on its next save, so V1–V3's systems keep working without a migration.
- **Engine (designer):** `withListValues(b, list, next)`, checked whole like `withAttributes`. Where a value is used is found by `listUsers` (rules, examples and the bundle's own data). A sentence's new condition operand `{ event: field, is: value }` becomes `damageType == 'brine'` in the rule's `if`. `valuesInScope` names the list-typed fields (`damageType?` is one of `lists.damageType`). The interpreter and validator need nothing new.
- **Engine (play):** `DAMAGE_TYPES`, `DURATION_UNITS` and `MODIFIER_TARGET_GROUPS` stay as Turn of the Century's defaults. The play code takes the lists from the bundle it's given (functions of the bundle, not constants). `aoe.ts`'s fire and cold reactions on water name types by name; a system without them simply never triggers them (out of scope to make them the system's).
- **API:** `PUT /systems/:id/lists/:list` (with a revision; refusals 400 in words). `SystemView` gains `lists [{id, name, platform values, values with used-by}]`. `RuleStart.scope.fields` names a field's list and its values. The sandbox accepts a list value for such a field.
- **Contracts:** `DamageType` and `durationUnit` become strings checked against the system's lists where the data is saved, not enums. Every value stored today is in Turn of the Century's lists, so existing worlds' data stays valid.
- **The GM's editors** (ActionInterview, RankEditor, DiscoveryForm, Rolls) take their choices from the world's system, through the world's view (the world home already finds `world.systemId`), instead of importing the constants. Every world still plays on Turn of the Century until V8, so a GM sees the same choices as today. A test proves the editors' choices are the bundle's: a stubbed world on a system with brine offers brine. V8 then makes it real.
- **Web (designer):** the Lists page (V3's KindData shape for each list); the sentence's "is one of" condition; the example's and sandbox's choice for list fields; "Write a rule on …" from a value.

**Seen at the end:** brine in my damage types, used by "Brine stings" (1 rule, 2 examples, both passing), and in Try it: "Wren deals Ada 3 brine damage … Ada: Resolve 4 → 3."

**Out of scope:** editing durations and modifier targets (question 1); resistances to a new type (the effects grammar's "resistant to brine" comes with effects); skills and the other lists (creature types, rarity and so on), shown read-only at most; renaming a value in use with every use following (refused for now, as with attributes); fire and cold's effect on water; sharing, and worlds playing on my system (V8).

**Figma:** yes, one frame before code, as V3 had: frame 9, "Domain model · Lists (damage types)", on "Make a system of my own". It shows the Lists page with damage types (brine just added, "used by 1 rule"), durations with the platform's units marked, and the rule sentence's "if the damage type is [brine]". Built from frame 2's and frame 8's components. Saved versions before and after, and Loren's approval before code.

**Size and budget:** about V3's size: engine (lists with used-by, the list condition, defaults filled on read), API (one route, the view), web (the Lists page, the sentence, the example and sandbox choices), the GM's editors' plumbing (four components and the world view). Budget 6 points of the 5-hour limit, measured from the start of the frame; one independent UX check; branch `slice/v3b-system-lists` once code starts.

**Settled (Loren, 2026-12-22 23:35 UTC: "yes, and go"):** yes to all seven.

**Questions, with my recommendations:**
1. **How much of the three lists to make editable now?** I recommend damage types end to end. Durations and modifier targets would move into the bundle now and be shown with where they're used, but stay unchangeable until the slice where a designer first uses them (effects, after V6). Editing them now would have nothing to see them in but the GM's editors, which still play on Turn of the Century until V8.
2. **Where lists live:** a Lists item in the system's nav, after the kinds (not under one kind). I recommend yes: damage types serve actions, items and hazards alike.
3. **Durations split:** minute, hour and day are the platform's (platform physics, marked Platform, never the system's to change); turn, round and the rests are the system's. I recommend yes.
4. **A value in use:** renaming or removing it is refused, naming its users, as attributes are. I recommend yes; renaming with every use following can come later.
5. **The rule's new condition:** "is" and "is not" a list value, chosen from the list, on what the event carries. I recommend yes, and no "is one of several" yet.
6. **The GM's side:** the editors read the lists from the world's system now, with no visible change until V8, proven by a test. I recommend yes, so V8 doesn't have to reach into every editor.
7. **Figma frame 9 first:** I recommend yes, as for V3.

### V4 in detail: set how my system measures distance

Planned 2026-12-23 (Loren: "plan V4") and re-cut twice the same day. The second re-cut follows Loren's pivot (01:25 UTC), which replaces "always feet":

> "the system should declare a measurement system choice: metric or imperial and based on that choice the list of distances should be predefined (inches, feet, yards, miles) for imperial, (decimeters, meters, kilometers) for metric and the engine and worlds and campaigns built on that system MUST use that measurement system for all content and calculations"

Loren added the same day (01:26 UTC): "note the same choice applies to weights as well".

A plan, no code: the freeze is back on, and frame 10's approval no longer starts code (it shows feet only).

**The rules:**
- **A system declares one measurement system:** imperial or metric.
- **Its distances are predefined from that choice,** and no designer adds to them:
  - imperial: inches, feet, yards, miles;
  - metric: decimeters, meters, kilometers.
- **Everything built on the system uses it:** its content, and the worlds and campaigns played on it, for all content and all calculations. There's no mixing and no conversion between systems.
- **Weights follow the same choice** (my proposal; question 8):
  - imperial: ounces, pounds, tons (2,000 lb);
  - metric: grams, kilograms, metric tons (1,000 kg).
  - The base unit is the pound or the kilogram. Every item weight, and any carrying or load calculation, is in it.
- **Base unit:** every stored distance and every calculation is in the system's base unit. That's the foot (imperial) or the meter (metric). The other units are fixed multiples, used only to name a distance (inputs and readouts): 1/12, 3 and 5,280 ft; 0.1 and 1,000 m.
- **No grids, anywhere** (principle 19, still in force). Areas are geometry of any size.
- **Scale is measured, not counted:** a map's scale is set by measuring the space one token takes up (W2).

**Existing data:**
- Turn of the Century is imperial, and every world now plays on it. Its stored distances are already in feet, so they stay valid with no migration.
- A metric world stores meters everywhere: a level's scale (pixels per meter), positions, walls, areas, light radii, darkvision, speeds (m/s) and ranges.
- The stored field `pixelsPerFoot` becomes "pixels per unit" of the world's system. The old name is read as it is, since every existing world is imperial.

**Where the code assumes a weight unit today:**
- Item weights are a bare number: `domain/artifacts.ts` item fields, `engine/characterSheet.ts`, and the item editor's "Weight" field (`apps/web/components/ItemEditor.tsx`), which names no unit.
- The catalog says kilograms: `domain/catalog.ts` and `engine/catalog.ts` (`weight: number; // kg`), as the old app's item form did ("Weight (kg)").
- So Turn of the Century today measures distance in feet and weight in kilograms. Under the new rule that's a mix, and an imperial system's weights must be pounds (question 9).
- Nothing calculates carrying or load yet: no encumbrance or carrying capacity in the engine or the bundle.

**Where the code assumes feet today,** about 450 mentions in 59 files (not the frozen legacy app):
- **Map and level editing:**
  - `apps/web/components/LevelEditor.tsx` (46): scale marker, measuring, tolerances, `toFeet`.
  - `MapParts.tsx` (23).
  - `W2Location.tsx` (12): the scale step.
  - `W3MapEditor.tsx` (6): moving a light "a foot; Shift, 5 ft".
  - `MapPages.tsx` (5) and `Structures.tsx` (4).
  - `apps/web/lib/guide.ts`: `TOKEN_FEET`.
- **Sight, light and moving in play:**
  - `apps/api/src/f6b.sight.ts` (31): the 2,500 ft sight distance, areas converted to "grid units", speeds.
  - `f6b.tokens.ts` (3).
  - `apps/web/components/PlayScreen.tsx` (9).
  - `apps/web/lib/walkView.ts` and `lighting.ts`.
- **Engine:**
  - `mapScale.ts` (19).
  - `speed.ts` (19): ft/s, `feetPer`.
  - `resolveRound.ts` (13).
  - `effectGrammar.ts` (13): "10 ft" in effect words.
  - `effects.ts` (11) and `aoe.ts` (11).
  - `structureLines.ts` (9).
  - `playerActions.ts` and `actionCard.ts` (7 each).
  - `walkStops.ts`, `auras.ts`, `traps.ts`, `templates.ts`, `roundPlan.ts`, `movement.ts`, `light.ts`, `starterEffects.ts`, `run.ts`, `actor.ts` and `actionInterview.ts` (2–6 each).
- **Contracts and domain:**
  - `contracts/g4.ts` (9), `f4a.ts` (8), `f4c.ts` (4) and `f2c`, `f2d`, `f4b`, `f5c` (2–3 each).
  - `domain/plans.ts` (7), `artifacts.ts` (4) and `basics.ts` (3).
- **Content:** the Turn of the Century bundle (11): `moving` (ft/s defaults, `feetPer`) and `round.ranges` (squares of 5 ft).
- **The GM's editors:** `DiscoveryForm.tsx` (6) and `ActionInterview.tsx` (4).

**The interaction with G1 (removing grid units):** the hardest feet assumptions are the old app's grid units, "1 = 5 ft", used for traps, zones, areas and ranges. If G1 goes first, the engine is in plain feet everywhere. Then making "feet" mean "the base unit" is a rename with per-system constants, not a second rewrite of the same code. I recommend G1 goes first.

**Slices,** each a thin vertical with a visible outcome:

1. **V4a: my system declares its measurement system** (the designer, and the GM's scale step).
   - **The choice:** on New system, "Starting from nothing" asks "Imperial (feet) or Metric (meters)". Starting from Turn of the Century carries imperial.
   - **On Lists, Distances** shows the predefined units from the choice, each marked Platform, with "Saltwater measures in metric". The choice can be changed there until a world plays on the system. A system made before V4 reads imperial.
   - **"One token takes up [N] [ft|m]"** is the system's own value, with no platform default. A copy carries its source's, and a system from nothing asks for it. Changing the measurement system converts a value already set (5 ft becomes 1.5 m), rounded to a tenth. One line says what GMs see: "GMs are asked to click the space one token takes up on the map (1.5 m)".
   - **The GM's side:** the scale step, the Map list's scale line and the level editor's marker read the token's space and the unit from the world's system, replacing `TOKEN_FEET`. Worlds are all imperial until sharing, so a GM still sees 5 ft.
   - **Weights** shows the predefined weight units beside Distances, marked Platform.
   - **Visible:** Saltwater set to metric shows decimeters, meters and kilometers, grams, kilograms and metric tons, and a token's space of 1.5 m.
   - **Budget:** 3 points.
2. **G1: remove grid units** (play, no visible change). Everything is in feet, with no grid branch, square or `FEET_PER_SQUARE`, and play behaves the same. Budget to be set when it's planned.
3. **V4b: a world plays in its system's unit** (engine, API, GM and player).
   - Every distance calculation and stored value is in the base unit, through `unitsOf(system)`. Platform constants are per unit: sight distance, walk check step, snapping tolerance and light-nudge step.
   - Every input and readout names the world's units: map measuring, light radius, darkvision, speeds, area sizes, ranges, effect words and creature cards. Item weight in the item editor and on the character sheet shows the world's weight unit ("Weight (lb)" or "Weight (kg)").
   - `pixelsPerFoot` becomes pixels per unit.
   - **Visible:** a metric test world (made in the tests; a GM gets one once a metric system can be shared, V8) measures, lights and moves in meters. Every imperial world plays exactly as before.
   - It lands before V8, so sharing a metric system works on day one.

**Frame changes:**
- **Frame 10 (Lists · Distances)** is redrawn for Saltwater on metric. It shows one Measurement view (Loren, 01:35 UTC: "combining the two views to better illustrate the consequence of choosing one system over another in one place"). At the top is "Saltwater measures in metric: its distances and weights" with Change. Under it, side by side, are Distances (decimeters, meters, kilometers) and Weights (grams, kilograms, metric tons), marked Platform. Then come "One token takes up [1.5] m" and one note.
- **The New system frame** gains the Imperial or Metric choice under "Start from nothing".
- Both need Loren's approval before V4a's code. V4b changes words in existing frames only (units in readouts), so it needs no new frame.

**Loren's answers (2026-12-23, 01:31 UTC):** all nine are agreed as recommended, with two changes:
- **US English** (question 2: "please use the US english term: meters, this has crept in elsewhere, I have not addressed internationalization at all and this is a US market release first"). The units are meters, decimeters and kilometers, and the metric ton is written "metric ton" (Loren, 01:35 UTC: "metric tons, not tonnes").
- **The token's space is defined by the system** (question 3: "this is defined by the system"). The platform has no default.
  - A copy carries its source's value (Turn of the Century: 5 ft).
  - A system started from nothing has no value until its designer sets one. Lists asks for it: "How much space does one token take up? [ ] ft". A world can't play on the system until it's set, which is checked when the system is shared (V8).
  - Switching between imperial and metric converts a value already set, rounded to a tenth.

**Token size (Loren, 01:38 UTC):** "tokens will be different sizes, a character token will be a certain size, but a vehicle token might be much bigger. so for now, just qualify that token size in this context refers a character token on a map, and other token sizes will scale relative to that along graduated size slices: tiny, small, medium (default), large, giant, enormous". So the system's value is "A character token (medium) takes up [N]", and the scale step asks the GM to "click the space a character token takes up on the map". A note says other tokens scale from it by size. The sizes themselves aren't built in V4a (BACKLOG T1).

The rest stand as recommended:
- The choice is made on New system and shown on Lists, changeable until a world plays on the system.
- The base units are feet and meters, with speeds per second.
- Turn of the Century stays imperial, and nothing stored changes for distance.
- The order is V4a, then G1, then V4b, all before sharing.
- A metric test world proves V4b until sharing.
- Both frames are redrawn before code.
- The weight units are as proposed.
- Turn of the Century's item weights become pounds, converted once from kilograms.

**The questions as asked:**
1. **Where the choice is made:** on New system and shown on Lists, changeable until a world plays on the system, then locked. Yes?
2. **Base units:** feet for imperial, meters for metric; speeds in ft/s or m/s. Yes?
3. **The token's space:** defaults are 5 ft and 1.5 m. Switching the system converts it, rounded to a tenth. Yes?
4. **Existing data:** Turn of the Century stays imperial and nothing stored changes; `pixelsPerFoot` is read as pixels per unit. Yes?
5. **Order:** V4a, then G1, then V4b, before sharing (V8). Yes?
6. **V4b's outcome:** shown by a metric test world in the tests until sharing lets a GM play one. Yes?
7. **Redraw frame 10 and the New system frame** before V4a's code. Yes?
8. **The weight units:** imperial ounces, pounds and tons (2,000 lb); metric grams, kilograms and metric tons, with the pound and the kilogram as base units. Yes, or a different list?
9. **Turn of the Century's weights:** it's imperial, so its item weights become pounds. Existing item weights, entered as kilograms, are converted once (× 2.2046, rounded to a tenth), and the importer (F8) converts the old app's kilograms the same way. I recommend yes; the alternative is to make Turn of the Century metric, which would change every distance instead.

### G1 in detail: no grids, anywhere

Loren, 2026-12-23: "plan G1". Principle 19: "there are no grids, anywhere… areas are defined by geometry and can be any arbitrary size". G1 removes every grid concept from `apps/*` and `packages/*`. Afterwards the engine works in plain base units, which are feet today; V4b makes the base unit the system's own. Plan only: the code freeze stays on until Loren's go.

**What I found.** The new app already stores everything in feet, so no stored position needs a migration:
- positions, walls, areas and run events (contracts f4b, f4c; engine `run.ts`);
- the API's walking: `shortestPath` and the 2.5 and 5 ft steps;
- sight rays and speeds.

The grid survives in three places:

1. **Live conversions at the edges.** The API turns feet into the old app's grid units (1 = 5 ft) to call engine code written for the grid, then turns them back:

   | Where | What it does in grid units |
   |---|---|
   | `f6b.sight.ts` `areaOf` | zone areas, feet / 5 |
   | `f6b.sight.ts` links | link rectangles / 5, with `max/5 − 1`: a link narrower than 5 ft is widened to 5 ft |
   | `f6b.sight.ts` `passedBy` | walker positions / 5 |
   | `walkStops.ts` | /5, and /5 − 0.5 for links |
   | `traps.ts` | a tripwire's half-width and sample step of 0.25 (1.25 ft) |
   | `levelLinks.ts` | a centre is a corner + 0.5; cells are inclusive + 1 |
   | `actionCard.ts` (used by f2b routes and the action interview) | `rangeFt / 5` rounded, at least 1, then × 5 in the card's text: a 12 ft range reads "within 10 feet" |

2. **Grid code the new app never runs.** It's reached only by tests and the old app's paths. No file in `apps/` imports standing, resolveRound or auras, and nothing passes `gridless`.
   - `movement.ts`: `FEET_PER_SQUARE`, `reachableSquares`, `squareRoute`, `reachPolygons`.
   - `standing.ts`, `resolveRound.ts`, `auras.ts`: the `gridless` branches, Chebyshev (square) distances, square budgets, and unit constants (0.5 radius, 0.9, 1.05, a 1/20 snap).
   - `aoe.ts`, `templates.ts`, `light.ts` `brightEnough`, `effects.ts` `blindRangeOf`, `traps.ts` `distanceToTrap`.
   - Ranges in squares in `playerActions.ts`, `roundPlan.ts`, `actor.ts` and domain `plans.ts`.
   - Domain `maps.ts` (`MapGrid`, the grid layer), `tokens.ts` and `hazards.ts` (grid-unit shapes).

3. **What a person sees.**
   - **The play screen draws a 5 ft grid** (`PlayScreen.tsx`, `GRID = 5`, the `play-grid` pattern). This contradicts BACKLOG G1's "no grid on screen", which I wrote; I've corrected it.
   - Turn of the Century's bundle has "squares" wording (e.g. in its descriptions), a `round.ranges` block that nothing reads, and rules using `distance` and `within`, which the new API's platform doesn't provide.

**A unit mismatch to decide on.** The gridless wall clearance `BODY = 0.4` was meant as 0.4 of a 5 ft unit (2 ft). The live `shortestPath` is called in feet, so tokens clear walls by only 0.4 ft today. `OFF`, the offset for corner nodes, has the same problem. Keeping 0.4 ft keeps play identical; using 2 ft is closer to the intent but changes routes near walls.

**What replaces the grid:**
- **Areas** are geometry in feet of any size: a circle, rectangle or line (and later polygons). Inside and crossing tests are geometric, with no cells and no +1 or −0.5 corrections.
- **Movement** is continuous: the existing `shortestPath` (visibility graph) and its feet budgets. `reachableSquares` and `squareRoute` are deleted.
- **Distances** are Euclidean in feet: the gridless branches become the only branches, and Chebyshev goes.
- **Ranges** are in feet, as written (`rangeFt`), and the card says "within 12 feet".
- **Links** (stairs and doors between levels) are their drawn rectangles, as large or small as drawn.

**The slices.** Each is small, keeps tests green, and is proved before the next one starts.

- **G1a. Live walking in feet.**
  - Convert `areaOf`, links, `passedBy`, walkStops, traps and levelLinks, along with their tests, to feet. Triggers and hazards share these shapes and get the same check.
  - To keep play identical: the tripwire is 1.25 ft. A narrow link keeps its 5 ft minimum unless Loren says otherwise (question 2).
  - **Proof:**
    - f4c's end-to-end walks, holds and links, plus f6p5 and f6p6, pass unchanged.
    - A seeded comparison, like the SYS one: about 200 random walks over a test level with zones, tripwires and links, each run through the old and the new code, give the same stops, triggers and level changes.
- **G1b. Ranges in feet.**
  - Change `UsableAction.range`, actionCard, playerActions, actor, roundPlan and domain plans to feet.
  - **Proof:** actionCard and actionInterview tests show ranges as written. This changes the visible text unless Loren keeps the 5 ft rounding (question 3).
- **G1c. One geometry for the round engine.**
  - Keep only the gridless behavior in resolveRound, standing and auras, with every unit constant × 5. Delete `reachableSquares`, `squareRoute` and `reachPolygons`, and turn `aoe`, `templates`, `light` and `effects` into feet.
  - **Proof:** the grid-mode tests are rewritten to gridless equivalents, and a seeded comparison checks that gridless results match before and after.
  - Most of this code isn't live, so its risk is to future work, not today's play.
- **G1d. Names, types and the bundle.**
  - Remove `FEET_PER_SQUARE`, `MapGrid`, the grid layer, and grid-unit token and hazard shapes from domain.
  - In Turn of the Century's bundle:
    - "squares" becomes feet in its words;
    - `round.ranges` goes;
    - its `distance`/`within` rules are checked: kept in feet if anything will read them, otherwise noted.
  - Stored bundles (`designed_system.bundle`) are read tolerantly: an old `round.ranges` is ignored. No migration is needed.
  - A grep check in `pnpm deps` (or a test) fails on `grid`, `square`, `FEET_PER_SQUARE` or `gridless` outside `legacy/`, with a short allowlist (e.g. "square" in a shape's name).
- **G1e. The play screen's grid.** Remove the 5 ft grid pattern from `PlayScreen.tsx` and its CSS. This is the one visible change, so the Figma play frames are checked to confirm they show no grid. It can go first, on its own.

**What a person can see:**
- G1e: no grid lines on the play map.
- G1b: a 7.5 ft or 12 ft range reads as written and works in play.
- Walkthrough (G1a and G1c): on the W1 test world,
  - draw an odd-sized zone (say 7 by 3 ft) and a tripwire, and check that a walk stops and triggers exactly at the drawn edges, not at 5 ft cells;
  - draw a link 3 ft wide and check that it works, at 5 ft (kept) or at 3 ft (if dropped).

**Stored data.** Positions, walls, areas, placements and events are all in feet, so nothing needs migrating. The legacy importer (F8, not built) converts the old app's grid data when it comes. Copies of Turn of the Century in `designed_system.bundle` carry the old wording and `round.ranges`. They're read tolerantly, and the wording stays as the designer left it in their copy.

**Risks:**
- The conversions are subtle (inclusive cells, −0.5 centers, the narrow-link minimum), so a careless change can move stops or triggers by up to 5 ft. The seeded comparison is what catches this.
- G1c touches resolveRound (about 1,400 lines) and its tests. It isn't live, but the round engine will be once combat is built.
- The `BODY`/`OFF` decision (question 1) changes routes near walls if 2 ft is chosen.

**Size and budget:**
- G1a and G1e: small, about 1 point each.
- G1b: small, about 1 point.
- G1c: the largest, about 3 points.
- G1d: about 1 point.
- Total: about 7 points of the 5-hour limit, in five slices, each with its own checks and one "merge it". I'd run G1e, G1a and G1b first, since they touch live play, and stop to report before G1c.

**Questions, with my recommendations:**
1. **Wall clearance:** tokens clear walls by 0.4 ft today, not the intended 2 ft. *Recommendation: keep 0.4 ft in G1, so play doesn't change, and note it; revisit with token sizes (T1), since a large token needs more clearance anyway.*
2. **Narrow links:** a link drawn narrower than 5 ft works as 5 ft wide. *Recommendation: drop the minimum, so a link is the size it's drawn ("any arbitrary size"); the walkthrough shows a 3 ft door working.*
3. **Range rounding:** a 12 ft range reads, and works, as 10 ft. *Recommendation: drop the rounding, so a range is as written.*
4. **The play grid:** *Recommendation: remove it (G1e), per "no grids, anywhere".*
5. **Turn of the Century's `distance`/`within` rules:** nothing in the new app evaluates them. *Recommendation: keep them in feet, reworded where they say "squares", and leave evaluating them to combat's own slice.*
6. **Order:** *Recommendation: G1e, G1a, G1b, then G1c and G1d, one "merge it" each. Or, if you prefer fewer stops, G1e + G1a + G1b as one slice.*

**Loren's comments (2026-12-23 02:47 UTC, "review comments, then go"):**
1. "remove the rounding code if it's not used, zones, tripwires, doors and stairs, should all be gridless". So ranges are as written, and zones, tripwires, doors and stairs are geometry at their drawn size.
2. On wall clearance: "why 0.4? why not token dimension / 2?" There's no good reason for 0.4: it was meant as a little under half of a 5 ft unit, and lost its unit. A token keeps half its own size from walls. Until token sizes (T1) arrive, that's half the system's character token space: 2.5 ft on Turn of the Century. This visibly changes how close tokens get to walls, so G1a checks that a 5 ft token still passes through a 5 ft gap (exactly at the limit, so the test allows for floating point).
3. On narrow doors and stairs: "setting the scale of the map should allow for level links, if the stairs on a map are not drawn to scale with the rest of the map (how the scale is set) then that's on the map image, not the enigne". So a level link works at its drawn size, with no 5 ft minimum.

Questions 4–6 stand as recommended: the play grid goes; Turn of the Century's distance rules stay in feet, reworded; the order is G1e, G1a, G1b, then G1c and G1d, one "merge it" each.

**Budget:** the baseline is 13% of the 5-hour limit at 02:47 UTC (it resets at 03:20; measurements are carried across the reset). The bound for G1e, G1a and G1b together is 3 points. I stop and report at the end of each slice, or before going over.

### C1 in detail: characters belong to the world (revised)

Loren, 2026-12-23 03:30 UTC, on the world's Characters page: "why does this screen not allow me to create a creature? it's only professions? wth?", then "that's so superficial compared to the fact that there's no way to create a character right now". On the decision card, 03:37 UTC: "Follow the journeys". Then "regardless Professions does not belong on the Characters page", and at 03:45 UTC the comments below, ending "merge G1a, then review my comments, I am concerned your thinking is drifting from standards and patterns established a while ago". Plan only: the code freeze stays on until Loren approves it.

**Loren's comments on the first draft, word for word:**
- On professions under Character creation: "Professions deserve their own navigation entry in the left panel, its a large enough feature that embedding it in character creation would be confusing".
- On the cast: "if a world character exists at a world location that is used in a campaign, that character should be automatically included in the \"cast\"".
- On leaving campaign characters with "Move to the world": "no, i want them migrated to the world"; and on existing data: "no, migrate them now".
- On a player's character belonging to the world: "absolutely, i thought we decided this a long time ago".
- On campaign-only characters: "yes, but no, there is not move to world option for a campaign specific character. if the GM wants a campaign character in the world they will have to create it there. we should not be looking for opportunities to break the rules: campaigns read from worlds, not write to them".
- The cast role (in the cast, plus a short free-text role) and the order had no comment, so they stand as recommended.

**Where the first draft drifted from what was already settled:**
1. **Campaigns read from worlds, never write to them** (docs/domain-ownership.md, "World + overlay", settled 2026-11-27). "Move to the world" had a campaign write into its world. Removed.
2. **A player's character belongs to the player and one world** (Q2, Loren, 2026-11-28: carried from campaign to campaign, one campaign at a time, the Tavern in between). I asked it again as an open question. It's a given here, not a question.
3. **Placed things are world + overlay** (Q3: a creature placed while building the world is the world's; each campaign keeps its own state of it). A world character placed at a world location follows the same pattern, which is what Loren's automatic cast says. I had invented a separate hand-kept cast list instead.
4. **The platform does the bookkeeping** (design principle 12). Leaving existing characters for the GM to move one by one was bookkeeping for the GM. They're migrated instead.
5. **Views follow intent, not the domain model** (design principle 2). Professions went under Character creation because a profession is part of how a character is made, a domain grouping; for the GM it's a large feature of its own. It gets its own entry.

**What the journeys draw:** world home tiles for "characters and creatures" and "character creation" (frame 2); Character creation, "the steps a player follows, and a preview as a player will see it" (frame 5, GP22); Cast, "the world's characters, each with its role in this campaign" (frame 8, GP15); the table's "Make a character" (frames 10 and 13).

**The old app (the spec) differs, with Loren's OK** ("Follow the journeys"). It had no world characters: a campaign owned its GM's characters (`campaign_characters`), and a player made theirs on one form based on Human.

**What the new app has today:** a character is an artifact of kind `character`, layered world, campaign and run with `origin`, as creatures are. GM characters are made only in a campaign or a run. A player's is a campaign-layer artifact, with `player_character` per world and `character_loadout` per campaign. A run's tokens point to the artifact's id, which stays the same across layers. The world scope refuses character placements today.

**The slices,** thinnest first, one "merge it" each, each with its own checks, walkthrough and UX check against the frames:

- **C1a. I make a character in my world, and see it** (about 1 point).
  - World nav: **Characters** (the world's characters as cards, with **New character**) and **Professions** (professions and ranks, as today), two entries. The Bestiary stays as it is.
  - New character, at world scope: built on a creature from the world's Bestiary, with its profession and rank and its own values; the editor the campaign uses today.
  - World home: the "characters and creatures" tile counts both and says what's missing.
  - API: world routes for characters (list, add, get, save, remove), tested in memory and on PostgreSQL.
  - Walkthrough on the W1 test world: make a character on a creature, see it listed and on the tile, change it, remove it.
- **C1b. World characters in a campaign, and today's campaign characters migrated** (about 1.25 points).
  - **Every world character is available to every campaign in that world** (Loren, 04:00 UTC: "ANY character created for the world should be available to the campaign"), read from the campaign's world version, wherever it's placed. There's no cast list and no roles.
  - Placing: a world character can be placed at a world location, as a creature is. Moving one isn't part of its being in a campaign (Loren, 04:19 UTC: "moving a world character isn't necessarily relevant to their participation in a campaign, the move itself may not happen until a campaign run begins"): it's done on a map, where the GM already moves tokens, and mostly in a run, as the run's own change.
  - The campaign's Characters view lists who the campaign can use (every world character, and the campaign's own); where one is placed is shown for reference only.
  - Campaign-only characters stay: made in the campaign, for the campaign, never written to the world.
  - **Migration, a one-time event:** each existing campaign-made character becomes a world character, keeping its placements in its campaign, so nothing disappears from a campaign or run. It saves one world version holding only the migrated characters, and lists what it will do on today's data before it runs. Backup first and a reverse script, both tested on a PostgreSQL copy before staging. It's a script run once, not a feature in the app.
- **C1c. A player makes their character through Character creation** (about 1 point).
  - Character creation (frame 5), its own world entry: the steps a player follows (a playable creature, rolled health, a profession's first rank, words and pictures, as `/join` does today) and a preview as a player will see it.
  - The table's "Make a character" (frame 10) goes through it. The character is the player's, in the world (Q2): it joins this campaign, and goes back to the Tavern between campaigns.
  - **Migration:** existing players' characters move from the campaign layer to the world as theirs, still joined to their campaign, with the same backup and reverse script.

Total: about 3.25 points, in three slices.

**Figma:** frames 2 and 5 already draw this. Frame 8 ("Cast", "each with its role in this campaign") goes against Loren's answer. Proposed: replace it with the campaign's Characters view (the world's characters and the campaign's own, each with where it is in this campaign and "Move"), and drop the name "Cast". Also to draw: the world's nav (Characters, Professions, Character creation) and the world's character list and New character.

**Loren's answers, 2026-12-23 04:00 UTC, word for word:**
1. Roles: "we have never discussed character roles, I don't even know what this means, ANY character created for the world should be available to the campaign".
2. Locations: "revise my assertion by just saying that any character in a world is available to a campaign, regardless of their location, the GM may choose to move them (in the campaign) to somewhere the party will visit".
3. New world characters reach a campaign after a world version and a campaign update: "yes".
4. The migration's world version, and its list first: "sure, this should be a one time event".
5. Two "Bartender"s become two world characters: "yes".

Roles came from frame 8 and views.md's Cast ("gives the world's characters their roles in this campaign"), which no conversation had settled; I built it in instead of asking. views.md's Cast is corrected.

**Checked again** against domain-ownership.md and the principles: the campaign only reads world characters and keeps its own state of their placement (World + overlay, Q3); a player's character is the player's, in one world (Q2); the migration is the platform's bookkeeping (principle 12); Characters and Professions are separate entries (principle 2).

**Confirmed** (Loren, 2026-12-23 04:08 UTC: "confirmed, continue"): frame 8 becomes the campaign's Characters view and the name Cast goes; "available" is as written below. The plan is approved; C1a starts. Budget: C1a at most 1.5 points of the 5-hour limit (baseline 3% at 03:50 UTC); stop and ask before more.

**C1a frames, drawn 2026-12-23 for Loren's approval** (spine page, Figma version "C1a frames…"): **2b · World's characters** (3105:8482: the world's side navigation with Characters and Professions as separate entries; the characters, each with its creature, rank and where it's placed; New character), **2c · New character** (3105:8732: name; built on a creature from the Bestiary; rank; what it takes from the creature and what's its own), and **frame 8 replaced** (3050:1798, now "Characters · The Drowned Bell": every world character and the campaign's own, where each is in this campaign, Move, "Moved" and "This campaign's own" marks, "New character for this campaign"; the guide's step 3 now reads "Where its characters are"). Code for C1a starts on Loren's approval of these frames.

**Frame 8 revised** (Loren, 04:19 UTC, then 04:20 UTC "that was the only comment, proceed"): it's about who the campaign can use; no Move and no "Moved" mark; placement for reference; the guide's step 3 reads "Its characters (optional)". Frames 2b and 2c approved; C1a code starts.

**Was to confirm:** "available" means the character is listed in the campaign's Characters and can be moved there; on a map it shows only where it's placed (the world's placement, or the campaign's move). A world character with no placement is on no map until the GM puts it somewhere. *Recommendation: as written.*


### C1b in detail (planned 2026-12-23, for Loren's approval)

Loren, 2026-12-23 05:53 UTC: "C1b is next". This replaces the C1b bullet above with everything since: frame 8 approved (who the campaign can use; placement for reference; no Move, no "Moved" mark; no cast, no roles); the character page is the creature page, filled in, and a character is a copy of its creature (C1a rework, merged as cdd7fb65); the migration skipped, since there's no data (Loren's card, 05:13 UTC). Checked against docs/domain-ownership.md (World + overlay; Q3: placed things are world + overlay) and "don't invent requirements".

**What the code already does** (read 2026-12-23): a campaign reads the world's characters through its world version, as it reads creatures (C1a's test proves it). A placement can already name a character, at world, campaign or run scope (`f4c.parts.ts`), and a run's tokens read placed characters by id through the layers. A campaign's map can place "This campaign's characters", which already includes the world's. What's missing is on the world's map and in the campaign's Characters view.

**What the GM sees and does:**
1. **The world's map places characters** as it places creatures. The "Who" list on a world map has the world's characters as well as the creatures (today it has only creatures). A world character placed there is the world's placement.
2. **The campaign's Characters view** (frame 8), as rows like the world's:
   - every world character, then the campaign's own, each row saying which ("The world's" or "This campaign's");
   - where each is placed, for reference only ("placed at Harbor Ward", "not placed"), read from the placements the campaign sees;
   - "New character for this campaign", the same page as the world's, made in the campaign.
3. **Moving a character** is done where the GM moves anything placed, nothing new:
   - on a campaign's map, dragging a world character's placement is the campaign's own change to it (World + overlay); the world's placement is untouched;
   - in a run, moving its token is the run's own change, as it is today.
4. **The campaign's own one-offs** stay campaign-only: made in the campaign, placeable on its maps, never written to the world (Loren: "campaigns read from worlds, not write to them"). There's no "move to the world".

**How runs and tokens read characters:** unchanged. A run reads its campaign version, which reads its world version: a world character, its placements and any campaign move reach the run that way. A character shows on a map only where it's placed (frame 8's "available" means listed, not shown).

**Out of scope:**
- the migration (no data; Loren's card);
- C1c (players' characters, Character creation);
- UW1, walking G1a with a player's character (after C1c);
- the review's leftovers (the rank's actions beside the character's, a player's background on the GM's page, a searchable Profession);
- the paper doll (EQ1).

**Size:** about 1 point. That covers:
- the world map's "Who" list;
- the campaign's Characters rows, with which is the world's and where each is placed (an API field listing each character's placements, tested in memory and on PostgreSQL);
- the map panel's wording;
- a walkthrough on the W1 test world: place a world character on a world map, see it in a campaign's Characters with its place after a world version, move it on the campaign's map, and check the world's placement is unchanged;
- one UX check against frame 8.

**One question:**
1. **Unplaced characters at the party's start.** The campaign map's panel says "The campaign's characters with no place of their own start in the party's start", but the run's tokens don't do that (F6P9: the GM places each player's character in play). With every world character now in every campaign, that sentence would mean dozens of characters at the party's start. *Recommendation: correct the sentence to what the code does: a character is on a map only where it's placed.*

**Approved** (Loren, 2026-12-23 06:19 UTC: "agreed", on correcting the party-start sentence, then "go"). Budget: about 1 point; stop and ask before more.

### C1c in detail (planned 2026-12-23, for Loren's approval)

Loren, 2026-12-23 07:19 UTC: "plan C1c". Plan only. Re-read: docs/domain-ownership.md Q2 (a character belongs to its player and one world, joins one campaign at a time, and is in the Tavern between campaigns); the principles; frame 5 (Character creation: "the steps a player follows, and a preview as a player will see it"); frames 10 and 13 (the table's "Make a character"); C1a's rework (a character is a copy of its creature, on the creature page); Loren's rule that players start only from creatures marked "Players can start as this".

**What the code does today:** `/join/[c]` makes a player's character in the *campaign's* layer (`createPlayerCharacter`, linked by `campaign_player.character_id`), from a playable creature, with rolled health, a profession's first rank, its words and pictures, and starting equipment from the rank. The Tavern's tables (`player_character` per world, `character_loadout` per campaign, F6a1a) exist. The local database holds no player characters, so the migration is empty, as C1a's was.

**The player's steps:**
1. At the table (frames 10, 13), a player with no character in this campaign sees **Make a character**; one with a character in the Tavern sees **Bring a character** as well (F6a1a, as today).
2. **Make a character** opens Character creation's steps, as `/join` has them today: choose a creature marked "Players can start as this"; roll its health (the player rolls; principle: players roll their own dice); choose a profession, then its first rank; then the creature page, filled in from the creature (the same page as C1a's, in a player's form: name, description, background, artwork; what the system lets a player change).
3. Saving makes the character **in the world, as the player's** (Q2), and joins it to this campaign. It's the player's in every later campaign on the world, through the Tavern.

**What the GM sees in Character creation** (its own world entry, frame 5; separate from Professions):
- the steps a player follows, as the world has them: which creatures players can start as (with a link to each in the Bestiary), the professions and their first ranks (link to Professions), how health is rolled, what each first rank starts with;
- a preview "as a player will see it": the player's form, filled in from the first playable creature, read-only.
- Nothing new to configure: everything shown is edited where it already lives (the playable mark, professions, ranks). Not inventing requirements.

**Joining a campaign or a run:** unchanged except where the character lives. A run reads the campaign's players and their characters (`campaign_player`), and a player's token comes in as today (the GM places it in play, F6P9). A character is in one campaign at a time (Q2).

**The Tavern:** as already built (F6a1a); in scope only in that a player's character now lives in the world, so bringing one from the Tavern reads the world's.

**Storage:** a player's character is made in the world's layer, authored by the player, and only that player (and the GM) can change it. `campaign_player.character_id` keeps pointing at it. **Migration:** one-time, moving player characters from campaign layers to the world; today's local data has none, so, as with C1a, I'd skip the script unless Loren says staging has some.

**Closing walkthrough: UW1.** With a test player's character made through Make a character and in the W3b test run, walk G1a by hand: zones and tripwires at their drawn edges, a 3 ft door, half a token's space from walls, the 5 ft gap. This needs a second account signed in as the player; I can't sign in, so Loren (or a test player account Loren signs in) plays the player's part.

**Out of scope:** new configuration in Character creation; the paper doll (EQ1); the review's leftovers (the rank's actions, a searchable Profession); rights beyond "the player and the GM can change it".

**Size:** about 1.5 points: the world entry and its preview, Make a character on the creature page in a player's form, the player's character in the world's layer (API, in memory and on PostgreSQL), checks, a walkthrough, one UX check against frame 5. UW1 is its own walkthrough after, about 0.5 points, with Loren playing the player.

**Frames:** frame 5 and frames 10 and 13 are approved and enough. The player's form on the creature page needs a small addition to frame 5's preview (the same page as 2c, player's fields), drawn first for Loren's approval, about 0.25 points.

**Questions:**
1. **Who can change a player's character once it's made:** the player and the GM? *Recommendation: yes, both (I haven't checked the old app on this).*
2. **What the player's form lets them change:** *Recommendation: what `/join` lets them change today (name, description, background, artwork), with the creature's other values copied and not editable by the player; the GM can change the rest.*
3. **UW1's player:** will you sign in a test player account for the closing walkthrough, or play it yourself? *Recommendation: you play it, with me guiding.*

**Loren's answers, 2026-12-23 07:50 UTC, word for word:**
1. Who can change a player's character after it's made: "both".
2. What the player can change: "this is a tough one, today there are a lot of things that a player has to change about their current character, in the beginning, equipment selection, background, etc., maybe a better approach would be to let the player do what they want and  require the GM to approve the character before play".
3. UW1's player: "test account i will sign in on the internal browser".

**Revised by answer 2** (neither the old app nor the docs define a character approval, so this is the smallest form that fits):
- The player's form is the whole creature page, filled in from the creature. The player changes whatever they want, equipment and background included.
- A new player's character is **waiting for the GM**. At the table and in the campaign's Characters, the GM sees it marked "Waiting for your approval" and has an **Approve** button. Until it's approved, it can't come into a run, and the player sees "Waiting for the GM to approve".
- Nothing else is added: no approval history, no field-by-field differences, no sending it back with a note. The GM can change the character (answer 1) or talk to the player first.
- **UW1:** Loren signs in a test player account in the built-in browser and plays the player, and I guide. I don't sign in.
- **Size:** about 2 points for C1c (it was 1.5). That covers the approval mark and the GM's Approve, the run refusing an unapproved character, and their tests. Frame 5's addition becomes the player's page plus the GM's "Waiting for your approval" row, about 0.25 points, drawn first for approval. UW1 stays at about 0.5 points.

**One question left:** does a change the player makes after approval need approving again? *Recommendation: no. Approval is once, before first play, and the GM can see and change the character any time.*

**Loren, 2026-12-23 07:56 UTC:** "reapproval required", "go".
- A change the **player** makes after approval puts the character back to "Waiting for your approval", and the GM approves it again. A change the GM makes doesn't need approving.
- While it's waiting, it can't be brought into a run, as before approval.
- **Order of work:** (1) draw frame 5's addition (the player's page, the GM's "Waiting for your approval" row and Approve) for Loren's approval; (2) build on `slice/c1c-character-creation`; (3) checks, a walkthrough, one UX check; (4) "merge it"; (5) UW1 with Loren's test player account.
- **Budget:** about 2.25 points, from the usage at the start.

**Frames drawn for approval (2026-12-23), on the spine page beside 2b and 2c** (Figma version saved first):
- **5b · Make your character** (3111:1388): the whole creature page in the player's view, with no world navigation or world guide; "Send to the GM"; under the intro, "Waiting for the GM to approve" and that a change after approval waits for the GM again.
- **5c · Waiting for your approval** (3111:1607): the campaign's Characters, where a player's row reads "Rowan's character · … · Waiting for your approval" with **Approve**.
- **The edge case, for Loren to confirm (in 5c's label):** a character already in a run when the player changes it stays in that run, and can't come into the next run until approved.
