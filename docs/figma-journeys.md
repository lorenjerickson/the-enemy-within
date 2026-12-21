# Figma journey pages

BACKLOG item W, steps 5 onward. Loren, 2026-12-21, on the decision card "Start reorganising your Figma file now, beginning with the spine?": chose "Start with the spine" ("New journey pages are added to your Figma file, and your existing pages and screens are left untouched until you approve the new ones").

The views follow the approved [views.md](views.md), the guides follow [quick-start-guides.md](quick-start-guides.md), and the look follows Figma's foundations (see [visual-design.md](visual-design.md)).

## Page 1: Journey: From nothing to your first session

Figma: https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust?node-id=3049-1358 (the prototype flow starts at "Home · first run").

- **What was added:** one new page, with nothing else in the file changed.
- **Frame size and order:** every frame is 1920 × 1080 (16:9), laid out in journey order. A label above each frame gives its view, its one responsibility, and how you arrive and leave.
- **Ultrawide checks:** two frames at 2560 × 1080, one for Location and one for the GM's session.

| # | Frame | Persona | What it shows | Guide |
|---|---|---|---|---|
| 0 | Home · first run | GM | A welcome, one line on what a world is, and "Create a world" | Right drawer: the spine, on step 1 "A system to play" |
| 1 | New world | GM | The name field, then "Played on": shared systems as cards with one line each (Turn of the Century is selected) | Right drawer: "Build a world", step 1, marked as part of the spine's step 2 |
| 2 | World home | GM | First missing thing first ("Harbour Ward has no map yet", with "Add the map"), then one tile each for locations, characters and creatures, character creation, items and discoveries, each with a count and what's missing | "Build a world", step 2 |
| 3 / 3b | Location · Harbour Ward (and its ultrawide check) | GM | The map fills the screen, with its header and scale. A notice reads "no walls or light yet, so tokens see everything", with "Make the map behave". Below: "Place a character or creature" and "See it as the party will" | "Build a world", step 3 |
| 4 | Map editor | GM | Only map tools: a rail with walls, light and areas, opened on walls. Also the walls tools, the token's view, and "Done" | "Build a world", step 3 |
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
| Location | Make the map behave | Map editor |
| Map editor | Done | Location |
| Location | See it as the party will | Session, alone |
| Session, alone | End | Location |
| New campaign | Create campaign | Campaign home |
| Campaign home | Add a discovery, or the Discoveries tile | Discovery |
| Campaign home | The Cast tile | Cast |
| Campaign home | The table tile | The run's table |
| The run's table | Start session | Session zero |

## Built from the design system, and gaps

**Used as they are:**
- the Ember & Brass variables, for every colour;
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
- **The fog's hard edge:** a placeholder for what a token sees. The real edge comes from the map's walls and light.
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
