# Personas

Draft 3, 2026-12-21, with Loren's answers to questions 2–11 recorded (see "Loren's answers" below; question 1 is next, in depth); for Loren's review (BACKLOG item W, step 1). Use cases come after the personas are approved.

**Why the product exists.** Loren, 2026-12-21: "This project exists to solve an overabundance of QoL issues with current VTT RPG systems, not add to that problem." Each persona is judged against that: what they must not have to do, wait for, learn or set up matters as much as what they can do.

**Evidence used:**
- **Product decisions:** the working agreement and its design reset, the green-field plan and scenarios ([greenfield-scenarios.md](greenfield-scenarios.md)), and the productization strategy.
- **How the old app was used:** the playtest notes R1–R19 (2026-11-25) and the Phase 2 play session (2026-12-04). R2 says "All players are remote".
- **Play tests:** Loren's of 2026-12-17 (BACKLOG item 70) and today's walkthrough ([ux-assessment-2026-12-21.md](ux-assessment-2026-12-21.md), whose findings are cited as B1, M5 and so on).
- **Roles the app has:** admin, GM, player and spectator, invitations, the Tavern, and the GM's "Play as".
- **Loren's standing rules:** players roll their own dice; roll results are either blind (only the GM sees them) or seen by the player and the GM.

**Marking:** every point is grounded (cited) unless it's marked *(inferred)*. Frustrations are split in two:
- **seen in this app:** grounded in the play tests;
- **known from other VTTs:** inferred, and open question 1 asks Loren which tools and what was hated.

Each persona has a ranked top three, so a screen can "anticipate the most important task". Each "done" is something that can be observed.

## The personas at a glance

| # | Persona or mode | One line | Basis |
|---|---|---|---|
| 1 | **GM: preparing** | First builds a world and campaign from nothing; then gets each next session ready, mostly by finding and changing things | Grounded |
| 2 | **GM: running a session** | Runs a session for six remote players, or alone to try out prep by selecting any character's token, without leaving the play screen | Grounded |
| 3 | **GM: after the session** | Recaps, corrects, awards and plans next week | Grounded in part (corrections, playback, R15); the rest inferred |
| 4 | **Player: weekly** | Plays one character from home; knows when it's their turn and what's asked, with nothing to learn but the game | Grounded |
| 5 | **Player: first time** | From the invitation to their first roll | Grounded (B1, M6, m5) |
| 6 | **Player: absent, late or dropped** | Misses tonight, arrives late, or reconnects mid-session, and catches up | Grounded in part (GM-plays, playback); mid-session joining inferred |
| — | **Constraints, not personas** | The platform admin; accessibility | See below |
| — | **Not yet personas** | Spectator, co-GM, separate world or system author, GM of several tables | Open questions |

Modes 1 to 3 are one person, the GM. They are split because each needs almost the opposite from a screen: prep has time and wants depth, the live table has no time and wants the one thing that's needed now.

## 1. GM: preparing

**Who.** Any GM, of any system, world, campaign or run: the product is a platform (Loren, answer 2). Loren is one: a GM with six experienced VTT players (answer 4). Nothing is carried over: current data is purged and every GM starts from a new world (answer 3), so the first journey is building one; after that, most prep is finding and changing things in what they've built.

**Context and devices.** Desktop first (visual-design.md). Prep sittings vary *(inferred)*, and the GM picks up again days later, so the app must open on where they left off.

**Top three, ranked:**
1. First time: get from a new world to a first session they can start, with the least set-up the game needs. Then, every week: find the thing they want to change and change it, in place.
2. See whether the next session is ready: the party, where they start, what's new.
3. Add something new (an NPC, a trap, a map) without leaving what they're working on to set up its prerequisites.

Also part of the campaign's design: its milestones, where the party earns advancement (answer 6).

**Frustrations seen in this app:**
- **Set-up chains:** a character needs a creature first, and a run needs publishing first, with no link to either (B2, M4). Loren: "setting up the preconditions … requires so much heavy lifting".
- **Inventory menus:** every content type at every level, mostly zeros, with no sense of what matters (M2; item 70, point 4).
- **Not knowing whether a change has reached the game:** publish, then update the run (B2).
- **Creating doesn't take you into what you made** (M1; item 70, point 2).

**Frustrations known from other VTTs** *(inferred; open question 1)*: losing track of what's live; long forms for stand-ins.

**Knows:** the game, the rules, the story. "World" and "campaign" are their own words.

**Shouldn't need to know:**
- "run", "pin"; and "version" or "publish" unless a journey shows they don't disrupt (answer 10, judged per journey);
- which page holds which content type;
- that a character "is built on a creature".

**How often:** prep before each session *(the cadence is inferred)*; small fixes constantly, sometimes mid-session (scenario 75).

**Done when:** from the campaign's home, a readiness check shows nothing blocking, and they started a session of it and tried the starting map by selecting a character's token (mode 2) without leaving that path.

