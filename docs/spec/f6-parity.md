# F6 against the old app (2026-12-19)

What F6 has built (F6a to F6b4a), compared with the old app's code, because the old app is the functional spec
([working agreement](../working-agreement.md), "One item at a time"). Pings (F6b4b) were matched to the old app first
and aren't listed. Nothing here is fixed yet.

Classes: **bug** (unintended: nothing records Loren approving it), **approved** (where Loren approved it), **known
loss** (a Proposed row already). "Old" is legacy/apps/web unless named; "plan" is [f6-tasks.md](f6-tasks.md). A
difference the plan describes without saying it departs from the old app counts as a bug.

Totals: 31 bugs, 17 approved (one in part), 6 known losses (rows 61–64), 1 same, 2 with nothing to compare.

## F6a: joining, invitations, lobby, check-in, begin and end

1. One invitation, joining by invitation, characters in the Tavern. Old: invite by email on Campaign › Players, "In the
   party" with "Played by". **Approved** (plan, Invitations and F6a1 reworked).
2. Leaving a run; the GM's "Take NAME out of the run". The old app had no runs. **Approved** (plan F6a).
3. Telling players a session is open. Old: a prompt on every page, checked every 10 s ("Session N is waiting for you" /
   "is under way", Not now, Join; lobby/JoinPrompt.tsx). New: one line on the Tavern character page, not live, not on
   home. **Bug.**
4. Presence. Old: automatic while the lobby or play page is open, lapsing 15 s after (gameSessions.ts). New: a Check in
   button for the whole session. **Bug.**
5. No player lobby and no way to the play screen. Old: "Waiting for everyone to join. The GM will begin the session.",
   who's present, then sent to play when the GM begins. New: no player page links to play. **Bug.**
6. A player kept out. Old: "The GM has left you out of this session." and play sends them back. New: they can check in
   again (overriding the GM), open play and move. **Bug.**
7. The GM's attendance list. Old: every player: "here", "not here yet", "GM plays", "here (GM was playing)", "left out";
   Add (GM plays), Remove (even someone present), Let in. New: different wording; "Keep out" only before a status is
   set; Undo. **Bug.**
8. Attendance during play. Old: from the Session tool while playing. New: only while the lobby is open. **Bug.**
9. Playing for an absent player. Old: "Play as NAME" switched the GM to them, "Back to GM". New: attendance only. **Bug**
   (in part: rolling for them is F6c).
10. Opening a session. Old: "Start new session" ends a running one (with summary) and always opens a lobby. New: refused
    while one is on; Begin works with no lobby. **Bug.**
11. Beginning. Old: takes the GM and the lobby's players to the full-screen play page. New: moves nobody. **Bug.**
12. The summary. Old: headed sections from snapshots (Time; Discoveries "revealed to A and B"; Objectives; Characters
    "health 10 to 4", "fell", conditions; Timers, Triggers, Flags; lib/sessionLog.ts). New: one line each ("Checked in:",
    "Revealed:", "Health: NAME 4"…). **Bug** for content and wording; the GM's own words **approved** (plan F6a).
13. Where summaries are read. Old: a Sessions page (date, "began at", lobby / in progress badges, headed summary). New:
    the log line only. **Bug.**
14. Ending asks "End session N?" with a Summary field; old ended at once. **Approved** (plan F6a).

## F6b1: the play screen, fog and light

15. Layout from Figma. **Approved** (decision 3).
16. Play before a session begins. Old: players to the lobby, the GM to Sessions. New: the map with a chip. **Bug.**
17. The map image. Old: background, map image and tiles. New: colour and grid only. **Bug.**
18. Pan and zoom. Old: drag to pan, wheel to zoom. New: −, +, Fit; no pan. **Bug.**
19. Explored areas remembered. **Known loss, row 62.**
20. Sight range. Old: 500 grid units (~2,500 ft, lib/sight.ts); new 1,000 ft. **Bug** (minor).
21. Darkvision and blindness. **Approved**: in F6c.
22. Token art: **approved** (U3d). Skull at 0 HP, hidden ring, allegiance: **known loss, row 64.**
23. Others' walks. Old: a token walking into view shown partway, frame by frame. New: its route only if all of it is
    seen, else it jumps; a token seen only partway along one's own walk is never shown. **Bug.**
