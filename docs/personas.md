# Personas

Draft 5, 2026-12-21, with all of Loren's answers recorded (below, and in design-principles.md); for Loren's review, comment by comment (BACKLOG item W, step 1). The use cases are in [use-cases.md](use-cases.md).

**Why the product exists.** Loren, 2026-12-21: "This project exists to solve an overabundance of QoL issues with current VTT RPG systems, not add to that problem." Each persona is judged against that: what they must not have to do, wait for, learn or set up matters as much as what they can do.

**Evidence used:**
- **Product decisions:** the working agreement and its design reset, the green-field plan and scenarios ([greenfield-scenarios.md](greenfield-scenarios.md)), and the productization strategy.
- **How the old app was used:** the playtest notes R1–R19 (2026-11-25) and the Phase 2 play session (2026-12-04). R2 says "All players are remote".
- **Play tests:** Loren's of 2026-12-17 (BACKLOG item 70) and today's walkthrough ([ux-assessment-2026-12-21.md](ux-assessment-2026-12-21.md), whose findings are cited as B1, M5 and so on).
- **Roles:** admin, GM, player, spectator (left out for now), and system designer (a role, Loren, 2026-12-21).
- **User and player are separate** (Loren, 2026-12-21: "it might be necessary to separate the concept of a player from a user. I realized that inviting a new user to a campaign run is conflating two separate activities: user registration and joining a run, I think it would be better for the admin to invite a user to the platform and a GM to invite a registered user to a campaign run (where they become a player)"). A user is a registered account; a player is a user who has joined a campaign run. The app also has invitations, the Tavern, and the GM's "Play as".
- **Loren's standing rules:** players roll their own dice; roll results are either blind (only the GM sees them) or seen by the player and the GM.

**Marking:** every point is grounded (cited) unless it's marked *(inferred)*. Frustrations are split in two:
- **seen in this app:** grounded in the play tests;
- **known from other VTTs:** from Loren's account of Foundry VTT and others (answer 1, 2026-12-21).

Each persona has a ranked top three, so a screen can "anticipate the most important task". Each "done" is something that can be observed.

## The principles (Loren, 2026-12-21: five, then truth; in full, with testable rules and the view checklist, in [design-principles.md](design-principles.md))

Loren: "My primary goal with this current effort is to produce contextually relevant, personalized views for every persona who participates in any capacity in this platform." Every view for every persona is judged against these, in Loren's words:

- **Modal:** "relevant to the current platform context and role"
- **Contextual:** "shows only information relevant to the current user journey"
- **Personalized:** "provides an experience that uniquely complements the things that the current user and role would want to know or do"
- **Transparent:** "the meaning and intent should be patently obvious"
- **Focused:** "the most important function is front-and-center"
- **Truth** (added by Loren the same day): "there is a single source of it, and it exists entirely within the platform, if the GM has to result to Notion or Obsidian to do their job we've failed."

"Foundry, and all other systems, fail on every one of these points. Wanderlust will either be different, or it will not exist at all."

