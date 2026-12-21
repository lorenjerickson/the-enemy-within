# F6. Live play on events: plan (for Loren's review)

The green-field plan's F6: sessions and the lobby, encounters, rounds, rolls (blind or player-and-GM), effects and
hazards in play; bug 48 (the map revealed at the end of a walk before it happens) designed out. The requirements are
[g0a-requirements.md](g0a-requirements.md) E1–E13 and F1–F12; the events are
[g0c-run-as-events.md](g0c-run-as-events.md) §13–14.

Nothing here is built until Loren approves this plan.

## Where it starts

- **The engine has the rules already.** G-phase moved them over from the frozen app: `roundPlan`, `resolveRound`,
  `movement`, `visibility`, `light`, `hiding`, `hazards`, `traps`, `triggers`, `effects`, `auras`, `rolls`,
  `roundStory` and more, in `packages/engine/src`. F6 is mostly wiring them to run events, the API and screens. It
  isn't writing the rules again.
- **The run already has:** sessions begun and ended (with a summary), the clock, rolls with visibility, tokens placed
  on a level (F4), health (F3), and discoveries and checks (F5). There is a run map page, and the live connection
  that refreshes the run for everyone watching it.
- **What's missing is players.** A player's character can't join a run until F7's "joining and leaving runs". Without
  that, the lobby has nobody to check in, and every plan, roll and walk is the GM's. That's the same reason F5f moved
  to F7.

## Slices

Each slice is something the GM and players can do and see from start to finish. Each one is merged and checked on
staging before the next starts.

- **F6a. Players at the table.** A campaign's player joins a run with their character, and leaves it (moved from F7;
  the Tavern stays in F7). The GM opens a session at the run's game time. Players see it on their home page and check
  in (presence). The GM adds an absent player's character to play for them, or keeps someone out. Then the GM begins
  play, and ends it with a summary of what changed (E1).
- **F6b. The map in play.** The GM and each player see the level: tokens, fog of war per character and light (E6;
  darkvision and blindness in F6c). The GM acts as any token (E2). Free movement walks by the shortest route, cut short by hazards,
  triggers and level links, and played on every screen at the walker's speed (E3). The map is revealed only as the
  walk shows the walker getting there, which designs bug 48 out. "Go to …?" on a level link (E5), pings (E11), and
  standing orders to follow, pursue or evade (E4).
  **Interrupted movement waits for the GM** (Loren, 2026-12-16). When a walk is cut short (a hazard, a trigger, a
  level link, someone or something coming into view), the walker stops where it happened and the walk is held for
  the GM. Other players' walks keep going until they are interrupted too. Each hold joins a queue the GM sees in the
  order they happened, and the GM settles each one: carry on, stop there, or step in (narrate, start an encounter,
  run a script). The held player sees "Waiting for the GM". The same holds apply in rounds (F6f).