24. Wall lines for the GM only. **Approved** (map parity F).
25. The level the GM sees, no switching. **Known loss, row 63.**
26. Sound. **Known loss, row 61.**
27. Spectators: the old app had none.
28. "At the table" lists and counts the whole party, present or not; old listed presence. **Bug** (minor).
29. Empty-map wording. Old: "No current map: mark the party start area on a location's map (Tokens layer)." and "The
    session has begun. The GM is placing you on the map…". New: other wording. **Bug.**

## F6b2: free movement, the GM moving tokens, watching

30. Walks played everywhere at pace; fog clears as it goes (bug 48). **Approved.**
31. Starting a walk. Old: Move on in the Actions panel ("Move: click anywhere you've seen to walk there"), then one click
    walks. New: click, then "This spot · N ft away", Move here / Cancel. **Bug.**
32. Where one may walk. Old: anywhere seen now or before, by a route through seen spots. New: only in sight now, routes
    through unseen places. Remembered spots: **known loss, row 62**; routes through the unseen: **bug.**
33. Running (a Run toggle, running speed). New walks only. **Bug.**
34. Windows and impassable hazards block walking in the old app (engine movementBlockers, creatureChanges). New: walls and
    closed doors only. **Bug.**
35. Refusal wording. Old: "Only during a session", "You haven't seen that spot", "You can't get there", "You're not on
    the map yet". New: other wording. **Bug.**
36. The GM moving a token. Old: hold 350 ms on it, drag and drop, moved at once (no route, no traps), or act as it and
    walk. New: pick, spot, Move here; walks its route, can be held. **Bug.**
37. The GM as a token. Old: click a token to act as it; a creature through its own eyes; a present player watch-only
    ("Watching NAME (they're playing: look, don't touch)", "Back to GM"). New: "Watch as" party characters. Party:
    **approved** (map parity J); a creature's eyes: **bug.**

## Token placement in a run

