# UX/UI assessment: from a new world to a party (2026-12-21)

Loren asked for this on 2026-12-21: "start from nothing, create a new world, create a new campaign in that world, create a new run, and form a party to play in that run". The aim is to focus on what a GM or player expects to be able to do.

**How it was done:**
- I did one walkthrough on `main` at http://localhost:3100, in the desktop app's built-in browser, signed in as Loren (admin and GM). I worked as a GM would, without using knowledge of the code.
- An independent reviewer read the evidence afterwards. It took the roles of the UX Architect and the persona walkthrough (`~/.agency-agents/design/design-ux-architect.md` and `design-persona-walkthrough.md`), and its think-aloud and ranking are folded in below.
- The screenshots are in [ux-assessment-2026-12-21/](ux-assessment-2026-12-21/).
- This is qualitative: one walkthrough and one reviewer. Treat the findings as strong hypotheses to check with real GMs and players, not as measurements.

## Summary verdict

**A GM can't get a game going alone.**
- The world, the campaign and the run were made, though the run only after an unannounced detour.
- The party could not be formed. A party fills only when another person accepts an emailed invitation and joins from their own home page. The GM can't seat a character, mark one as GM-played before anyone joins, or try the game themself.
- Even with a party, there would be nothing to play on: a new world has no map, and the run's "Play" button leads to the Sessions page, not a play screen.

**Along the way, the app never says what to do next:**
- Creating something leaves you where you were.
- Every scope shows a long menu of content types, mostly zeros.
- Prerequisites appear as errors or dead-end sentences with no action.
- Publishing a version is a hidden gate before the first run, and again for every content change after it.

Loren expected the app to be scattered, un-cohesive and inefficient. That holds for this journey: its pieces work one by one, but nothing joins them into a path a GM would follow.

## The journey, step by step

| Goal | Steps (pages · actions) | Dead ends / backtracking | Result |
|---|---|---|---|
| New world | 1 page · 2 actions (+1 click to open it) | The create field sits at the bottom of Home; after creating, I stay on Home | Made, but not taken into it |
| New campaign | 2 pages · 3 actions | The world page has no "start a campaign"; I used the tile | Made; it opened on **Items** |
| New run | 4 pages · 9 actions | First try refused: "Publish a version of this campaign first"; no link; the typed name was lost; I guessed "Versions" in the header | Made on the second try |
| One character in the run | 7 pages · ~16 actions | "A character is built on a creature" (no link) → Bestiary → creature form → character form → publish v2 → Runs → Update → confirm | Made; the GM gets a "Roll 1d8" button for its health |
| Form the party | 4 pages · 0 possible actions | Run Characters: "Players join from their Tavern"; Players: an email invite only; the lobby: "No players' characters are in this run yet" | **Blocked** |
| Play | 1 click | "Play" opens the run's Sessions page; Map: "No tokens yet… in the campaign's Maps" (the menu says Atlas) | Nothing to play |

**The steps in detail** (screenshot numbers in brackets):

1. **Home [01].** It lists the existing worlds, each with nested campaign and run cards. The only "create" is a small "World name" field with a "New world" button below every world.
2. **New world.** "Ravensmoor is ready." appears under the field, and I stay on Home. The world joins the list with "No campaigns yet." and no action.
3. **World page [02].** The left menu has ten content types (Atlas, Bestiary, Items, Characters, Effects, Rules, Discoveries, Objectives, Media, Campaigns). The same ten appear again as tiles, each showing "0 things". "Versions: Not published yet" is shown with no explanation. Nothing says what to do first.
4. **Campaigns.** A good empty state explains what a campaign is. The header's Rename and Versions are the world's, though the page is about campaigns.
5. **New campaign.** It stays on the list, with the card "Not pinned to a version yet."
6. **Opening the campaign [03]** lands on its Items page. There's no campaign overview, and the menu repeats most of the world's types (Atlas, Bestiary, Items, Characters, Effects, Rules, Discoveries, Objectives), plus Players and Runs.
7. **Runs.** It's laid out differently from Campaigns: a plain form on the left, not an empty-state card with the action in the header.
8. **New run [04].** It's refused in red: "Publish a version of this campaign first: runs play a published version." There's no link, and the name I typed was cleared.
9. **Versions** (a guess) has Publish version and a confirm dialog. The result is "Version 1 published · On no world version". The world was never published, and nothing says whether that matters.
10. **Run page [05].**
    - The run's name appears twice, and so does the breadcrumb.
    - The first button is a red **End run**.
    - Then come the clock, a dice roller, "Add a correction", Play back, Campaign version and Spectators.
    - Nothing on it is about players or the party.