**Anti-goals:**
- managing releases (unless answer 10's per-journey judgement keeps them);
- filling in fields a stand-in doesn't need;
- screens that are inventories.

## 2. GM: running a session

**Who.** The same GM, in a session of a run: live with six remote players on Discord (answers 4 and 7), or alone, trying out their prep. There's no separate test mode: "when a GM selects a character's token in a run session they see exactly what that token sees" (Loren, answer 11). Trying things out is why the reset was called: "it has become impossible for me to 'try it myself' because setting up the preconditions for something you add to a token in a level (darkvision) requires so much heavy lifting".

**Context.** One screen and their attention: the story, six people, the rules. Players may be absent at the start; the GM plays their characters until they join and take over (answer 8). Session length *(inferred)*.

**Top three, ranked** *(the ranking is inferred, to confirm)*:
1. Ask the right player for the right roll, and see the result land.
2. Show and move things on the map: tokens, the shown level, what's revealed.
3. Improvise: put something on the map, open a door, note a correction, without leaving the session.

**At a table of six** (answer 4): see all six at a glance (present, absent or GM-played, who owes which roll, results landing) without clutter.

**Absent players** (answer 8): the GM's screen shows which characters are GM-played; the GM acts and rolls for those characters (the one exception to players rolling their own dice). When the player joins late they take control at once: open roll requests and the turn pass to them with no steps for the GM, and they see the state as it is.

**Milestones** (answer 6): when the party reaches a milestone the campaign defines, advancement is awarded at the table.

**When trying out their prep alone** (the same session, no players): start a session, select a character's token, and see and do exactly what it would: the fog, darkness, darkvision, a trap's save.

**Frustrations seen in this app:**
- **A GM alone can't play:** a party needs another account (B1), "Play" doesn't play (B3), and a new world has no map until the map editor, publishing and updating the run.
- **Prep and play tools mixed on one page:** End run first, the clock, a dice roller and corrections (M5).
- **Dice clutter:** Loren, 2026-12-21: "the GM only sees results, otherwise the GMs screen gets too busy".

**Known from other VTTs** *(inferred)*: hunting through panels mid-scene; waiting on players to find the button.

**Done when:**
- every in-session action was taken from the play screen without navigating away;
- every roll they asked for came back without them touching it;
- they never rolled a present player's dice;
- they could always tell who was waiting on what;
- alone, from what they just made, they were in a session selecting a character's token in a few steps, and back to editing in one.

**Anti-goals:** modal chains during play; prep tools in play; a special test mode or a fake player just to try something.

## 3. GM: after the session

**Who.** The same GM, once the session ends.

**Top three, ranked** *(the order is inferred, to confirm)*:
1. See what happened: the recap, with the numbers (R15) and playback.
2. Fix what went wrong (corrections).
3. Note what's next for the following session's prep.

(Advancement is awarded at the table, at the campaign's milestones: mode 2.)

**Done when:** the recap is read, the corrections are in, and next session's prep has started from it.

## 4. Player: weekly

**Who.** One of the GM's players, playing one character, from home (R2). Loren's table: six players, all experienced VTT players (answer 4), so they know VTT conventions and expect them to be quick. Voice is Discord, outside the app (answer 7). Everything happens at the table: players do nothing in the app between sessions (answer 6). Their devices *(inferred: desktop or laptop)*.

**Top three, ranked:**
1. When something's asked of them (a roll, a turn), the screen shows it and what to do, with no searching, and it doesn't scroll away (R18).
2. See what their character sees, and nothing more.
3. Know their character: health, what they carry and can do, what they've found and been told.

**Advancement:** they receive it at the table when the party reaches a milestone, and apply it there (answer 6).

**Rules they rely on:**
- They roll their own dice, with the 3D dice. A blind roll says "This is a blind roll for GM's eyes only".
- Each request names its source, so two saves from two sources are two rolls.
- Nobody else rolls for them while they're present.

**Frustrations seen in this app:** the Tavern has no action (m5); the player's side was barely reachable today.

**Known from other VTTs** *(inferred)*: sheets to learn before playing; fiddly movement.

**Knows:** their character, and the game as the GM tells it.

**Shouldn't need to know:** worlds, campaigns, runs, versions; any GM tool; where things live.

**Done when:** they joined, played, and rolled when asked, and never asked the GM where a button was.

**Anti-goals:** managing anything; seeing the GM's information.

## 5. Player: first time

**Who.** Someone invited to the game for the first time. After the purge (answer 3), every player at Loren's table is a first-time player at once: the first session onboards a whole table of six together.

**Top three, ranked:**
1. Open the invitation, and be in.
2. Have their character, or make it at the table (answer 6: everything happens at the table), with only what the game needs.
3. Reach the table and make their first roll.

**Frustrations seen in this app:**
- An invitation is the only way in, sent from a cramped row (M6).
- After accepting, they join "from their home page" or the Tavern, which offer no action (m5).

**Done when:** from the invitation email to their first roll in the session, they never had to choose a world, campaign or run.

## 6. Player: absent, late or dropped

**Who.** A player who can't make the start of tonight's session, arrives after it has begun, or loses their connection. Loren (answer 8): "a session may start with an absent player with their character controlled by the GM, but they may join late and take control of their character at that time".

**Goals:**
- **Absent:** their character is looked after; the GM plays them (F6c1, "Mark anyone who can't make it as GM plays").
- **Late or dropped:** join in one step and take control of their character from the GM at that moment, seeing where things stand now.
- **Returning after missing sessions:** catch up in minutes when they join the session (playback; what their character found).

**Done when:** they knew where things stood before the GM finished saying hello.

## Constraints, not personas

- **The platform admin.** Today that's Loren; the role exists (the Admin badge, platform invitations). Admin controls never appear in prep or play. Operations (deploys, mail) aren't product UI. Backups belong to the GM, as campaign export (item 68).
- **Accessibility:** important, but not a v1 requirement (Loren, answer 9). Design choices shouldn't close it off (colour-vision differences in the fog and map colours, low vision, keyboard use).

## Not yet personas (open questions)

- **Spectator.** The role exists ("Let them watch"). Loren (answer 5): none at the table now, "but strong case for one in the near future". To define when it's next; designs shouldn't close it off.
- **Co-GM** *(inferred)*: nothing in the evidence has one.
- **A world or system author separate from the GM** *(inferred)*: rule-system authoring is out of scope for v1 (visual-design.md).
- **A GM of several tables** *(inferred)*: runs let a campaign be played more than once; whether one GM runs several groups is unstated.

## Loren's answers (2026-12-21)

1. **Which "current VTT systems", and what was hated?** Loren: "i want to dive deep on this question, let's do that after you have recorded my answers to the others". Next.
2. **Who it's for:** "this is platform concern, GM, any system, any world, any campaign, any run".
3. **First target:** "I want you to purge all current data (worlds, campaigns, runs), we're not carrying forward any baggage". Every GM starts from a new world.
4. **The real table:** "me as GM, 6 players, no spectators, all experienced VTTRPG players".
5. **Spectator:** "no spectators at my table right now, but strong case for one in the near future".
6. **Between sessions:** "everything happens at the table, GM awards advancement at defined milestones encoded in the campaign design".
7. **Voice:** "voice is out of scope for first version, we'll use discord".
8. **Late or reconnecting:** "yes a session may start with an absent player with their character controlled by the GM, but they may join late and take control of their character at that time".
9. **Accessibility:** "no, this important but not a v1 requirement".
10. **Versions and publishing:** "this depends on how much either approach disrupts the personal experiences". To decide per journey, judging each approach by how much it disrupts each persona's experience.
11. **Seeing as a character:** "wth is a 'rehearsal'? when a GM selects a character's token in a run session they see exactly what that token sees". So there is no rehearsal: trying out prep is part of mode 2, running a session.

## Still open

1. Question 1, in depth: which VTTs and what was hated (next).
2. Versions and publishing (answer 10): settled journey by journey once the use cases show where each approach disrupts.
3. "Any system" (answer 2) beside "rule-system authoring is out of scope for v1" (visual-design.md): how do they fit? Is v1 one system (Turn of the Century) on a platform built for any?

## Review and what changed

Draft 1 was reviewed by an independent design reviewer, as a desk review without real users: the UX Researcher role (`~/.agency-agents/design/design-ux-researcher.md`), reading the draft, the design reset, today's walkthrough and item 70. Draft 2 changes:

- **New modes:** the GM after the session and the first-time player. (Draft 2 also added a "GM rehearsing" mode, a made-up term Loren rejected; draft 3 folds trying out prep into running a session.) Mid-session joining and dropping out were added to the absent player.
- **The GM's first real use** (draft 2: the carried-over campaign; superseded by Loren's answer 3, nothing is carried over): draft 3 makes mode 1's first task building from a new world, then finding and changing things.
- **Ranked top threes** for every persona, so screens can anticipate the main task.
- **Observable "done"s** replace untestable ones ("nothing is missing", "nobody waited on the software").
- **The GM keeps "world" and "campaign"** as their own words. Only run, version, pin and publish are hidden; draft 1 hid every scope, which contradicted reuse.
- **Frustrations split** into "seen in this app" (grounded) and "known from other VTTs" (inferred). Unsourced facts (session length, table size, prep hours, devices) are now marked inferred.
- **The spectator** moved to "not yet personas". The admin became a constraint, and accessibility was added as one.
- **Five new open questions:** which VTTs, the first target, versions at all, voice, and joining late.

Draft 3 (Loren's answers): the product is a platform for any GM, system, world, campaign or run; no data carried over, so mode 1 starts from a new world; the table is six experienced players with Discord for voice; no between-session play, and advancement at the campaign's milestones; a late player takes over their character from the GM; the spectator is near future; accessibility isn't v1; the "rehearsing" mode is gone, folded into running a session (the modes renumbered 1–6).

Draft 3 review (UX Researcher, brief desk check against Loren's answers): advancement moved to the table (mode 2) and milestones into the campaign's design (mode 1); "version" and "publish" left to answer 10's per-journey judgement instead of hidden in advance; GM-played characters, the handover when a late player joins, and a six-player table at a glance added to mode 2; a whole table onboarding at once (mode 5); character creation and catching up happen at the table; "any system" vs v1's single system added to Still open.