38. Setting out the party. Old: at the first session the GM clicks inside the start area for each ("Place the party.
    Click inside the green start area to place NAME (player)."). New: automatic, 5 ft apart, including the GM's own
    characters. **Bug.**
39. A leaving character's token is taken off: nothing to compare.
40. Updating a run's version sets every token back to its start. Old behaviour **not verified.**

## F6b3: walks cut short

41. Holds wait for the GM; the player sees "Waiting for the GM". **Approved** (2026-12-16).
42. Someone coming into view stops a party walk (the old app didn't). **Approved** (2026-12-16).
43. What a stop applies. Old: the trap's damage, save and effects, and "You activated a trap (X)! Roll your DEX save."
    New: nothing; the GM steps in. **Approved deferral** (F6c–F6e).
44. Which triggers and hazards stop. Old: only a trigger with a stop outcome or a hazard set to stop; others go off and
    the walk goes on (play/walk.ts). New: every one entered stops; the hazard's `stops` is ignored. **Bug.**
45. End-of-move triggers and hazards (old checked where a walk ended). New: enter only. **Bug.**
46. Script triggers stopping a walk. **Approved deferral** (F6d).

## F6b4a: "Go to …?"

47. It replaces the GM's hold. **Approved** (2026-12-19).
48. How it's asked. Old: a dialog "Go to X?" with "Stay here" and "Go to X"; log "NAME went to X" only. New: a box with
    Go and Stay; extra log lines "reached the way to X", "stayed". **Bug** (wording).
49. Stay. Old: steps the token back off the link to where it came from. New: leaves it on the link. **Bug.**
50. No link back. Old: refused, "The way to X isn't finished: the GM needs to draw its way back", and logged "NAME
    couldn't go to X: it has no level link back here". New: arrives at the same spot. **Bug.**
51. Arriving on the link back. **Same.**
52. The GM answering for a present player's character. Old: only the token being acted as; a GM watching a player can't
    act. **Bug.**

## Fixing them: F6P in slices (approved 2026-12-19)

1. Getting to the table (3, 4, 5, 6, 11, 16). 2. Your attendance and sessions (7, 8, 9, 10, 28). 3. Session summaries
(12, 13). 4. The map in play (17, 18, 20, 29). 5. Walking (31–35). 6. Walks cut short (23, 44, 45). 7. Level links
(48–50). 8. You and tokens (36, 37, 52). 9. Placing the party (38).

Slice 1's differences from the old app, as Loren decided (2026-12-19):
- (a) A player can have different characters in different runs at once, so the prompt and the home page line name the
  run and the character: "Session 3 of Undercity is waiting for Wren" / "… is under way for Wren"; one prompt per run.
- (b) Approved: presence is kept by the API, not written to the run's events every 3 seconds; who was present is
  recorded once, when the GM begins.
- (c) Approved: the pages take the documented look (U1 parts), not the old app's logo and styling.

Slice 2's differences from the old app, as Loren approved (2026-12-20):
- (a) The attendance list shows the run's party (players whose character is in this run), not every campaign player.
- (b) The GM's lobby line points at Play as: "Waiting for the players to join. They join from their home page. Mark
  anyone who can't make it as GM plays, then use Play as in the game to play for them."
- (c) "Start new session" asks for the GM's summary words for the session it ends, as End session does.
- (d) The "Playing as NAME" banner is on the play screen only (where Play as is offered).

Slice 2's tasks (F6P2): Begin only from an open lobby; "Start new session" ends a running session (with its summary)
and opens the next lobby; attendance set during play; the old states, dots and buttons (Add (GM plays), Remove, Let in)
in the lobby and in "At the table" during play, which counts those here; a player removed during play goes to their
lobby; "Players you play" with Play as, the banner with Play as for the others and Back to GM; the API lets the GM play
as a player only while marked GM plays, and their moves, pings and answers count as that player's. Begin already leaves
the GM on the play screen, where the new app keeps the GM's lobby.

Slice 3's decisions (Loren, 2026-12-20): approved (a) an "Attendance" section (checked in, played by the GM, sat out,
counting changes made during play), (b) the GM's words in a "Notes" section, last, (c) the old sections for conditions,
timers, triggers and flags left out until each feature is built, (d) sessions ended before F6P3 keep their one-line text
under Notes. Rejected (e): "sessions is for enumerating sessions, a dedicated session page is for the current session",
so the old shape stays: the Sessions page lists sessions (an ended one opens to its summary and has "Open session"), and
each session has its own page, as the old run/[run]/(gm)/sessions/[id] page: "Sessions / Session N", the day it started,
a lobby or ended badge; in the lobby Begin session (to the play screen), the GM's line and every player's attendance,
refreshed every 3 seconds; a running session's page goes to the play screen; an ended one shows its Summary. The old
page's CalendarPanel and ScriptConsole land with F6d, its TriggersPanel with item 66. "Start new session" goes to the
new session's page; the play screen links to the lobby while it's open, and to Sessions.

Slice 4's decisions (Loren, 2026-12-20): approved (a) the GM's empty-map line "No current map: mark the party start
area on a level in the campaign's Maps, publish a version and update the run to it."; (b) kept off the play screen
before Begin, the GM's run controls that live only there (the clock, rolls, corrections, End run, the map version,
playback and spectators) are on the session page while it's a lobby (and on Sessions with no session open or running,
so an ended run keeps its playback); (c) left out: viewing another level (row 63), remembering explored areas (row 62),
token art (U3d), and side-on maps without fog (side-on maps are descoped). Slice 4 builds: the map image and tiles
under the fog and tokens; the old pan and zoom (wheel toward the pointer, 25%–800%; drag to pan, the GM right-drags;
"Scroll to zoom · drag to pan", the zoom percentage, Reset view); sight 2,500 ft; the old empty-map words; and the GM
sent to the open session's page, or Sessions, until play begins.

Slice 5's decisions (Loren, 2026-12-20): approved (a) the Actions panel holds only Move and Run for now; (b) only
hazards that start active block walking; (c) the old refusals for side-on maps and encounters are left out. Loren:
"don't let the deferred work get lost". Each is in the Deferred list below, and copied into where it now belongs.
Slice 5 builds: a player's Actions panel with the old Move ("free") and Run tiles and their hover words, one on at a
time, and one click walks (or runs) there; routes only through what the walker sees now; Run at the creature's running
speed ("No running speed" without one); windows, Impassable terrain and hazards that start active, and Deep ones for
non-swimmers block walking (sight unchanged); the old refusals "Only during a session", "You haven't seen that spot",
"You can't get there", "You're not on the map yet", "You can't move", "You can't run". It defers nothing new.