- **F6c. Rolls.** Every save or check for a player's character is a roll request the player rolls with 3D dice. It's
  queued first asked, first rolled, and settled by what it's for. The GM can roll for an absent or slow player. Roll
  visibility has two modes (Loren, 2026-12-21: "there are only two modes (GM-only (blind) and player-and-gm)"; item Y's and M57's four are superseded) (E9). The player's own blind Roll for a check, moved from F5e2, lands here.
  Darkvision and blindness in a player's sight (moved from F6b1, Loren 2026-12-17) land here too, with the API putting
  a character's senses together from its creature, profession and gear (engine assemble.ts), which combat needs anyway.
  Picked up from F6P (docs/spec/f6-parity.md, Deferred): the GM rolling for an absent player's character; a stopped
  walk's trap save ("You activated a trap (X)! Roll your DEX save."); the walker's save, and telling them, when a
  trigger or hazard goes off as they walk past (F6P6).
  **Approved (Loren, 2026-12-20), in four slices, each summarised first:** F6c1 roll requests and players' checks
  (m/f6c1), F6c2 advantage and disadvantage on asked rolls, and the old prompt's badge, both dice and breakdown (m/f6c2; visibility needs nothing more: F6c1 built both modes), F6c3 saves on walking (m/f6c3), F6c4 senses in sight (m/f6c4). Written as
  system rules: the interpreter gains `save?` (ask whoever plays the token and wait; the GM's creatures roll at once),
  `replace` and `spend`. A request is identified by its source (what asked, the moment, the token), never the
  attribute: two sources asking the same save are two rolls; only a repeat ask from the same source replaces an
  unrolled one (Loren; the old app's rolls.ts:69 matched the whole action). Decisions: (a) where the bundle has no rule
  yet, it's written into the bundle from the old app's code, the functional spec ("approved"); (b) a trap's damage,
  halved or avoided, lands with its save in F6c3, its effects stay in F6d ("makes sense"); (c) roll visibility is new,
  the default as today (the GM and the roller see the result); blind is a setting on the check: "the player still makes
  the roll (clicks the button) but they never see the dice or the result"; (d) initiative, roll-offs and saves during a
  round stay in F6e ("okay").
  **F6c2 answers (Loren, 2026-12-21):** visibility, two modes only, as F6c1 built them: blind, "the player gets the
  prompt to roll and clicks the button but never sees the dice roll, or the result; but the GM sees the dice roll and
  sees the result"; player-and-GM, "the player sees the prompt, clicks the roll button and sees the dice roll and the
  result; the GM sees the result but not the dice". Advantage: "the GM can grant advantage/disadvantage on any roll at
  their discretion, but these can also be granted by active effects, so the mode might already be preselected". The
  old prompt (badge, both dice with the dropped one struck through, the hover breakdown): "perfect". The GM's list
  showing each roll's mode and blind: "great". Bonuses on an ask go to F6d ("okay"). The GM never sees a non-blind
  roll's dice: "true, the GM only sees results, otherwise the GMs screen gets too busy".
  **F6c2 built 2026-12-21 (m/f6c2):** the bundle's check? and save? steps take the GM's mode, else the system's from
  what grants one (one of each cancels out); the d20 test keeps the first die, the higher or the lower. The GM's ask
  has an Advantage pick that starts on the system's mode (GET rolls/preset; nothing grants one until effects are in a
  run, F6d). The prompt as the old one: the coloured badge, both dice landing on the server's numbers with the dropped
  one struck through, and the breakdown on hover or focus (each part and its source, "Advantage: roll the d20 twice
  and keep the higher."). The GM's list shows each roll's mode and blind.
  **F6c3 built 2026-12-21 (m/f6c3), Loren's (a) "bring it back", (b) "fine":** a hazard with damage that a walk sets off
  (passed, or where it stopped) lands through the bundle's area.damage rule. A player's character is asked for the
  save (source: the hazard, the moment and the walk; two hazards are two rolls) with the old words ("You activated a
  trap (X)! Roll your Agility save. You stop where you are." / "You walk into X! …"); the step waits and finishes when
  their roll comes in (the interpreter's `rolled`): the damage lands at once, halved or avoided on a made save (the
  hazard's new "A made save halves the damage / avoids it", default halves), and they're told the old outcome ("You
  partly get clear but are hurt: minor (-3)", "and you go down"). The GM's creatures are rolled now. The GM's log has
  the old line. The `spend` step is in. Resistances: the bundle's damage.apply already applies them (resistLevel); runs
  carry none until effects (F6d). Deferred: "You activated X." for a hidden trigger with no save, and players told what
  went off without a save, need a per-player message (F6d, with trigger steps); a creature's health in the run (F6e).
  **F6c1 built 2026-12-21 (m/f6c1):** the bundle's `check.ask` and `save.ask` rules (steps `check?` and `save?`: a
  player's character waits for its player, anyone else is rolled now), with given/when/then specs. The API asks a
  written check of a player's character (it waits; DR18 stays), and the GM asks ad hoc checks and saves (with a DC),
  blind or not; the server rolls; the player's queue is first asked, first rolled, the rolled one shown until Close,
  "N more rolls after this one". Blind is the check's own setting (a box on the written check, and on the ad hoc ask);
  the player sees "This is a blind roll for GM's eyes only" and no dice or total. The GM sees every roll asked (a blind
  one's dice too). The GM rolls for an absent player through Play as. Deferred: Assist, lock, Search and Hide rolls
  (F6d); advantage on asked rolls (F6c2); slow present players (F6e). The 3D dice (@3d-dice/dice-box-threejs, MIT, added with Loren's OK
  2026-12-21) land on the server's numbers through its predetermined notation ("1d20@17"), checked in a browser.
- **F6d. Acting outside encounters.** Interact, Use, Assist and picking a lock (E8). Hide and Search (E7). From F6c1:
  Assist's advantage, and the lock, Search and Hide rolls, asked through F6c1's roll requests. From F6c2 (Loren,
  2026-12-21, "okay"): bonuses or penalties on an ask (M57, e.g. "+2 from a good plan"); rerolls and minimum rolls
  from effects (the old d20Tweaks). From F6c3: "You activated X." for a hidden trigger with no save, players told what went off
  without a save, a hazard's effects (and effects rolling their own save from the same throw). Game time
  advanced by the GM and by rests, with timers, triggers, lingering harm and effects ticking (E10). The GM's tools in
  play: set health, add or remove an effect, set allegiance, hide or reveal a token, clear an area, run a console
  script (E13). Improvise: a player asks, and the GM settles how it plays out (E12).
  Picked up from F6P (docs/spec/f6-parity.md, Deferred): the Actions panel's Search, Use, Interact, Assist, Hide and
  Improvise tiles (F6P5 has Move and Run); script triggers stopping a walk; a stop's effects; dormant hazards set off
  and hazards switched in play blocking walking (with F6e); the session page's calendar panel and script console;
  session summary sections for conditions, timers, triggers and flags. From F6P6: a trigger's steps when it goes off
  without stopping the walk (doors, lights, effects, hazards on or off, reveal) and a hazard's damage and effects; harm
  every 6 seconds in a hazard; hidden tokens given away by a passing walker; auras brought up to date by a walk; the
  walker told what went off; hazards catching where a move ends (an end-of-move moment for hazards); walks honouring "once for each creature".
- **F6e. Encounters and planning.** An encounter on a level, with initiative and a turn order for ties (F1). From F6c1: the GM
  rolling for a slow present player. From F6c3: the GM's creatures' health in the run.
  Simultaneous planning on a 6-second timeline per token (F2), all the step kinds (F3), plan dice and the 30-second
  countdown for the last planner (F4).
  Picked up from F6P (docs/spec/f6-parity.md, Deferred): in an encounter, the GM's click on someone who plans this
  round (on the map or in the turn order) opens their planning (slice 8); walking refused in an encounter, "In an encounter, movement is
  limited"; hazards switched during encounters blocking walking (with F6d).
- **F6f. Resolution.** The round worked out second by second (F5), with the combat rules (F6), movement in rounds
  (F7), effects (F8), and hazards and triggers (F9). A round waits for a player's save or roll-off, then is worked out
  again with it (F10). An interrupted move in a round pauses the round's working-out at that second for the GM, the
  same way, with several interruptions queued in the order they happen. Once the GM settles them, the round is
  worked out again from there.
- **F6g. Playback and stories.** Everyone watches the resolved round from a shared start, and the GM scrubs the last
  round (F11). Each player gets their own account of the round, and the GM gets the log and recap with every number
  (F12). The "Previously on…" recap at a session's start.

## Decisions for Loren

1. **Move "joining and leaving runs" from F7 into F6a. Approved by Loren, 2026-12-16.** Live play without players would be the GM
   playing alone, and none of the player screens could be tried. The Tavern stays in F7. The other option is to do
   F7 before F6.
2. **Budget, slice by slice. Approved by Loren, 2026-12-16.** F5 used about 6 points of the weekly limit (10% to 16%). F6 is several
   times bigger, likely 20 to 30 points over more than one week. So each slice is its own request: I check usage
   between tasks and stop and report before a slice uses more than 5 points of the weekly limit. You approve each
   slice with "on to F6x". If a slice looks bigger than that when I write its tasks, I split it first.
3. **The play screen's look. Agreed by Loren, 2026-12-16.** I'll check the Figma file for the play screen's frames when F6b starts. Gaps go to the
   UI/UX thread, as with the other areas.

## Not in F6

- The Tavern (F7). The journals (F5f, now in F7).
- Several encounters on one level (50), reactions that watch others (S), item damage (M): Tier 2's "waiting on the
  new base" list, after F8.
- Action VFX (31) and softer hazard edges (30): Tier 3.

## F6a's tasks (approved with the plan, 2026-12-16; baseline 16% weekly, stop before 21%)

F6a is split in two, since it looks bigger than 5 points as one piece.

**F6a1. Joining and leaving a run.**

1. *Store.* A run's players: who joined, with which character, when they joined and left (both stores, and a
   migration). A player's standing at a run (`playsHere`) is proved from it, so a player reaches a run only while
   their character is in it. Run events `RunJoined` and `RunLeft` (the log: "Wren joined the run").
2. *API.* A joined campaign player joins a run of that campaign with their character, if the run hasn't ended and
   they aren't in another run of the campaign that's in session; they leave it when no session is being played. The
   GM can take a player's character out. The run's characters list the players' characters too, marked as the
   player's: the GM sees them but can't edit them (the player's sheet stays theirs). "The whole party" for a reveal
   or an objective is now the run's players' characters, instead of the fallback F5e used.
3. *Screens.* On a player's home page, under each campaign: its runs, with "Join with NAME" or "Leave this run"
   ("You can't leave while a session is being played." when that's why). A player's run page: the run's name, its
   game time, whether a session is open, and the party. On the GM's run page: the party, with "Take NAME out of the
   run" (a confirm dialog).
4. Tests on both stores, a demo chapter, BACKLOG; browser check with a second, player account.

Leaving a run folds what the character gained back into their sheet (Loren, 2026-12-08). Until play changes a
character (health in play, items picked up: F6d and F6f), there's nothing to fold back. Each later slice that adds a
gain folds it back on leaving.

**F6a2. The lobby and sessions.**

1. The GM opens a session (the lobby). Players in the run see "Session N is open" on their home page and their run
   page, and press "Check in". The GM sees who's here, and for each absent player can "Play for NAME" or "Keep NAME
   out", or undo either. "Begin play" closes the lobby. Events: `SessionOpened`, `CheckedIn`, `PlayedFor`, `KeptOut`.
2. "End the session" writes its summary from what changed while it was played: discoveries revealed, objectives
   settled, health changed, game time passed. The GM can add their own words. The run's log shows each session's
   summary.
3. Tests, a demo chapter, BACKLOG; browser check with the player account.

The player's own blind Roll for a check (moved from F5e2) goes to F6c, with the roll requests it needs.

## Invitations (Loren, 2026-12-16, during F6a1)

Loren paused F6a1: there are several kinds of invitation, and one invitation feature must support all of them.

1. A new person invited to the platform, possibly with an implied invitation to a campaign run (they then make a
   character).
2. An existing player invited to bring one of their existing characters into a campaign run.
3. An existing player invited to make a new character for a campaign run.
4. A user invited to act as a GM (make worlds and so on), which doesn't by itself let them into another GM's world.

Today there are two separate features: the admin's platform invitation (G2: an email and roles) and the GM's campaign
invitation (F3c: an email, making the account as a player, one character per player per campaign). F6a1 as built
lets a player choose a run to join, which doesn't fit.

Proposed: one invitation, sent by an email address, carrying any of:
- roles to grant (player, spectator; GM only from an admin);
- a run to play in (which brings the campaign with it), and how their character comes: "bring one of your
  characters" or "make a new character" (or either, the player's choice);
- or a run to watch (spectators, G4).

Accepting it makes the account if it's new, grants the roles, joins the campaign, and puts the chosen or newly made
character in the run. A player still leaves a run themselves; the GM can still take a character out.

Questions for Loren:
1. "One of their existing characters": only ones they made in this campaign (for its other runs), or any of their
   characters in any world? Characters are built from a world's creatures and professions, so another world's don't
   fit. Recommended: this campaign's only, which means a player can have several characters in a campaign.
   **Answered by Loren, 2026-12-16:** a character is "in" a campaign only while it's taking part in an active run of
   that campaign; otherwise it's in the Tavern. So an existing character is any of the player's characters in the same
   world that isn't already taking part in a campaign. (This changes F3c's model, where a character is made in a
   campaign, one per player per campaign: characters become the player's, per world, and join a campaign through a
   run.)
5. Is a character made for a run built only from the world's playable creatures and professions? **Loren
   (2026-12-16): no; a new character made in answer to an invitation to a run can use the content defined for that
   run's campaign, and its world.**
2. Is an invitation to play always to a run, with the campaign implied? Recommended: yes. **Loren: correct (2026-12-16).**
3. Who can invite someone to be a GM? Recommended: an admin only, as today. **Loren: correct (2026-12-16).**
4. Can a player still join a run on their own, without an invitation? Recommended: no; joining is by invitation only. **Loren: correct (2026-12-16).**

## F6a1 reworked: one invitation, characters in the Tavern (for Loren's review)

This replaces F6a1's first version (a player choosing a run to join), which is built on `m/f6` and not merged. What
stays from it: a player stands at a run while their character is in it, leaving (not mid-session), the GM taking a
character out, the party, the log's entries.

**F6a1a. Characters are the player's, per world.** A player's characters live in the Tavern, each in one world. A
character is in a campaign only while it takes part in an active run of that campaign. Each player can have any
number of characters in a world. Health, the Tavern stash and the character's short history move from the player's
campaign row to the character. F3c's characters (one per player per campaign) move over as they are: each becomes
that player's character in the world, in the Tavern. The player's character pages work as now, from the Tavern.

**F6a1b. One invitation.** An invitation goes to an email address (the account is made if it's new) and carries:
- roles to grant: player or spectator from a world's GM; GM (with any others) from an admin only, which doesn't let
  them into anyone's world;
- and, from a world's GM, a run to play in, with how the character comes: "bring one of your characters" (any of
  theirs in that world not taking part in a campaign), "make a new character", or either; or a run to watch.

Accepting it grants the roles and, for a run, joins the campaign, then the player chooses an existing character or
makes a new one (from the creatures, professions and items of the run's campaign and its world), and that character
joins the run. Screens: the GM's "Invite a player" on a run (replacing the campaign's Players tab's invitation); the
admin's invitation (as now, roles only); the invited person's Join page (choose or make a character); the Tavern
listing each character and the run it's in. Joining a run any other way isn't possible.

**Decisions for Loren:**
6. A character made in a campaign may use the campaign's own creatures, professions or items. When it leaves the run
   for the Tavern, and later joins a run in another campaign of the world, those don't exist there. Recommended: the
   character keeps what it uses as its own, copied when it leaves the campaign, so it plays the same anywhere in the
   world.
   **Loren (2026-12-16): no.** Spanning campaigns with a campaign's content would be problematic (the delta can be large
   and nested). A ported character is stripped of anything specific to its old campaign before joining a new one, and
   may have to choose again (a new profession, and so on). What it had there is kept in the Tavern stash: either a
   "loadout" per campaign that's put back on if it plays that campaign again, or a view of the character as it was when
   it finished that campaign. Recommended: a loadout per campaign, put back on when the character joins a run of that
   campaign again, and shown in the Tavern as how it was there.
7. Budget: this is bigger than what's left of F6a's 5 points (17% now). Recommended: F6a1a and F6a1b each its own
   slice and budget (5 points each), started by "on to F6a1a". **Loren: understood (2026-12-16).**

## F6a1a's tasks (Loren: "on to F6a1a", 2026-12-16; baseline 17% weekly, stop before 22%)

Decision 6 answered: the stash keeps a loadout per campaign (recommended; Loren may prefer only a view).

1. *Store: the Tavern.* A player's characters, per world: a `player_character` row each (the player, the world, its
   health dice and rolls, when it was made, its stash, its loadouts by campaign, and the campaign and run it's taking
   part in now, if any). **Design (2026-12-16, simpler than a new layer):** the character's sheet stays an artifact in
   a campaign's layer, as F3c made it, and that artifact *is* the character's loadout for that campaign: a
   `character_loadout` row ties the Tavern character to one artifact per campaign it has played. Porting it to
   another campaign (F6a1b) makes a new loadout there from its sheet with the old campaign's content taken off; coming
   back to a campaign puts that campaign's loadout back on, since it's still there. So nothing campaign-specific has
   to live outside its campaign (decision 6), and the fold doesn't change. Both stores, a migration, and moving F3c's
   characters over (each player's character in a campaign becomes a Tavern character with that campaign's loadout;
   F6a1's `run_id` on the campaign row moves onto the character).
2. *API.* The player's Tavern: their characters across worlds; a character's page (as F3c2b's, by character, not by
   campaign); making a character (for now, from the Tavern within a campaign they've joined, with that campaign's
   content, as today; F6a1b makes it part of accepting an invitation). Everything that read "the player's character
   in this campaign" reads the character in the run instead: the party, `playsHere`, reveals, checks.
3. *Leaving a campaign.* When a character's run ends or it leaves, it goes back to the Tavern; its campaign-specific
   parts (a profession, rank, creature or items from the campaign's own content) are kept as that campaign's loadout
   in its stash and taken off. Joining a run of a campaign with a loadout puts it back on; joining another campaign's
   run asks the player to choose what's missing (F6a1b's Join page).
4. *Screens.* The Tavern lists each character with its world and the run it's in; a character's page from there.
5. Tests on both stores, the demo, BACKLOG; browser check (Wren in the Tavern, in and out of a run).

## F6a1b's tasks (Loren: "on to F6a1b", 2026-12-17; baseline 18% weekly, stop before 23%)

1. *Store and contract: one invitation.* G2's platform invitation (an email and roles, from an admin) gains an optional
   run to play in, with how the character comes (`existing`, `new` or `either`), or a run to watch. A world's GM sends
   one for their run, granting player or spectator only; an admin may also grant GM, with no run. F3c's campaign
   invitations become invitations to a run (the campaign comes with it); existing rows keep working as joined players.
2. *Accepting.* The invited person signs in (the account is made if it's new), the roles are granted and, for a run,
   the campaign joined. Then: "bring one of your characters" lists their Tavern characters in that world not taking
   part in a campaign; choosing one ports it (decision 6: a new loadout in this campaign from its sheet, with the old
   campaign's own creature, profession, rank and items taken off, the player asked to choose what's missing), or puts
   back its loadout if it has played this campaign before; "make a new character" is F3c2a's making, with this
   campaign's content. The character joins the run. "Join with …" goes; leaving and being taken out stay.
3. *Health and stash on the character.* A new character's health roll and the Tavern stash are read from and written
   to the Tavern character, not the campaign row.
4. *Screens.* The GM's "Invite a player" on a run's Characters page (email, name, how their character comes); the
   admin's invitation (roles, as now); the Join page (choose or make a character); the Tavern as now.
5. Tests on both stores, the demo, BACKLOG; browser check of the GM's side and the Join page with Loren's own account.

## F6b's tasks (Loren: "start F6b", 2026-12-17; baseline 20% weekly)

F6b is too big for one 5-point budget, so it goes in four parts, each its own budget as with F6a1a/F6a1b, started by
"on to F6bN" after the one before. The look follows Figma's "Sessions — Exploration and role entry" frames (GM free
exploration 2873:7424, Player free exploration 2873:7780, Spectator 2873:8056): a top bar (the run's name, a GM or
Player chip, the state chip "Exploring"), the map filling the middle with areas as labelled dashed outlines and tokens
as initials in rings (party teal, the selected one amber, others red), zoom and Fit at the bottom right; for the GM a
left panel (the selected area and its encounter note, "At the table": the GM, each player with their character, the
spectators) and a right panel (the selected token: Doing, Looking at, Carrying); for a player only the right panel (the
selected place, "Move here", "Look closer", what they carry); a bottom bar (Log, Connected · N at the table, the
campaign and session).

1. **F6b1. The play screen** (stop before 25%). A player whose character is in the run can open the run's play page
   (today only the GM and spectators can); the page takes Figma's layout for the GM, players and spectators, showing
   the run's level from its tokens (F4e's RunLevelMap grown into the canvas), with who's at the table. Each player sees
   only what their character can see: fog of war from sight and light (engine visibility.ts and light.ts); the GM sees
   everything. Tests, BACKLOG, browser check. (Darkvision and blindness moved to F6c, Loren 2026-12-17.)
2. **F6b2. Free movement.** A player chooses a spot and their token walks the shortest route (movement.ts), played on
   every screen at the walker's speed; the GM moves any token (E2); the fog clears only as the walk gets there (bug 48).
3. **F6b3. Interrupted movement waits for the GM.** Hazards, triggers, level links and someone coming into view stop
   the walk there and hold it in the GM's queue, in order; the GM carries on, stops it, or steps in; the player sees
   "Waiting for the GM".
   F6b3's tasks (2026-12-18; baseline 23% weekly, stop before 28%):
   1. Engine: `walkStops.ts` finds where a walk is first cut short, from the rules there already: a trigger or hazard
      it enters (traps.ts `firedByStep`: who it's for, once or every time), a level link it reaches (levelLinks.ts
      `linkEntered`), or, for a party token, a token not of the party coming into view (visibility.ts and light.ts).
      It returns the stop, the walk up to it and the rest. Engine tests.
   2. API: a move cut short records `TokenMoved` (to the stop) and `WalkHeld` (the hold, its cause, where it was going),
      the GM's only; a held token can't be moved again until the GM settles it. The GM settles a hold (`HoldSettled`):
      carry on (the rest is walked from there, and may be held again), stop there, or step in with a note (encounters
      and scripts in play are F6d/F6e). The sight gives the GM the unsettled holds in the order they happened, and a
      player only their own, without its cause. The log names each. API tests.
   3. Play screen: the GM's queue of holds in the left panel (who, why, Carry on, Stop there, Step in with a note); a
      held player sees "Waiting for the GM". Browser check as the GM and as a player.
   4. BACKLOG; commits on m/f6b3, not merged.
4. **F6b4. Level links, pings and standing orders.** "Go to …?" on a level link (E5), pings (E11), and follow, pursue
   or evade (E4).
   F6b4 goes in three parts, one branch each (Loren, 2026-12-19): F6b4a level links, F6b4b pings, F6b4c standing orders.
   Picked up from F6P (docs/spec/f6-parity.md, Deferred): F6b4c puts Follow, Pursue and Evade in the Actions panel, as
   tiles beside F6P5's Move and Run, and followers, pursuers and evaders moving alongside a walk second by second
   (F6P6: the old walkWithFollowers).
   F6b4a's tasks (Loren: "on to F6b4a", 2026-12-19; baseline 24% weekly, stop before 29%). Loren chose that "Go to …?"
   replaces the GM's hold for level links: the GM sees the answer only in the log; triggers, hazards and someone
   coming into view still hold.
   1. API: a walk cut short by a level link records `TokenMoved` (to the link) and `LevelLinkOffered` (the link, the
      level it leads to), not `WalkHeld`. The offer is open until it's answered or the token walks on (walking on is
      staying). Go (`LevelLinkTaken`) puts the token on the other level, on the link there that leads back (its first
      5 ft square), or at the same spot when there's none; Stay is `LevelLinkDeclined`. A player answers for their own
      character, the GM for any token. The sight gives a player their own open offer and the GM every open one. The
      log names each answer. API tests.
   2. Play screen: a player stopped on a link sees "Go to [level]?" with Go and Stay; the GM sees the creatures' offers
      in the left panel with the same buttons. After Go a player's map is the other level. Wording tests.
   3. BACKLOG; checks (deploy.yml's check steps); commits on m/f6b4a, not merged.
   F6b4b's tasks (Loren: "on to F6b4b", 2026-12-19; baseline 24% weekly, stop before 29%):
   1. API: `POST sight/pings` records `Pinged` (the level, the spot, the pinger's name, whether it's the GM), while a
      session is on; spectators can't (as the old app). A player can ping only a spot their character can see; the GM
      anywhere on the level they're shown. The sight gives every viewer the pings on the level they're shown from the last 3
      seconds, with how long ago. The GM's log names each. API tests.
   2. Play screen, as the old app's map (MapView.tsx, mapOverlays.ts drawPings): press and hold 500 ms without moving
      (over 6 px or letting go cancels) pings there. Two rings growing 6 to 40 px each second, a 4 px dot, the name 14 px
      above (one's own "You"), the GM's yellow and players' blue, constant on screen, for what's left of 3 seconds.
      (First built as a Ping button and a click; Loren asked why it differed from the old app, 2026-12-19.)
   3. BACKLOG; checks; commits on m/f6b4b, not merged.
