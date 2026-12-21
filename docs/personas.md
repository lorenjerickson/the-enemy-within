# Personas

Draft 2, 2026-12-21, for Loren's review (BACKLOG item W, step 1). Use cases come after the personas are approved.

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
| 1 | **GM: preparing** | Gets next session ready between sessions, mostly by finding and changing things in a campaign that already exists | Grounded |
| 2 | **GM: rehearsing** | Tries their own prep alone, on the map, as a character, with no players and no invitations | Grounded (the reason for the reset; B1) |
| 3 | **GM: running the table** | Runs a live session for remote players without leaving the play screen | Grounded |
| 4 | **GM: after the session** | Recaps, corrects, awards and plans next week | Grounded in part (corrections, playback, R15); the rest inferred |
| 5 | **Player: weekly** | Plays one character from home; knows when it's their turn and what's asked, with nothing to learn but the game | Grounded |
| 6 | **Player: first time** | From the invitation to their first roll | Grounded (B1, M6, m5) |
| 7 | **Player: absent, late or dropped** | Misses tonight, arrives late, or reconnects mid-session, and catches up | Grounded in part (GM-plays, playback); mid-session joining inferred |
| — | **Constraints, not personas** | The platform admin; accessibility | See below |
| — | **Not yet personas** | Spectator, co-GM, separate world or system author, GM of several tables | Open questions |

Modes 1 to 4 are one person, the GM. They are split because each needs almost the opposite from a screen: prep has time and wants depth, the live table has no time and wants the one thing that's needed now.

## 1. GM: preparing

**Who.** An experienced tabletop GM, today Loren, running one long campaign, "The Enemy Within", on the Turn of the Century system. The first real use is that campaign carried over from the old app through the importer (F8), so most prep means finding and changing things in a campaign years deep, not building a world from nothing *(inferred, open question 3)*. The working agreement says the app is "Purpose-built … to run ONE specific campaign" (open question 2).

**Context and devices.** Desktop first (visual-design.md). Prep sittings vary *(inferred)*, and the GM picks up again days later, so the app must open on where they left off.

**Top three, ranked:**
1. Find the thing they want to change and change it, in place.
2. See whether the next session is ready: the party, where they start, what's new.
3. Add something new (an NPC, a trap, a map) without leaving what they're working on to set up its prerequisites.

**Frustrations seen in this app:**
- **Set-up chains:** a character needs a creature first, and a run needs publishing first, with no link to either (B2, M4). Loren: "setting up the preconditions … requires so much heavy lifting".
- **Inventory menus:** every content type at every level, mostly zeros, with no sense of what matters (M2; item 70, point 4).
- **Not knowing whether a change has reached the game:** publish, then update the run (B2).
- **Creating doesn't take you into what you made** (M1; item 70, point 2).

**Frustrations known from other VTTs** *(inferred; open question 1)*: losing track of what's live; long forms for stand-ins.

**Knows:** the game, the rules, the story. "World" and "campaign" are their own words.

**Shouldn't need to know:**
- "run", "version", "pin" or "publish";
- which page holds which content type;
- that a character "is built on a creature".

**How often:** prep before each session *(the cadence is inferred)*; small fixes constantly, sometimes mid-session (scenario 75).

**Done when:** from the campaign's home, a readiness check shows nothing blocking, and they reached a rehearsal of the starting map (mode 2) without leaving that path.

**Anti-goals:**
- managing releases;
- filling in fields a stand-in doesn't need;
- screens that are inventories.

## 2. GM: rehearsing

**Who.** The same GM, testing their prep before the players see it. This is the use the reset was called over. Loren: "it has become impossible for me to 'try it myself' because setting up the preconditions for something you add to a token in a level (darkvision) requires so much heavy lifting".

**Top three, ranked:**
1. Drop a character on a map and see what they'd see (the fog, darkness, darkvision, what's hidden).
2. Walk them through what was set up (a trap, a door, a trigger), and make the saves and rolls the players would.
3. Undo it all, so the real game starts clean.

**Frustrations seen in this app:**
- A party needs another account, so a GM alone can't play (B1).
- "Play" doesn't play (B3).
- A new world has no map, and placing one takes the map editor, publishing and updating the run.

**Done when:** from what they've just made, they are playing it as a character in a few steps, and back to editing in one.

**Anti-goals:** inviting a fake player; publishing just to test; anything rehearsed leaking into the real run.

## 3. GM: running the table

**Who.** The same GM, live, with remote players (R2). Voice runs outside the app for now (open question 7).

**Context.** One screen and their attention: the story, the people, the rules. The length of a session and the size of the table are *(inferred; open question 4)*.

**Top three, ranked** *(the ranking is inferred, to confirm)*:
1. Ask the right player for the right roll, and see the result land.
2. Show and move things on the map: tokens, the shown level, what's revealed.
3. Improvise: put something on the map, open a door, note a correction, without leaving the session.

**Frustrations seen in this app:**
- **Prep and play tools mixed on one page:** End run first, the clock, a dice roller and corrections (M5).
- **Dice clutter:** Loren, 2026-12-21: "the GM only sees results, otherwise the GMs screen gets too busy".