11. **Run Characters.** "The party: No player has joined this run yet. Players join from their Tavern."
12. **Players [06].** It's one cramped row: "Their email", "Their name (if they're n…" (the placeholder is cut off), a run choice, a character choice, and "Invite to this campaign". It sends an email, so I didn't use it.
13. **Add character [07].** "A character is built on a creature. Add a creature to this campaign or its world first." There's no link.
14. **Add creature.** It's a long form with four tabs and seven movement rows, just to say "Human".
15. **Add character.** It shows "Change for this character" on every field, and Save is at the very bottom.
16. **The run doesn't have her** [08]. I had to publish version 2, go to Runs, see "Version 2 is available", then Update and Update to version 2.
17. **Run Characters [09].** Wren Ashby has a "Roll 1d8" health button for the GM. The party is still empty, and there's no way to give Wren to a player or play her.
18. **Play** opens the Sessions page. **Start new session [10]** gives a lobby: "Waiting for the players to join… Mark anyone who can't make it as GM plays". There's no one to mark, and the rest of the run page repeats below it.
19. **Run Map [11].** "Place creatures and characters, or the party's start, on a level in the campaign's Maps…" The menu calls it Atlas. "Moving tokens comes with play" is out of date.
20. **Tavern [12]** (the player's side) has one old test character and no action on its card.

**For comparison, the old app (legacy)** used the same nested dashboard. Its "New world" was a button at the top beside "Your worlds" (`legacy/apps/web/app/(app)/page.tsx`), not a field at the bottom. I compared only the dashboard; the rest of the old flow wasn't walked today.

## Findings by severity

**Blockers**
- **B1. A GM working alone can't form a party** [09, 10].
  - Expected: to seat characters in the run, invite players from there, or mark a character as GM-played and start.
  - Found: the party fills only through an emailed invitation accepted from another account. The lobby's "Mark anyone… as GM plays" has no one to mark.
  - Why it matters: the core promise, playing with a party, can't be reached or even tried out.
- **B2. Publishing is a hidden gate** [04, 08].
  - Expected: "New run" just works.
  - Found: an error with no action, and the typed name lost. After that, every content change needs publish, then update the run: three trips to put one new character in play.
- **B3. "Play" doesn't play** [11].
  - Found: the one amber action opens the Sessions page. There's no play surface to reach and no map to play on, and the empty-map text points to a "Maps" that the menu doesn't have.

**Major**
- **M1. Creating something never takes you into it** (world, campaign). This is play test item 2, still open.
- **M2. The world page has no overview** [02]. Its tiles repeat the left menu, and nothing says what to do next. These are play test items 3 and 4, still open.
- **M3. The campaign opens on Items** [03] when it needs a home: its status, its players, its runs, and the next step.
- **M4. Prerequisites are dead ends** [07, 04, 11]. "Add a creature first", "Publish a version first" and "on a level in the campaign's Maps" have no link or action.
- **M5. The run page is a control dump** [05]. The name and breadcrumb appear twice, the destructive End run comes first, the dice roller and clock sit in prep, and the party is missing.
- **M6. The invite row is unreadable** [06]. It's four unlabelled inline controls with a cut-off placeholder, the run choice is tied to the invite, and nothing says that an email is sent.
- **M7. Home is a tree of nested cards** [01]. Creating is buried, and there's no "carry on where you left off". This is play test item 1, still open.
- **M8. Dice that belong to a player have a GM button.** On run Characters, the GM sees "Roll 1d8" for the character's health. Loren's rule is that players roll their own dice; the GM should roll only for creatures, or for a player who is absent.

**Minor**
- m1. Run creation and campaign creation use different layouts.
- m2. "Not pinned to a version yet" and "On no world version" are jargon, with no consequence explained.
- m3. The creature form is heavy for a stand-in.
- m4. Save is far below the fold on the character form.
- m5. Tavern cards have no action.
- m6. "Moving tokens comes with play" is out of date.

## The 13 play-test items (BACKLOG item 70): which still stand

This walkthrough didn't make a location or a map, so items 5 to 13 weren't retested.

| # | Item | Today |
|---|---|---|
| 1 | Confusing dashboard; New world buried halfway down | **Stands** (the create field is now at the very bottom) |
| 2 | Creating a world only adds it to the list | **Stands**, and the same holds for campaigns |
| 3 | World tiles duplicate the left menu; it needs an overview | **Stands** [02] |
| 4 | No thought for the GM's workflow | **Stands**: the whole journey above |
| 5–13 | Locations, levels, the map editor, media, trigger wording | Not retested (no location or map made) |

## Cohesion problems across the structure

- **The scopes overlap and look alike.**
  - The campaign menu repeats most of the world's menu, and the run repeats Characters, Discoveries and Objectives.
  - Only one sentence ("What you change here is this run's only") says which scope you're editing.
  - The header (Rename, Versions) looks the same at every level.
- **There are two version systems with a hidden link between them.** World and campaign versions are published separately, and "On no world version" is never explained. A GM thinks in terms of prep and the live game, not releases.
- **The names drift.**
  - The menu says Atlas, but the help text says Maps.
  - "Play" opens Sessions.
  - Run, session and lobby are all live terms with no explanation.
  - "Tavern" sounds like a place in the game.
- **People live in three places.** Players are invited per campaign, the party belongs to the run, and joining happens in the player's Tavern. No screen shows who plays which character in this run.
- **Back links each go somewhere different.** The run's goes to the campaign's Runs list, the campaign's to the world's Campaigns, and Home links straight into runs.
- **Each list's create action sits somewhere different:** bottom of the page (Home), top right (Campaigns, Bestiary), left (Runs), header (Items).

## Recommendations

**A restructured core flow:**
1. **Home:**
   - "Carry on" (the last session or run) at the top;
   - a prominent **New world** button;
   - worlds as a compact list;
   - "Games you play in" in its own section.
2. **New world, then the world overview:**
   - a setup checklist (a place with a map, a creature, characters), each item linking to its editor;
   - **Start a campaign**;
   - counts, but no duplicate tiles.
3. **New campaign, then the campaign overview**, which is where you land (not Items):
   - a **party** panel: invite with a copyable join link, seat characters, mark them GM-played;
   - its runs, and **Start a run**;
   - the campaign's own additions under one group, not a second full menu.
4. **Start a run** in one step:
   - publishing is built in ("Publish and start"), described in plain words;
   - choose which party members play.
5. **Run home (prep):**
   - the party, as player and character pairs with each one's state (invited, joined, GM-played);
   - a "ready to play" check (map, start positions);
   - **Start session** as the main action, with End run in a menu.
6. **Play:**
   - the map-first play screen (Figma's play shell, with a tools panel);
   - the lobby over it, showing who has joined;
   - dice and the clock in the tools panel.
7. **Content changes during a run:** one "Changes not in this run yet: Update" notice, in place of three separate trips.

**The five highest-value changes, in order:**
1. **A party the GM can form:** seat characters, mark them GM-played, and invite with a join link. This unblocks B1 and lets a GM play solo to try things out.
2. **Fold publishing into the actions:** "Publish and start run", and a changes-pending notice. To the GM, world and campaign versions appear as one. This fixes B2 and m2.
3. **"Play" opens the play screen**, even when it's empty, with "Place the party on a map". This fixes B3.
4. **Overview pages for the world, the campaign and the run**, each with a next-step checklist; creating something takes you into it. This fixes M1–M3, M5 and M7.
5. **Every prerequisite message becomes an action** (create in place, or a direct link), and the names are settled (Atlas, Play, Tavern). This fixes M4 and the naming drift.

These touch navigation decisions made in U0 and the Figma file ([visual-design.md](visual-design.md)). Settle them in the UI/UX thread before building anything; this document proposes and doesn't change code.

## Test data I made (nothing deleted)

- **World:** Ravensmoor.
- **Campaign:** The Drowned Bells.
- **Creature:** Human (campaign scope).
- **Character:** Wren Ashby.
- **Campaign versions:** 1 and 2.
- **Run:** Night one, updated to version 2, with Session 1 opened as a lobby (not begun).
- No invitation was sent.