Slice 6's decisions (Loren, 2026-12-20, "agreed"): (a) for now a trigger or hazard that goes off without stopping the
walk only records that it did ("⚡ NAME (activated by WHO)." / "WHO activates NAME."); its steps and a hazard's damage
come in F6d, the walker's save in F6c; (b) left out: harm every 6 seconds in a hazard, hidden tokens given away by a
passing walker and auras (F6d), followers moving alongside (F6b4c); (c) those lines go in the GM's log only until
(a)'s pieces arrive. Slice 6 builds: only a trigger with a Stop step or a hazard set to stop cuts a walk short; the
others go off and the walk carries on; end-of-move triggers and hazards where a walk ends; another token's walk shown
only along the stretches the character sees.
Built (F6P6): a `WentOff` event and the GM's log lines; "once" keeps its meaning as now (once for anyone); another
token's walk is judged moment by moment, from where the player's character was (along its own last walk, timed by
when each walk was recorded) when the other token was at each point (Loren, 2026-12-20: "Match the old app"); hazards
can't catch at the end of a move yet (the hazard editor has no such moment).

## Deferred (every F6P deferral, and where it now belongs)

Kept by each F6P slice (Loren, 2026-12-20): a slice's report adds its deferrals here and copies each into its target
(the F6 slice in docs/spec/f6-tasks.md, or the BACKLOG item's details). Merged F6P slices don't build these.

| From | What | Now belongs to |
|---|---|---|
| Parity 5 (slice 1) | The GM rolling for an absent player's character | F6c |
| Parity 21 | Darkvision and blindness in a player's sight | F6c |
| Parity 22 | Token art | U3d |
| Parity 22 | A skull at 0 HP, the hidden ring, allegiance on tokens | Row 64 |
| Parity 19, 32 (slices 4, 5) | Explored areas remembered, and walking to (and through) places seen before | Row 62 |
| Parity 25 (slice 4) | The GM showing another level in play | Row 63 |
| Parity 26 | Sound in play | Row 61 |
| Parity 43 | What a stop applies: a trap's damage, save and effects, "You activated a trap (X)! Roll your DEX save." | F6c (the save), F6d (effects), F6e |
| Parity 46 | Script triggers stopping a walk | F6d |
| Slice 3 (c) | Summary sections for conditions, timers, triggers and flags | Each with its feature: F6d (effects, timers, triggers, flags) |
| Slice 3 | The session page's calendar panel and script console | F6d |
| Slice 3 | The session page's triggers panel | Row 66 |
| Slice 5 (a) | Actions tiles Search, Use, Interact, Assist, Hide, Improvise | F6d |
| Slice 5 (a) | Actions tiles Follow, Pursue, Evade (standing orders) | F6b4c |
| Slice 5 (b) | Dormant hazards set off, and hazards switched on or off in play, blocking walking | F6d (triggers and scripts), F6e |
| Slice 5 (c) | "In an encounter, movement is limited" (walking refused in an encounter) | F6e |
| Slice 5 | The GM's own walking (one click, as the token acted as) | Done in F6P slice 8 (2026-12-20) |
| Slice 6 (a) | A trigger's steps when it goes off (doors, lights, effects, hazards on or off, reveal), and a hazard's damage and effects | F6d |
| Slice 6 (a) | The walker's save and "You activated a trap (X)! …" when something goes off | F6c |
| Slice 6 (b) | Harm every 6 seconds while standing in a hazard ("still burning…") | F6d |
| Slice 6 (b) | Hidden tokens given away by a passing walker | F6d |
| Slice 6 (b) | Auras brought up to date by a walk | F6d |
| Slice 6 (b) | Followers, pursuers and evaders moving alongside a walk | F6b4c |
| Slice 6 (c) | Players told what went off (the lines are the GM's for now) | F6c, F6d |
| Slice 6 | Hazards catching where a move ends (the hazard editor offers no end-of-move moment) | F6d |
| Parity 5 (slice 1) | The GM rolling for an absent player's character | Done in F6c1 (2026-12-21): Play as, then the player's Roll |
| F6c1 | Assist's advantage, and the rolls for picking a lock, Search and Hide | F6d |
| F6c1 | Advantage and disadvantage on asked rolls (every asked roll is "No advantage" for now) | F6c2 |
| F6c1 | A slow present player rolled for by the GM | F6e |
| Slice 6 (a) | The walker's save and "You activated a trap (X)! …" when something goes off | Done in F6c3 (2026-12-21) for hazards with damage |
| F6c3 | "You activated X." for a hidden trigger with no save, and players told what went off without a save | F6d |
| F6c3 | A hazard's effects, and effects rolling their own save from the same throw | F6d |
| F6c3 | The GM's creatures' health in the run (a hazard's damage on them is logged only) | F6e |
| Slice 8 | In an encounter, clicking someone who plans this round (on the map or in the turn order) opens their planning | F6e |
| Slice 6 (Loren: "Defer it, merge now") | The old "once for each creature" choice (its Trap preset's), beside once and every time, in the trigger and hazard editors | U3d |
| Slice 6 | Walks honouring "once for each creature" | F6d |
| Slice 4 (c), 5 (c) | Side-on maps: no fog, "Not on side-on maps yet" | Descoped (Loren), not deferred |

## To become system rules

Loren, 2026-12-20: a second stream is writing the rules as a system bundle (branch `system-bundle-dry-run`,
packages/engine/src/system/). F6P has hard-coded these in the API's play code (apps/api/src/f6b.sight.ts), where the
bundle, written from the engine package, can't see them. Each moves into the bundle when the system work reaches it,
and the F6P behaviour below is its spec. The system stream takes movement and sight from apps/api as well as the engine.

| Rule | Where it is now | F6P behaviour (the spec) |
|---|---|---|
| What blocks walking | `walkBlockersOn` | Walls, closed doors and windows (windows let sight through); the edges of terrain, and of hazards that start active, marked Impassable; Deep ones for a creature with no swimming speed (F6P5). The bundle's terrain trait property "routes avoid" is the match. |
| Speeds | `speedsOf`, `walkingPace` | Walking, running and swimming from the creature's movement, in ft/s; no creature: 5 and 10 ft/s; movement set without running: Run refused, "You can't run" (F6P5). |
| How far anyone sees | `SIGHT_FEET` | 2,500 ft (the old 500 squares), cut by walls, closed doors and light (F6P4). |
| What stops a walk | `stopOf`, `passedBy` | A trigger with a Stop step or a hazard set to stop holds the walk for the GM; others go off as the walker passes and are logged; end-of-move triggers go off where a walk ends (F6P6). |
| How often a trigger or hazard fires | `stopOf` (`firedFor`) | Once (then spent, for anyone) or every time; the old "once for each creature" is deferred (F6P6). |
| Reaching a level link | `stopOf`, `answer` (offers) | The walker stops on it and is asked "Go to X?" with "Stay here" and "Go to X"; Stay steps them back to where they were just before it; the log says only "NAME went to X" (F6P7). It stays a choice under the system (Loren, 2026-12-20: "this still needs to be a choice under the new system"). |

Slice 7's decisions (Loren, 2026-12-20): approved (a) the "Go to X?" dialog in the app's own dialog design, with the old
words; (b) who answers stays as today until slice 8 (the walker's player, or the GM for any token). Item 50 dropped:
"in some map levels there won't be a link back don't treat this as a requirement", so Go with no link back arrives at
the same spot on the other level, as today (a difference from the old app's refusal, approved). Slice 7 builds the old
dialog ("Go to X?", "Stay here", "Go to X"), Stay stepping back to where the walker was just before the link, and the
log showing only "NAME went to X". It defers nothing new; level links are on "To become system rules".

Slice 8's decisions (Loren, 2026-12-20): approved (a) "Move here" goes, "if this only means a GM moving a token": the
GM moves a token by holding and dragging it, or by acting as it and clicking; players keep their own Move and Run;
(b) "Watch as" stays beside clicking a token; (c) the acting-as bar follows the documented design, with the old words.

Slice 9's decisions (Loren, 2026-12-20: "slice 9 is approved, continue"): approved (a) the "Place the party" prompt in
any session whenever a player's character has no token (the old app asked only in the first session); (b) runs under
way keep their tokens; (c) the prompt in the documented design, with the old words. Slice 9 builds: no character set
out automatically (when a run is made or a player joins; the GM's own characters are placed in the map editor); for the
GM in a session, the start's level, the green start area and "Place the party. Click inside the green start area to
place NAME (PLAYER).", a button for each still to place; a click inside places them, kept wholly inside the area ("NAME
was placed" in the GM's log); outside: "Click inside the green start area."; updating a run's version keeps placed
characters where they are. It defers nothing new.