**Known from other VTTs** *(inferred)*: hunting through panels mid-scene; waiting on players to find the button.

**Done when:**
- every in-session action was taken from the play screen without navigating away;
- every roll they asked for came back without them touching it;
- they never rolled a present player's dice.

**Anti-goals:** modal chains during play; prep tools in play.

## 4. GM: after the session

**Who.** The same GM, once the session ends.

**Top three, ranked** *(inferred, to confirm)*:
1. See what happened: the recap, with the numbers (R15) and playback.
2. Fix what went wrong (corrections).
3. Note what's next week, and any rewards or progress (open question 6).

**Done when:** the recap is read, the corrections are in, and next session's prep has started from it.

## 5. Player: weekly

**Who.** One of the GM's friends, playing one character, from home (R2). Their comfort with technology and their devices *(inferred; open question 4)*.

**Top three, ranked:**
1. When something's asked of them (a roll, a turn), the screen shows it and what to do, with no searching, and it doesn't scroll away (R18).
2. See what their character sees, and nothing more.
3. Know their character: health, what they carry and can do, what they've found and been told.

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

## 6. Player: first time

**Who.** Someone invited to the game for the first time.

**Top three, ranked:**
1. Open the invitation, and be in.
2. Have, or make, their character with only what the game needs.
3. Reach the table and make their first roll.

**Frustrations seen in this app:**
- An invitation is the only way in, sent from a cramped row (M6).
- After accepting, they join "from their home page" or the Tavern, which offer no action (m5).

**Done when:** from the invitation email to their first roll in the session, they never had to choose a world, campaign or run.

## 7. Player: absent, late or dropped

**Who.** A player who can't make tonight, arrives after the session has begun, or loses their connection *(late or dropped: inferred; open question 8)*.

**Goals:**
- **Absent:** their character is looked after; the GM plays them (F6c1, "Mark anyone who can't make it as GM plays").
- **Late or dropped:** rejoin in one step, and see where things stand now.
- **Returning after missing sessions:** catch up in minutes (playback; what their character found).

**Done when:** they knew where things stood before the GM finished saying hello.

## Constraints, not personas

- **The platform admin.** Today that's Loren; the role exists (the Admin badge, platform invitations). Admin controls never appear in prep or play. Operations (deploys, mail) aren't product UI. Backups belong to the GM, as campaign export (item 68).
- **Accessibility** *(inferred; open question 9)*: every persona's screens must work for colour-vision differences (the fog and the map's colours), low vision, and keyboard use.

## Not yet personas (open questions)

- **Spectator.** The role exists ("Let them watch"); who they are and what they need is ungrounded (open question 5).
- **Co-GM** *(inferred)*: nothing in the evidence has one.
- **A world or system author separate from the GM** *(inferred)*: rule-system authoring is out of scope for v1 (visual-design.md).
- **A GM of several tables** *(inferred)*: runs let a campaign be played more than once; whether one GM runs several groups is unstated.

## Open questions for Loren

1. **Which "current VTT systems"?** Roll20, Foundry, the old app? What did you and your players actually hate in each? The "known from other VTTs" lists stay inferred until then.
2. **Who is the product for?** Your table and your campaign (the working agreement), or any GM and group?
3. **What's the first target:** a new world, or "The Enemy Within" carried over by the importer (F8)? This decides which of mode 1's tasks come first.
4. **The real table:** how many players, their devices, and their comfort with technology?
5. **The spectator:** who are they, and do they need an account?
6. **Between sessions:** do players do anything outside the table (progress, shopping, notes)? Does the GM award progress after a session?
7. **Voice:** is it in the app or outside it for v1? This shapes the play screen.
8. **A session under way:** can a player join late or reconnect, and what do they see?
9. **Accessibility:** do any of your players have needs we must design for?
10. **Versions:** do versions and publishing survive at all from the GM's view, or does a change go live, with an undo? This decides half of mode 1's use cases.
11. **Seeing as a player:** should the GM be able to see the screen exactly as a given player sees it, during live play as well as in rehearsal?

## Review and what changed

Draft 1 was reviewed by an independent design reviewer, as a desk review without real users: the UX Researcher role (`~/.agency-agents/design/design-ux-researcher.md`), reading the draft, the design reset, today's walkthrough and item 70. Draft 2 changes:

- **New modes:** the GM rehearsing (the reason for the reset), the GM after the session, and the first-time player. Mid-session joining and dropping out were added to the absent player.
- **The GM's first real use** is the carried-over campaign (F8), so mode 1's top task is finding and changing things, not building from nothing.
- **Ranked top threes** for every persona, so screens can anticipate the main task.
- **Observable "done"s** replace untestable ones ("nothing is missing", "nobody waited on the software").
- **The GM keeps "world" and "campaign"** as their own words. Only run, version, pin and publish are hidden; draft 1 hid every scope, which contradicted reuse.
- **Frustrations split** into "seen in this app" (grounded) and "known from other VTTs" (inferred). Unsourced facts (session length, table size, prep hours, devices) are now marked inferred.
- **The spectator** moved to "not yet personas". The admin became a constraint, and accessibility was added as one.
- **Five new open questions:** which VTTs, the first target, versions at all, voice, and joining late.