What this means for the designs, from Loren's account:
- A view is built around what the person is trying to do, never around the domain model ("The UI is carved up along domain model lines rather than being focused on the user's intent").
- What the person needs for the task is already on screen: no floating windows to shuffle, close and reopen.
- Each mode shows only its own tools: "When a GM is authoring a map … they should see ONLY tools that help them do that." Players never see design tools.
- The play map is the player's interface to the game, and it fills the screen, 16:9 or wider, never a fixed-width well (Loren, 2026-12-21: "with allowance for wider screens, don't make a 1920px wide well"): the old fixed-width well, "less than 30% of my UWHD monitor", was "the death knell".
- "Show me everything I can do" is answered in one place (the old app's planning view), not three tabs.

## The personas at a glance

| # | Persona or mode | One line | Basis |
|---|---|---|---|
| 1 | **System designer** | Creates the rule system a world and campaign are played on | Grounded (Loren, 2026-12-21); needs inferred |
| 2 | **GM: preparing** | First builds a world and campaign from nothing; then gets each next session ready, mostly by finding and changing things | Grounded |
| 3 | **GM: running a session** | Runs a session for six remote players, or alone to try out prep by selecting any character's token, without leaving the play screen | Grounded |
| 4 | **GM: after the session** | Recaps, corrects, awards and plans next week | Grounded in part (corrections, playback, R15); the rest inferred |
| 5 | **Player: weekly** | Plays one character from home; knows when they can act and what's asked of them, with nothing to learn but the game | Grounded |
| 6 | **Player: first time** | A registered user, invited by the GM to a campaign run, from that invitation to their first roll | Grounded (B1, M6, m5; Loren on users and players) |
| 7 | **Player: absent, late or dropped** | Misses tonight, arrives late, or reconnects mid-session, and catches up | Grounded in part (GM-plays, playback); mid-session joining inferred |
| — | **Constraints, not personas** | The platform admin; accessibility | See below |
| — | **Not yet personas** | Spectator (left out for now), co-GM, GM of several tables | Open questions |

The system designer comes first because "a system must exist before" a GM can build a world (Loren, 2026-12-21: "the GMs first journey is building a world, but a system must exist before that, it might be best to move system designer to the first persona"). Personas 2 to 4 are one person, the GM. They are split because each needs almost the opposite from a screen: prep has time and wants depth, the live table has no time and wants the one thing that's needed now.

## 1. System designer

**Who.** A role on the platform, like GM and player (Loren, 2026-12-21: "system designer is a role"): someone who creates a rule system "to support a world and campaign" (Loren, 2026-12-21: "I'm going to expand the scope of this effort to include creation of a system … another persona for you to document: the system designer, and all the accompanying use cases"). The designer owns the system ("GMs do not own systems, designers do"), and one person may hold both the GM and system designer roles. Loren's frustration with Foundry is that it is "far from a turnkey solution for the average GM wanting to explore system building". What exists today (on main): the Turn of the Century system is a bundle (`packages/engine/src/system/turn-of-the-century-v1.json`, plan in [spec/sys-tasks.md](spec/sys-tasks.md)) that declares events, rules (when, inputs, where, let, if, then, else), formulas, roll types, data lists and given/when/then specs, validated on load. The platform keeps possession and geometry; the system owns rules and words. The adopted design for authoring it is proposal A (typed kinds and sentence rules) plus two things from C (an event-storm overview and given/when/then tests); the editing surface was left for later, so today the bundle is written by hand. Gaps the designer's use cases need closed: damage types, duration units, modifier targets and attribute lists are still hard-coded outside the bundle.

Loren's decisions that bind what a designer can write: players always roll their own dice; a blind roll is declared on the check; temporary health is always spent first; a ray's length comes from the map, not a system limit.

**Context and devices.** Desktop, 16:9 or wider. Long design sittings, then small changes found in play *(inferred)*.

**Top tasks, ranked** *(inferred, to confirm with use cases)*:
1. Define what the game is made of: the kinds of things it has, what each records, and what can happen to each (its events; Loren: "it seems like events are just properties of the domain model concepts"), in its own words and whatever its shape (SD2; Loren, 2026-12-21: "this is too specific, and assumes a certain system construction, this is just defining the domain model that captures data for the system"), so that the platform can offer "only actions that are valid" and explain them "as it's invoked" (rule 11), with no handbook.
2. Try a rule on a character in a session and see it resolve, without set-up chains.
3. Extend or change a system that's in use (homebrew, rule 5), and know what that changes for worlds and campaigns built on it.
4. *(Later: Loren, "no" for v1.)* Publish a module, adding to its parent and never overriding it ("add only"): a small addition layered on a parent system, such as one class (the Mystic), that GMs can add without anyone hand-crafting it inside a run (quoted in persona 2; SD12–SD14).

**Frustrations known from other VTTs** (Loren, of Foundry): homebrew or extensions of a known system are "exquisitely painful", so they get resolved "manually at the table".

**Knows:** game design and the rules they want. **Shouldn't need to know:** code, data formats, file paths.

**Done when:** a rule they wrote is offered to the right characters only when valid, explains itself in play, and resolves without anyone resolving it by hand.

**Anti-goals:** writing code or JSON; a rules engine to learn.

## 2. GM: preparing

**Who.** Any GM, of any world, campaign or run, played on a shared system: the product is a platform (Loren, answer 2). "GMs do not own systems, designers do" (Loren, 2026-12-21): a GM picks a system for a world; changing it is the system designer's work (persona 1), even when the same user holds both roles. Loren is one: a GM with six experienced VTT players (answer 4). Nothing is carried over: current data is purged and every GM starts from a new world (answer 3), so the first journey is building a world on a system that already exists (persona 1 makes systems; Turn of the Century is already on the platform); after that, most prep is finding and changing things in what they've built.

**Context and devices.** Desktop first (visual-design.md). Prep sittings vary *(inferred)*, and the GM picks up again days later, so the app must open on where they left off.

**What a GM is trying to do,** in their own terms (Loren, 2026-12-21: "i would like these to be expressed in what the GM is actually trying to accomplish in GM terms … what does a GM want to do to build a world? a campaign in that world? a run in that campaign?"). Each list is ranked *(the ranking is inferred, to confirm)*.

**Building a world** (the setting, reusable across campaigns):
1. Lay out the geography: regions, settlements and the places inside them, and what they look like where the action can happen.
2. Populate it: the characters (who they are, what they want, who they answer to), the factions, and the creatures that live where.
3. Give it depth the players can uncover: its history, lore, rumours and the secrets it holds, and what can be found where.
4. Furnish it: the items, treasures and equipment native to it.
5. Set how characters are made here: the choices a character makes in this world, on the system's idea of a character (Loren, 2026-12-21: "defining character as a domain concept is fine here, but character creation itself comes with the world").

**Building a campaign in that world** (a story told there):
1. Set the premise: the hook that draws the party in, and where and how they start: the start place is the campaign's own, not the world's (Loren, 2026-12-21: "starting places are campaign specific").
2. Shape the story, in the app (Loren: "the structure of the story must be built in the app"), mostly through discoveries that assign objectives (Loren, 2026-12-21: "this will largely be accomplished via discoveries that assign objectives"): what the party can find out, the objectives each discovery gives them, and the encounters that challenge them along the way (who opposes them, where, and how hard); and the milestones where the party advances and what they earn at each (answer 6); completing an objective can also earn advancement.
3. Cast it: give the world's characters their roles in this story (villains, allies, patrons), and add the ones it needs, with what they're doing whether or not the party intervenes.
4. Plant what moves it: the discoveries that lead from one scene to the next and what each grants when revealed (an item, a modifier, knowledge of a location, an assertion, an objective) (GP14; Loren, 2026-12-21, on clues and handouts: "also implemented with discoveries and grants"), and the traps, puzzles and set pieces along the way.
5. Adjust the world for this story without breaking it for other campaigns: a town burned, a ruler replaced, a secret moved, here only (v1: Loren, "if the model already supports it then yes").

**Preparing a run of that campaign** (this group playing this campaign):
1. Seat the table: invite players from the platform's user roster to the run, have characters ready for whoever turns up, and hold a session zero in the app to set expectations (Loren: "absolutely").
2. Get each next session ready from where the last one ended: where the party is, which scenes are likely tonight, and that their maps, characters and secrets are in place.
3. Prepare for where the party is heading: the places they'll reach, the characters they'll seek out, the consequences of what they did; and change what no longer fits.
4. Know where this party is in the story: what they've discovered, which objectives are open, which milestones reached, what they've earned and discovered.
5. Try the prep as the party will see it, before the table does: start a session and select a character's token (persona 3).

Throughout, homebrew in the system works in play without being resolved by hand (design rule 5). Writing homebrew is the system designer's task ("GMs do not own systems, designers do"); a GM who wants to write it takes that role too. Later (not v1), a GM can add a designer's module (a class, say) to their game instead of hand-crafting it in the run (SD12–SD14, GP20; Loren, 2026-12-21: "it might be the case that the system designer might want to publish a micro-system (or module) that adds a small amount of content based on a parent system. For example, I am playing a Mystic on one of my campaigns, but there is no Foundry module to represent that class, so I've had to, badly, hand-craft the components of that class inside the campaign run (in our terms), it would be nice to allow a system designer to layer system modules like that"). Map authoring shows only map-authoring tools (rule 8).

**Frustrations seen in this app:**
- **Set-up chains:** a character needs a creature first, and a run needs publishing first, with no link to either (B2, M4). Loren: "setting up the preconditions … requires so much heavy lifting".
- **Inventory menus:** every content type at every level, mostly zeros, with no sense of what matters (M2; item 70, point 4).
- **Not knowing whether a change has reached the game:** publish, then update the run (B2).
- **Creating doesn't take you into what you made** (M1; item 70, point 2).

**Frustrations known from other VTTs** (Loren, answer 1, of Foundry):
- Homebrew and extensions of a known system are "exquisitely painful", so GMs author just enough to know a customization exists and "then resolve it manually at the table".
- Media is "scattered all over creation on the file system and it's impossible to find media that I uploaded for a certain purpose".
- Building systems, worlds and campaigns is "far from a turnkey solution for the average GM".

**Knows:** the game, the rules, the story. "World" and "campaign" are their own words.

**Shouldn't need to know:**
- "run", "pin"; and "version" or "publish" unless a journey shows they don't disrupt (answer 10, judged per journey);
- which page holds which content type;
- that a character "is built on a creature".

**How often:** prep before each session *(the cadence is inferred)*; small fixes constantly, sometimes mid-session (scenario 75).

**Done when:** homebrew in their system works in play without being resolved by hand (rule 5); media is found by what it's for (rule 7); and, from the campaign's home, a readiness check shows nothing blocking, and they started a session of it and tried the starting map by selecting a character's token (persona 3) without leaving that path.

**Anti-goals:**
- managing releases (unless answer 10's per-journey judgement keeps them);
- filling in fields a stand-in doesn't need;
- screens that are inventories.

## 3. GM: running a session

**Who.** The same GM, in a session of a run: live with six remote players on Discord (answers 4 and 7), or alone, trying out their prep. There's no separate test mode: "when a GM selects a character's token in a run session they see exactly what that token sees" (Loren, answer 11). Trying things out is why the reset was called: "it has become impossible for me to 'try it myself' because setting up the preconditions for something you add to a token in a level (darkvision) requires so much heavy lifting".

**Context.** One screen and their attention: the story, six people, the rules. Players may be absent at the start; the GM plays their characters until they join and take over (answer 8). Session length *(inferred)*.

**What a GM is trying to do at the table,** in GM terms, as goals with the sub-goals beneath them, in the order a session runs (Loren, 2026-12-21, on the earlier flat list: "these feel like parts of a whole, or a single goal: run the encounter, with an. intent driven focus, rework this section like you did the previous GM section identify the top level goals and sub-goals beneath them"). *Which goals matter most is inferred, to confirm: running the encounter (4) and playing the world (3).*

**1. Open the session and bring everyone in** (GR1, GR15):
1. Start with the party where they left off.
2. See who's here, and take over absent players' characters (GR4).
3. Hand a character back the moment its player arrives (PL1).
4. Remind the table where things stand: the recap (GA6).

**2. Set the scene** (GR12):
1. Put the party where the story is.
2. Show them what they see, and only that (GR5).
3. Bring in the characters and creatures who are there (GR5).

**3. Play the world** (GR13):
1. Speak and act for the characters and creatures the party meets, knowing what each wants.
2. Respond to what the party tries: call for a check when the outcome is in doubt, with the result and its why plain to everyone (GR3, GR8). A check at a locked door or a lie to a guard needs no encounter.
3. Reveal discoveries to whoever found them, into their journal (GR10).
4. Improvise off the map: add a character, a creature or a hazard, or change a door, without stopping the game (GR6).

**4. Run the encounter** (a fight, a tense negotiation, a trap, a chase: any scene where the party is challenged and the outcome is in doubt):
1. Start it: who's involved and who acts when (GR7).
2. Know who can act now and what each can do, for the party and for my side; only valid actions are offered (rule 11).
3. Act for my side (GR16).
4. Call for the rolls it needs (such as attacks, saves or checks, as the system defines them), blind when it matters; players roll their own dice (GR3).
5. Have the consequences land (damage, effects, conditions) without arithmetic, and show why (rule 12).
6. Rule fairly, and correct a wrong ruling on the spot (GR8).
7. End it with the aftermath clear: who's down, what was won or lost (GR17).

**5. Keep all six involved** (GR2):
1. See at a glance who's here, who's waiting and who has something asked of them, and look at any player's view (the roster: see "At a table of six").
2. Give each player their moment (GR18).

**6. Reward progress** (GR9):
1. Recognise a milestone or a completed objective, and award what it gives, advancement included (Loren, 2026-12-21: "this might also happen as a reward for completing an objective").
2. Know where the party is in the story as it happens: their open objectives, and what's left of tonight's plan (GP17, GP18).

**7. Close the session** (GR11):
1. End at a good stopping point.
2. Know tonight's record is kept and the recap drafted, ready for after the session (GA1, GA6; persona 4).

**The GM's play map also fills the screen** (rule 9), shared only with the two drawers below.

**No debate at the table** (rule 11): only valid actions are offered, each explaining what's required and how it works as it's invoked, and every outcome shows why (the rule, the roll, its sources).

**Their screen** (design rule 9): with no token selected the left drawer is the GM panel; selecting a token makes it that character's context. The platform keeps a running log of the run they can examine later (rule 12).

**At a table of six** (answer 4): a small roster of the six, each with a status badge only: here, absent or GM-played, something asked of them, can act now. No results or numbers in the roster. Clicking a player shows their view, as selecting their token does (Loren, 2026-12-21: "there should be a small roster component with badges for current status, the GM can click on a roster member to see their view. we need to be careful here about disclosing too much info that might not be relevant").

**Absent players** (answer 8): the GM's screen shows which characters are GM-played; the GM acts and rolls for those characters (the one exception to players rolling their own dice). When the player joins late they take control at once: open roll requests and the turn pass to them with no steps for the GM, and they see the state as it is.

**Milestones** (answer 6): when the party reaches a milestone the campaign defines, advancement is awarded at the table.

**When trying out their prep alone** (the same session, no players): start a session, select a character's token, and see and do exactly what it would: the fog, darkness, darkvision, a trap's save.

**Frustrations seen in this app:**
- **A GM alone can't play:** a party needs another account (B1), "Play" doesn't play (B3), and a new world has no map until the map editor, publishing and updating the run.
- **Prep and play tools mixed on one page:** End run first, the clock, a dice roller and corrections (M5).
- **Dice clutter:** Loren, 2026-12-21: "the GM only sees results, otherwise the GMs screen gets too busy".

**Known from other VTTs** (Loren, answer 1, of Foundry): whatever the GM wants to do "is most likely going to require a view that is not on the screen at the moment", which means shuffling floating windows, "closing one just to have to re-open it later". A one-size-fits-all UI "imposes an unnecessary cognitive burden on the user during normal play at the table".

**Done when:**
- every in-session action was taken from the play screen without navigating away, or opening, closing or moving a window (rule 1);
- every roll they asked for came back without them touching it;
- they never rolled a present player's dice;
- they could always tell who was waiting on what;
- no one debated why something happened or how it would resolve (rule 11), and no player kept numbers by hand (rule 12);
- alone, from what they just made, they were in a session selecting a character's token in a few steps, and back to editing in one.

**Anti-goals:** modal chains during play; prep tools in play; a special test mode or a fake player just to try something.

## 4. GM: after the session

**Who.** The same GM, once the session ends.

**What a GM needs to do at the end of a session,** as goals with the sub-goals beneath them (Loren, 2026-12-21, on the earlier list: "again, think about these as combinations of goals based on intents, what would the GM need to be able to do at the end of a session?"). *The order is inferred, to confirm.*

**1. Wrap up tonight while it's fresh:**
1. Have what happened already kept: scenes, choices, rolls and outcomes, with nothing written by hand (GA1, rule 12).
2. Jot my own thoughts beside it: what worked, what to follow up, what I improvised that should stick (GP19).
3. Set the record straight: fix a ruling or a number that went wrong, as a correction, never a rewrite (GA2).

**2. Keep the table in the story until next time** (confirmed, Loren, 2026-12-21: "bingo! with the option to revise by each recap owner, maybe to add some additional context or thoughts"):
1. Share a recap without writing it: the platform drafts it from the run log, without what only the GM saw or what's still secret, and each player's version holds only what their character knew; I edit it in a minute and share it; players see it when they next join (GA6).
2. Keep my own private version, with the full log, my notes and what the party set in motion; each recap's owner can revise theirs, and a player's additions live in their journal (GA6, PW14).

**3. Let the world react to what the party did:**
1. See what they set in motion: threads left open, characters they angered or helped, what they're likely to do next (GA5).
2. Make it so in this campaign's world: who died, what was taken or burned, who now hunts them, so prep and play match the story (GA7, GP16).

**4. Set up the next session:**
1. Know where they stopped, so the next session opens there (GR15).
2. Start next session's plan from tonight: the likely scenes and the characters in them (GP17, GP18).

Truth (rule 15): the GM's notes, session plans, NPC motives and the consequences the party set in motion all live in the platform, beside what they're about; nothing is entered twice.

(Advancement is awarded at the table, at the campaign's milestones: persona 3.)

**Done when:** the recap is shared, the corrections are in, the world reflects what the party did, and next session's plan has started from where they stopped.

## 5. Player: weekly

**Who.** One of the GM's players, playing one character, from home (R2). Loren's table: six players, all experienced VTT players (answer 4), so they know VTT conventions and expect them to be quick. Voice is Discord, outside the app (answer 7). Everything happens at the table: players do nothing in the app between sessions (answer 6). Their devices *(inferred: desktop or laptop)*.

**The in-play map view is their interface to the game during play** ("That view is the players interface to the game during play"; rule 9): it fills the screen, 16:9 or wider, never a fixed-width well (Loren, 2026-12-21: "with allowance for wider screens, don't make a 1920px wide well").

**Top three, ranked:**
1. When they can act or something's asked of them (such as a roll), the screen shows it and what to do, with no searching, and it doesn't scroll away (R18).
2. See what their character sees, and nothing more.
3. Know their character: what their system says matters most (such as health), what they carry and can do, what they've found and been told.

**Advancement:** they receive it at the table when the party reaches a milestone, and apply it there (answer 6).

**No bookkeeping** (rule 12): the platform keeps their character's numbers and the journal, so play time goes to roleplay. They can see why anything happened to their character (rule 11).

**Their screen in play** (design rule 9): the map fills the screen, 16:9 or wider, with no fixed-width well; the left drawer is their character's context, the right drawer the planning interface ("show me everything I can do", in an encounter or out of one; rule 14), with suggestions for playing their character, such as chaining complementary actions (rule 13). Only valid actions are offered, each explaining itself as it's invoked (rule 11). Their journal records what they discover, with notes they add, and records they write themselves; they also own their recap of each session (only what their character knew) and can add their own context or thoughts to it (rule 12).

**Rules they rely on:**
- They roll their own dice, with the 3D dice. A blind roll says "This is a blind roll for GM's eyes only".
- Each request names its source, so two saves from two sources are two rolls.
- Nobody else rolls for them while they're present.

**Frustrations seen in this app:** the Tavern has no action (m5); the player's side was barely reachable today.

**Known from other VTTs** (Loren, answer 1, of Foundry):
- "where is my spell DC again?": what matters isn't where the player is looking.
- "show me everything I can do" is "spread across three tabs" (D&D 5e on Foundry).
- Options shown that "ought not to be present": "Why should I be able to access the sequencer layer as a player?"

**Knows:** their character, and the game as the GM tells it.

**Shouldn't need to know:** worlds, campaigns, runs, versions; any GM tool; where things live.

**Done when:** they joined, played, and rolled when asked; never asked the GM where a button was; never asked "where is my … again?" (rule 3); found everything they could do in one place (rule 4); saw no GM or design tools (rule 6); and the play map filled their screen (rule 9).

**Anti-goals:** managing anything; seeing the GM's information.

## 6. Player: first time

**Who.** A registered user invited by a GM to a campaign run for the first time, where they become a player. Registration is separate: the admin invites a user to the platform first; then a GM invites that registered user to a run. Loren, 2026-12-21: "it might be necessary to separate the concept of a player from a user. I realized that inviting a new user to a campaign run is conflating two separate activities: user registration and joining a run, I think it would be better for the admin to invite a user to the platform and a GM to invite a registered user to a campaign run (where they become a player)". After the purge (answer 3), every player at Loren's table is a first-time player at once: the first session onboards a whole table of six together.

**Top three, ranked:**
1. Open the GM's invitation to the run, and be in (already registered, from the admin's platform invitation).
2. Have their character, or make it at the table (answer 6: everything happens at the table), with only what the game needs.
3. Reach the table and make their first roll.

**Frustrations seen in this app:**
- An invitation is the only way in, sent from a cramped row (M6).
- After accepting, they join "from their home page" or the Tavern, which offer no action (m5).

**Done when:** from the GM's invitation to their first roll in the session, they never had to choose a world, campaign or run.

## 7. Player: absent, late or dropped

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

- **Spectator.** Left out for now (Loren, 2026-12-21: "leave them out for now").
- **Co-GM** *(inferred)*: nothing in the evidence has one.
- **A GM of several tables** *(inferred)*: runs let a campaign be played more than once; whether one GM runs several groups is unstated.

## Loren's answers (2026-12-21)

1. **Which VTTs, and what was hated?** Loren's answer, word for word (the principles and rules drawn from it are in [design-principles.md](design-principles.md)):

   > We have played primarily on Foundry VTT, but some of us have experience with other VTT systems, like D&D Beyond, Roll20, etc. Foundry is the most complete of any of these solutions but it is far from a turnkey solution for the average GM wanting to explore system building, world building, campaign building. My UI/UX complaints with Foundry are numerous and virulent. The way the UI is constructed means that whatever you want to do as a GM or player, is most likely going to require a view that is not on the screen at the moment, this leads to shuffling floating windows, closing one just to have to re-open it later. The UI is carved up along domain model lines rather than being focused on the user's intent. I am constantly having to ask "where is my spell DC again?" As a GM, trying to create homebrew content or just extensions of a known system, is exquisitely painful, and most of the time I author enough content to know that a customization exists and then resolve it manually at the table. The UI presents options to players that ought not to be present, such as some of the design tools in the left palette. Why should I be able to access the sequencer layer as a player? the way foundry manages media is appalling. It get scattered all over creation on the file system and it's impossible to find media that I uploaded for a certain purpose. Bottom line is the UI/UX is a one-size fits all solution, but it doesn't. It imposes an unnecessary cognitive burden on the user during normal play at the table. This is one of the main drivers for the planning view in the old system: "show me everything I can do". The answer to that question is spread across three tabs in Foundry (D&D 5e). My primary goal with this current effort is to produce contextually relevant, personalized views for every persona who participates in any capacity in this platform. When a GM is authoring a map (more on this later), they should see ONLY tools that help them do that. The interface should be modal for whatever the current user context is. The breaking point for me before this latest redirect, was that the in-play map view was completely inappropriate.  That view is the players interface to the game during play and yet it was confined to a fixed width well that took up less than 30% of my UWHD monitor. That was the death knell that convinced me that we had lost sight of what the player, GM  and spectators need. The primary principles are simple: 
   >
   > * modal: relevant to the current platform context and role
   > * contextual: shows only information relevant to the current user journey 
   > * personalized: provides an experience that uniquely complements the things that the current user and role would want to know or do
   > * transparent: the meaning and intent should be patently obvious 
   > * focused: the most important function is front-and-center.
   >
   > Foundry, and all other systems, fail on every one of these points. Wanderlust will either be different, or it will not exist at all.


   Two more pains, Loren's words: "debate at the the table ends about why something happened, or how something should happen"; "players shouldn't be robbed of roleplay opportunities by bookkeeping or other busy work (the impetus for creating a platform managed journal)". (Design rules 11 and 12.)
2. **Who it's for:** "this is platform concern, GM, any system, any world, any campaign, any run".
3. **First target:** "I want you to purge all current data (worlds, campaigns, runs), we're not carrying forward any baggage". Every GM starts from a new world.
4. **The real table:** "me as GM, 6 players, no spectators, all experienced VTTRPG players".
5. **Spectator:** "no spectators at my table right now, but strong case for one in the near future".
6. **Between sessions:** "everything happens at the table, GM awards advancement at defined milestones encoded in the campaign design".
7. **Voice:** "voice is out of scope for first version, we'll use discord".
8. **Late or reconnecting:** "yes a session may start with an absent player with their character controlled by the GM, but they may join late and take control of their character at that time".
9. **Accessibility:** "no, this important but not a v1 requirement".
10. **Versions and publishing:** "this depends on how much either approach disrupts the personal experiences". To decide per journey, judging each approach by how much it disrupts each persona's experience.
11. **Seeing as a character:** "wth is a 'rehearsal'? when a GM selects a character's token in a run session they see exactly what that token sees". So there is no rehearsal: trying out prep is part of running a session (persona 3).

Second round (the review's ten questions and the system scope): Loren's answers are quoted word for word in [design-principles.md](design-principles.md), "Loren's answers to the review's questions", and folded into rules 7–9 and 11–14 and into the personas.

## Still open

1. Map authoring: answered (design rule 8, answer 7); the use cases will cover it.
2. Versions and publishing (answer 10): settled journey by journey once the use cases show where each approach disrupts.
3. Answered: system creation is now in scope (persona 1, moved first: Loren, 2026-12-21: "the GMs first journey is building a world, but a system must exist before that, it might be best to move system designer to the first persona"). visual-design.md's "out of scope for v1" for the Figma Systems area is superseded.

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

Draft 4 (Loren's answer 1): the five principles (modal, contextual, personalized, transparent, focused) added at the top in Loren's words; "known from other VTTs" frustrations replaced with Loren's account of Foundry, no longer inferred.

Draft 4 review (UX Researcher and UX Architect, desk): rules 4, 5, 9 and 10 reworded to Loren's words and made checkable; the checklist's reset-derived items cited; "version" removed from jargon (answer 10 leaves it open); the GM's play map and the player's "done" tied to rules 6 and 9; seven questions for Loren added to design-principles.md.

Rules 11 and 12 review (UX Researcher, desk): rule 12 limited to players' bookkeeping, not notes they choose to write; three questions (the journal, the GM's bookkeeping, preview vs. rule lookup) added to design-principles.md.

Draft 5 (Loren's second round of answers): system designer added as persona 7; spectator left out; play screen = full map with left (character or GM panel) and right (planning) drawers on 16:9; personalized = settings plus suggestions; only valid, self-explaining actions; the journal and the GM's run log.

GM goals in GM terms (Loren's comment): persona 2's goals rewritten in three layers (world, campaign, run), which match the model's world, campaign and run layers; personas 3 and 4 likewise. A UX Researcher desk check made the wording less model-like, added "try the prep" and "keep all six involved", and found goals with no use case (added to use-cases.md).

Personas renumbered (Loren's comment): the system designer is persona 1, because a system must exist before a GM builds a world; the GM is 2–4, players 5–7. Earlier drafts' numbers in this history refer to the old order.
