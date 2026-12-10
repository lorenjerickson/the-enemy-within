# G0c. A run as its events

**Status: approved by Loren, 2026-12-10.** Part of G0 ([greenfield-plan.md](../greenfield-plan.md)). How a run's event store works: what a command and an event
are, which streams there are, how state is projected and snapshotted, how mistakes are corrected, what playback means, how dice and
everything random stay fixed, and every event the run records, area by area. Built on the approved domain model,
[g0b-domain-model.md](g0b-domain-model.md) (section 10 above all: M50–M53), and walked through every scenario in
[greenfield-scenarios.md](../greenfield-scenarios.md) (section 15).

**What this is and isn't.** Streams, commands, events, projections, snapshots, corrections and playback, as rules. Not
tables or indexes (G0d), not endpoints or the gateway's messages (G0e), not the engine's internals (G5). Where a
choice belongs to a later part, this document names it and leaves it there.

**Reading it:** rules are numbered EV1, EV2… so later parts can point at them. In brackets, where a rule comes from:
a G0b rule (M50…), a G0a capability (E9…), a scenario (s:54), a working-area decision (`wa`), a backlog item (`b:`)
or the plan. Questions for Loren are in section 16, each with a proposal.

## 0. The language

These terms join G0b's list (section 0 there) and mean only this.

| Term | Meaning |
|---|---|
| Command | A request to do something in play ("move Milo here", "roll this save", "open the door"), given by a player for their character's actor, or by the GM for any actor in their run or as the GM. It's accepted or refused; it's never stored (EV6). |
| Event | A fact that happened, recorded in a stream and never changed: what the rules decided, not only what was asked (EV11, M50a). |
| Stream | One ordered sequence of events: a run's, or a player character's (EV1, EV2). |
| Position | An event's place in its stream: 1, 2, 3… with no gaps, never reused (EV3). |
| Projection | State folded from events by projection rules: a run's state, a character's state, a run's links (EV19). |
| Snapshot | A projection's state saved at a position, so a rebuild starts there (EV24, M50a). |
| Outcome | What the rules decided when a command was handled (the hit, the damage, the save, who saw it), recorded in the event (EV15). |
| Witness | A character who perceived what an event shows, worked out when it was recorded (EV13). |
| Look | How an event is shown: a named look from the visual library with its parameters (EV14, M53). |
| Correction | A GM intervention that puts something right with an ordinary event (set health, retract a reveal, refund a purchase); there is no undo (EV28). |
| Playback | Showing a stream's events again in order, like a film, at a pace, to a moment, as one viewer saw them (EV33, M53). |
| Tenancy | The server hosting many GMs' worlds at once, each world the boundary of what's whose (EV45). |
| Update | What a screen receives after a commit: the changes to the state it shows, filtered for its viewer, with the looks to play; never the events themselves (EV23). |
| Rebuild | Folding a stream's events again, from a snapshot or the start, to get a projection's state (EV26). |

## 1. The shape in one page

- **Two kinds of stream, never both for the same moment.** Every run has one stream, and it records everything that
  happens in the run, including every change to a player's character while it's in that run. Every player's
  character has one stream for what happens to it **outside** runs (the Tavern) and two markers per run, joined and
  left. So a hazard that catches a player's character and three goblins is one event in the run's stream, with every
  character's damage in it; nothing is written to the character's stream. The character's history is its own stream
  with each run's span spliced in between its markers (EV2, EV4). The only writes to both kinds of stream are the
  joined and left markers, made in the same transaction as the run's event (EV2). Authoring (worlds and campaigns)
  isn't evented: it's versioned editing (plan, M13).
- **Commands in, events out.** A command is checked (rights, scope, the rules), the engine decides what happens, and
  the outcome is appended as one or more events in a single transaction, with the projections updated in that same
  transaction. A refused command leaves nothing.
- **One writer per run at a time.** Commands for a run are handled one after another, so the rules always see the
  run's latest state, and a run's events have one order everyone agrees on.
- **Events say what happened.** Dice, seeds, generated names, who saw what: decided once, recorded, never decided
  again. A rebuild or a playback reads; it never rolls (M51, M50a).
- **State is a projection.** The run's tables and a character's sheet are folds of events, snapshotted at least at
  every session's end, and can always be rebuilt from the events.
- **No undo: mistakes have consequences, or the GM corrects them.** A correction is an ordinary event, recorded as
  the GM's (Loren, 2026-12-10). Nothing is ever taken out of a stream or folded as if it hadn't happened.
- **Many GMs, one server.** Every event, row and command carries its world, campaign and run; the address is proved
  on every command and enforced by the database, so play in one GM's world never lands in, slows or shows in
  another's (section 12a).
- **Each viewer sees their own film.** Live play and playback filter events by what each viewer's character
  witnessed and knows; the GM sees everything.

## 2. Streams

- **EV1. The run stream.** Each run has exactly one stream, from the run's creation to its end and after (an ended
  run's stream is closed: no command is accepted). Everything that happens in
  the run is an event in it (M50): sessions, moves, rolls, rounds, reveals, the clock, the GM's interventions,
  artifacts made in play, rebases. A run's stream is the consistency boundary: the actors, encounters, rounds and
  sessions inside it are aggregates in the code (M31), but all of them write to the run's one stream, so a command
  touching two actors (an attack, a shove, a shared save) is one decision and one append.
- **EV2. The character stream.** Each player's character has its own stream (M28, question 1): its creation, what's
  done to it in the Tavern (levelling, buying, selling, mending, upgrading: question 2a), its player changing, its
  memorial, and two markers per run it plays in: **joined run** (which run, at which position of the run's stream)
  and **left run** (at which position, and why: the run ended, the GM wrote it out, it died). Between those markers,
  the character's history is the run stream's events that touched it (EV4): nothing that happens to the character
  in a run is copied into its own stream, so there's nothing to keep in step. The markers are appended in the same
  transaction as the run's CharacterJoinedRun or CharacterLeftRun, so the two streams always agree on where the
  character is; while it's in a run, its stream accepts no command (Tavern actions wait until it leaves). Since a character is in at most one run
  at a time (M28), its history is one sequence: its own stream's events with each run's span spliced in at its
  markers. Campaign characters and run characters (M28) have no stream of their own: they live in the run's stream.
- **EV3. Positions.** A stream's events are numbered 1, 2, 3… with no gaps. Appending names the position the writer
  expects to follow (the last it read); if another append got there first, the append fails and the command is
  handled again against the new state (EV8). A position never moves and is never reused, so "event 412 of run A" means
  the same thing forever.
- **EV4. What an event touches.** Every run event lists the artifacts it touches (the actors, characters, map parts,
  discoveries it changed or concerned). That list is how a character's history finds its run events (EV2), how the
  GM's log filters by actor. Kept as an index beside the stream (G0d).
- **EV5. Identities made in play.** An artifact made by an event (a goblin placed, a wall fixed, an improvisation, a
  stranger at the inn) gets its global identity when the command is handled, and the event records it (M15). A
  rebuild reads the identity from the event; it never makes a new one.

## 3. Commands and how they're handled

- **EV6. A command** names its run (or character, for the Tavern), which actor does it (or the GM, acting as no
  actor), who gave it (the player, or the GM; the account behind them is checked for rights, M4), what's asked, and
  an **idempotency key** chosen by the client. A command is never stored: if it's refused,
  nothing is recorded, and the asker is told why. If it's accepted, its events are the record, and they carry the
  command's key, the actor and who gave it (M55).
- **EV7. Handling, in order:**
  1. check rights against the scope and the actor (M4, A8): a player commands only their own character's actor, the
     GM any actor in their run, a spectator nothing;
  2. load the run's current state (its projections, EV19) and the definitions its pin names (M51);
  3. run the rules (the engine, pure): they decide the outcome, drawing any randomness from the run's random source
     (EV16);
  4. work out each event's witnesses (EV13) and look (EV14);
  5. append the events and update the projections in **one transaction** (EV20), naming the expected position (EV3);
  6. after the commit, send each screen that shows any of it an **update**: the changes to the state it shows,
     filtered for its viewer, with the looks to play (EV23).
- **EV8. One writer per run.** A run's commands are handled one at a time (a lock per run, or the expected position
  with a retry: G0d picks). Play has a handful of people per run, so this costs nothing and removes every race: the
  rules always decide against the latest state, and two players' commands are ordered the way they were handled.
  Runs are independent, so different runs' commands are handled in parallel; only one run's commands wait on each
  other.
- **EV8a. The run's queue, watched and kept short** (Loren, r:49). One writer per run means each run has a queue of
  commands waiting their turn, so its throughput is measured and protected:
  - **What's measured,** per run and per command type: how many commands are waiting, how long each waited, how long
    each took to handle (and within that, the rules, the append and sending the updates), and how many were refused, timed out
    or retried. Kept as metrics with percentiles (G7's monitoring), and shown live to admins (every run) and to the
    run's GM (their own run: a small indicator that turns amber when commands wait longer than a second).
  - **Budgets.** A command has a handling budget (a target of 50 ms for ordinary commands; a round's resolution has
    its own, larger one, measured separately). A command over budget is logged with its type and size so slow rules
    are found and fixed; one over a hard limit (5 s) is abandoned, refused with nothing appended, and reported.
  - **Nothing slow inside the queue.** A command's handling never waits on anything outside the database: calls to
    OpenAI (a generated name or portrait, M27a, A10), media uploads and email happen before the command is queued,
    and their results ride in the command (EV17). Sending updates to screens happens after the commit (EV7), outside the
    queue.
  - **Only real decisions are commands.** What's only being shown while someone works (a token being dragged, a
    path previewed, a template sized, a cursor) goes to the other screens over the gateway without being a command;
    only the drop, the confirmed walk or the placed area is one.
  - **Back-pressure.** Each run's queue has a cap, and each user a rate per run; past either, a command is refused at
    once with "busy, try again" rather than queued, so one stuck client or runaway script can't starve a table. A
    client shows a command as pending while it waits, so a slow moment looks like a wait, not a lost click.
  - **Many servers.** With more than one API server, a run's commands still have one writer: a database lock per run
    held for the command's transaction (G0d), so whichever server takes a command, it waits its turn there.
  Figures here are starting points, tuned in G4 against measured play.
- **EV9. The same command twice** (s:57, b:40): a command whose idempotency key was already handled in that run
  returns the first result and appends nothing. A double click on "roll" rolls once, and the prompt still on screen
  rolls the request that's waiting.
- **EV10. Commands that wait.** Some commands are answered by a person later: a roll request waits for the player's
  click (M57), a round waits for every plan (M59), a script's `ask()` waits for the GM (M61). The request is an event
  (the request is a fact); the answer is a later command, and its result another event. Nothing waits inside a
  transaction.

## 4. What an event carries

- **EV11. The envelope.** Every event records:
  - its stream and position (EV3) and its **type**, with the version of that type's shape (EV43);
  - when it was recorded (wall-clock time) and the run's **game time** at that moment (M14, E10);
  - the **session** it happened in, if any (M14);
  - **who did it**, in the game's terms: the **actor** (and so its character) that acted, or the GM acting as no
    actor (a GM intervention, EV28), or "the rules" for what follows by itself (a timer firing, a trigger springing,
    harm ticking);
  - **who gave the command**: the character's player, or the GM (playing a creature, or playing an absent player's
    character: M55). Kept for rights and the GM's log, never shown in the game's story;
  - the command's idempotency key, and a **correlation** that groups the events of one decision (one round's
    resolution, one walk, one script run) and a **cause** naming the event that led to it (a trigger set off by a step);
  - the **layer** it writes to (M13: always the run's layer for a run event; the character for a character event);
  - what it **touches** (EV4);
  - its **witnesses** (EV13) and its **look** (EV14), where it shows something;
  - its payload: the outcome, in the model's terms (EV15).
- **EV12. Facets on events.** An event can carry a GM-only part (a hidden hazard's DC, a creature's true name, a
  discovery's GM description, an assertion's veracity: M16, M44). The GM-only part is never sent to a player or a
  spectator, live or in playback (EV23); the filter is the server's, not the screen's (M16).
- **EV13. Witnesses.** Who saw or heard what an event shows is an outcome of the rules (sight, light, fog, hiding,
  hearing: M56, E6), so it's decided when the event is handled and recorded with it, per character: saw it, heard it,
  or only its result (a lasting effect seen afterwards, s:40). Live play, the GM's and players' logs, playback and
  "Previously on…" all read the recorded witnesses; none of them works sight out again. This is what makes a trap
  set off out of sight show no marker (s:40), a walk never reveal a destination it didn't reach (s:42, b:48), and a
  player's playback show only their own story (M53).
- **EV14. Looks.** An event that shows something names its look from the visual library (`lib/vfx.ts` today) with
  what the look needs (damage types, area, stroke, start time and duration: b:O, 30, 31), so playback draws exactly
  what play drew. Timings for playback are part of the event: a walk's route with the time at each step, a round's
  steps at their second, an effect's start (EV34). Nothing is recorded *only* for playback that isn't true of play.

## 5. Outcomes, randomness and determinism

- **EV15. Events record outcomes** (M50a). An attack is recorded as the dice, the hit or miss, the damage dealt by
  type, the health it took and from where (temporary first, M33), the effects that landed; not as "Mira attacked the
  ghoul". Projection rules fold these values into state; they never call the engine. So changing the rules or the
  projection code can't change a past session's result: it can only change what future commands decide.
- **EV16. Randomness is decided once, then recorded.** Corrected 2026-12-10 (Loren, G0e review; checked against
  today's `RollPrompt` and `PlanRollPrompt`):
  - **dice a person throws are thrown in their browser** by the 3D dice already in the product (`@3d-dice/dice-box`),
    whose physics decides the faces, as today. The browser sends the faces with the roll command; the server checks
    them (the dice the formula asks for, each face in range), scores them and records them in the event. That's the
    player's own rolls, plan dice and initiative, and the GM's rolls for an absent player (thrown in the GM's
    browser). The faces are trusted as they are today: the table trusts its players;
  - **what no one throws is drawn by the server** (a cryptographic random source) when the command is handled: the
    GM's creatures' rolls (made at once, 13.6), a round's **seed** (F5), a d8 scatter (M23a), initiative ties;
  - either way, once recorded a number is fixed: nothing random is drawn in a projection, a rebuild or a playback.
  A generated name is recorded the same way (EV17).
- **EV17. Anything from outside is recorded too.** A generated name or a generated portrait (OpenAI, A10) used in
  play is recorded as its result (the name; the media asset's identity), never generated again (M27a). Wall-clock
  time is the envelope's.
- **EV18. Definitions at a position.** The definitions a run reads are its pinned versions (M51). A rebase is an
  event (EV37), so for any position the pins in force are known, and a rebuild or playback at that position reads the
  definitions play read then (s:7). Since events carry outcomes (EV15), most events need no definition to rebuild at
  all; definitions matter to playback's looks (a portrait then, s:78) and to the GM's log's names.

## 6. Projections

- **EV19. What's projected.** From the run stream: the run's state (M52: tokens and presences, map parts' run values
  and run-made parts, fog of war per character per level, hidden tokens, statuses, standing orders, walks in
  progress, encounters and rounds, the clock, timers and script state, roll requests waiting, objectives' status, the
  roster, campaign characters' run state, pings), each character's knowledge and journal for that run (M46, M47), and
  the run's links in the graph ("knows", run-made relationships: M64). From a character's stream plus its runs'
  spans: the character's state (M28: health, strain, ranks, inventory, lasting effects, knowledge, journal), the same
  wherever its sheet is read (J6).
- **EV20. Projections update with the append.** The run's state and the touched characters' states are updated in
  the same transaction as the events that change them, so a read straight after a command sees its result, and there's
  never a moment when the events and the state disagree. Projections that can lag (search indexes, the GM's analytics,
  if any) are built after the commit and say so.
- **EV21. A player character's state in a run.** While a player's character is in a run, the run's events change its
  state (M28), and its projection is updated by them. Its sheet reads the same in the run, in a session, or in the
  Tavern (J6), because it's one projection.
- **EV22. Projection rules are versioned.** Each projection records the version of the rules that built it. When the
  rules change, affected projections are rebuilt (EV26), not trusted.
- **EV23. Updates, per viewer, and no eventual consistency** (Loren, r:107). Events are the store's record; screens
  never receive them and never fold them. What a screen receives is an **update**: after each commit, the changes
  the command made to the state that screen shows (Milo's health is now 3 of 8; the door is open; the goblin is
  here), in the UI's own terms through the typed client (plan G0), with the look to play for each (EV14). Because the
  projections were updated in the same transaction as the events (EV20), the update is the committed state, the
  same that any read would return: play is never shown a state that's still catching up. Each update is filtered for
  its viewer: the GM sees everything in their run; a player sees what their character witnessed (EV13) and knows
  (M17), never a GM-only part (EV12); a spectator sees what the players together could see (M4). Updates carry the
  run's position they bring a screen to, so a screen that missed one (a dropped connection) asks for the state from
  its last position and is never left wrong; nothing polls (b:12). The gateway's messages are G0e's. Playback
  (section 9) is the one place events themselves are read for viewers, on the server, and turned into the same kind
  of updates.

## 7. Snapshots

- **EV24. When.** A snapshot of a stream's projections is taken:
  - at the end of **every session** (M50a, required);
  - at a **rebase**, before and after (so a merge's state is at hand for the conflicts view, M10a);
  - at the end of **every round** in an encounter (so the GM's scrub of the last round, s:53, and playback of it start
    from it);
  - otherwise, when **measured cost** says so, not at a fixed count (Loren, r:234: a complex round can make more than
    500 changes). What's measured, per run (beside EV8a's figures): how long a rebuild from the latest snapshot takes,
    how many events and changes it folds, and how long a snapshot takes to write and how big it is. A snapshot is
    taken when a rebuild from the latest one would exceed the **rebuild-time target**, so a run of simple events goes a long way between snapshots and a run of heavy
    rounds gets them more often. A snapshot is only ever taken **between decisions**, never inside one correlation (a
    round's resolution, a walk, a script run: EV11), however many changes that decision makes.
    **How the estimate is worked out** (Loren, r:236). A rebuild runs the same projection rules over the same events
    that live play already ran when each command was handled (EV20), so play measures it as it goes:
    1. each command's handling already times its projection update (EV8a); the run keeps a running total of those
       times since its latest snapshot;
    2. the estimate of a rebuild is the time to load the latest snapshot (measured the last time it was loaded, or
       from its size) plus that running total, multiplied by a **calibration factor** (starting at 1);
    3. after each commit, if the estimate is over the target, a snapshot is taken of the projections as they stand at
       that position (they're already current, so it's a copy, not a fold), in the background, outside the queue
       (EV8a), and the running total starts again from zero;
    4. whenever a real rebuild happens (a server restart, a rules change, the digest check in EV27), its
       actual time is compared with what the estimate said, and the calibration factor is moved toward the ratio, so
       the estimate follows what rebuilds really cost on that server.
    Nothing here needs a model of what each event costs: the cost is measured, event by event, in live play.
    **Where the target comes from** (Loren, r:236: keep the table responsive). In live play, projections are updated
    with each command (EV20), so a screen's refresh never waits on a rebuild. A rebuild happens only when the state has
    to be folded again: after a server restart mid-session, a rules change, or a playback jump. While it runs,
    the run's queue waits (EV8), so the table feels it as a stall. The target is therefore the **longest stall the
    table should feel**, the same figure as EV8a's "commands waiting longer than a second" indicator: one setting for
    responsiveness, not two. If a rebuild would stall the table past it, it's time for a snapshot;
  - for a character stream, when it joins and leaves a run.
- **EV25. What it holds:** the stream and position it was taken at, the pins in force (EV18), the version of the
  projection rules (EV22), the projected state, and an **outcome digest** (EV27).
- **EV26. Rebuilding.** A projection is rebuilt from the latest usable snapshot (same rules version) by folding the events after it. A snapshot can always be rebuilt from the one
  before it plus the events between, and so from the start (M50a). Scenario 76 (a run rebuilt from an empty database)
  is a rebuild from position 1.
- **EV27. A rebuild never changes what happened** (M50a). The **outcome digest** is a fixed reading of the state that
  matters to play, independent of how projections are shaped: every character's health, strain, ranks, inventory and
  effects; every token's place; every map part's run values; knowledge and journals; objectives; the clock. When a
  snapshot is rebuilt under new rules, its digest must equal the old one's; if it doesn't, the rebuild is refused and
  reported as a bug, and the old snapshot stays in use. The digest's reading is itself versioned, and only ever
  extended.

## 8. Corrections (no undo)

Loren, 2026-12-10: undo was dropped. An oops at the table has consequences, or the GM puts it right; the stream is
never rewound. This replaces scenario 54 ("a round is undone from its events"), discoveries Q10 ("the run's general
undo") and the Tavern's undo in G0b question 2a.

- **EV28. Corrections are ordinary events.** The GM's interventions (M56, E13: set or restore health, move a token,
  add or take an item, end or add an effect, retract a reveal from a character, change the clock, open or close a
  door, re-arm or spend a hazard) are events like any other, recorded as the GM's and shown as such in the GM's log.
  They change state from now on; they never remove or hide what came before, and later events stand.
- **EV29. In the Tavern** (question 2a), the GM corrects the same way, on the character's stream: a refund for a
  purchase, an item returned, a rank taken back (TavernCorrected, naming what it corrects).
- **EV30, EV31.** Withdrawn with undo.
- **EV32.** Merged into EV28.

## 9. Playback

- **EV33. Playback is a reading of the stream.** A run (or a span of it: a session, a round, the last session) is
  shown by reading its events in order and drawing each by its look (EV14) at its recorded timing, at a pace the viewer
  chooses (one second a second, faster, a step at a time), jumping to any moment by rebuilding to the nearest snapshot
  and folding forward (M53, s:76). Playback never changes the stream. How this changes the way round playback is presented
  today is checked with Loren when the frontend is integrated (r:289, backlog 57).
- **EV34. Pace and timing.** Out of rounds, playback uses game time and wall time from the envelope (EV11), with long
  quiet gaps shortened; a walk plays its route at its recorded step times; a round plays a second at a time from its
  shared start (F11).
- **EV34a. The recap pace** (Loren, r:287). "Previously on…" (b:56) plays a whole session in a few minutes, not at
  play's pace: it's fitted to a **target length** (a setting, starting at about three minutes for a session, the
  player able to slow it, pause or skip). To fit it: quiet gaps are cut out entirely, not shortened; walks play at many
  times their speed; a round plays its seconds quickly, with only the moments that changed something for that player
  held long enough to see (a hit, a fall, a door, a reveal); and events that show that player nothing are left out
  (EV35). The pace is worked out from the span's events before it starts, so the recap ends when it says it will.
- **EV35. Each viewer's film.** A player's playback shows only what their character witnessed (EV13) and only the
  player-facing parts (EV12), with the fog of war and knowledge they had **then** (folded to that moment), not what
  they know now. The GM sees everything, including their corrections, marked as the GM's. "Previously on…" (b:56) is a player's playback of the last session at the
  recap pace (EV34a).
- **EV36. Scrubbing** through a round's playback, by the GM and by players as today (F11, s:53, Loren r:289), is
  playback: it moves the viewer's view, not the run; a player scrubs their own film (EV35).

## 10. Pins and rebases in the stream

- **EV37. A rebase is an event** (M10): from which campaign version to which, and the GM's choices for each conflict
  (M10a: upstream, theirs, or a merged value), so a rebuild merges the same way. What the rebase did to the run's own
  layer (characters made from changed placements: none, per question 10; tokens: stay where play left them, wa) is
  part of its outcome.
- **EV38. Building a run** (session zero, M11) is events too: the run made with its pin; a character and a token for
  each placement (M28, M41), each with its generated name (M27a); doors, lights and the rest at their starting values
  only as they're first changed (M39: the run's layer is sparse).

## 11. Things that take time

- **EV39. Walks** (M56, E3, b:48). A walk is decided when it's asked: the rules work out the route step by step
  against the run's state at that moment, cutting it short at the first hazard, trigger, level link or sighting that
  stops it, and record the steps taken with their times, what each revealed to whom, and what stopped it. The token
  is at the walk's end as soon as the command is handled; screens play the walk over its recorded duration (EV14). A
  later command that would affect the walker mid-walk (another player shuts a door in front of them) is decided
  against the walk as recorded (section 16, question 4).
- **EV40. Rounds** (M59). A round is a sequence of events in one correlation: the round opened; each actor's plan
  submitted (hidden from everyone but its planner and the GM until resolution); plan dice rolled before Ready (F4);
  the countdown started for the last planner (s:50, its start time recorded so every screen counts from the same
  moment); the round's seed drawn; then the resolution, as the events it decided, each at its second (moves, attacks,
  effects, hazards springing: F5–F9). If resolution needs a save or a roll-off (F10), it records how far it got, asks,
  and on the answer resolves the rest from the same seed and recorded answers, so it gives the same result whenever
  the answer arrives (M51). Triggers fire after the round (F9).
- **EV41. Game time** advances only by events: the GM moving the clock, a round's 6 seconds, a walk's duration, a
  rest. Each advance records what came due within it, in order: timers firing, ON triggers coming true, harm and
  effects ticking (E10, M61, s:41).
- **EV42. Scripts** run when a command, a trigger or a timer runs them; what a script changes is recorded as the
  events it caused (correlated to the script run), so a rebuild never runs a script. A script that fails records the
  failure and changes nothing (H2). `select()` and `ask()` are a waiting request (EV10) whose answer is an event (M61).

## 12. Event shapes over time

- **EV43. Events are never rewritten.** Each event type has a numbered shape. When a shape changes, events already
  stored keep theirs, and an **upcaster** turns an older shape into the current one as it's read. An upcaster only
  reshapes; it never decides an outcome (EV15). A type that's retired keeps its upcaster for as long as streams hold it.
- **EV44. Exported runs.** Export moves a campaign's latest version and its pinned world (A9), not runs, so streams
  don't travel between servers today. If they ever do, positions and identities (EV3, EV5) are already global enough.

## 12a. Many GMs at once (multi-tenancy)

Loren, r:57: the server is **multi-tenant**: several GMs host runs of different campaigns on different worlds at the
same time, and nothing one does may land in, slow down or be seen from another's. G0a already has the pieces (A6: a
GM's world is their own; A8: the scope is always in the address); this section says what the event store and the
projections need so every write lands in the right place.

- **EV45. The world is the boundary.** Every artifact, stream, event, projection row, snapshot, link, media asset and
  job belongs to exactly one **world**, directly or through its campaign and run (M5, M15). A world has one GM (M5,
  A6), so the GM's tenancy is the set of their worlds. Only three things cross worlds, and each is checked where it
  does: **users** (one person can play in two GMs' runs, and a GM can play in someone else's campaign as a player:
  M4), **invitations** (the GM who made them, M2), and the **code** (the engine, the projection rules and upcasters are
  the same for everyone). A player's character lives in one world (M28), so its stream is inside that world too.
- **EV46. Every event carries its full address.** The envelope (EV11) records the world, the campaign and the run
  (or, for a character stream, the world and the character), not just the stream. Denormalized on purpose: any
  event, row or log line says whose it is without a lookup, and the database can check it (EV48).
- **EV47. Commands are addressed in full, and the address is proved.** A command names world, campaign and run (A8,
  G0e's `/worlds/:w/campaigns/:c/runs/:r/…`). Before anything else the server proves the chain: the run belongs to that
  campaign, the campaign to that world, and the user has rights there (M4). A bare run id is never enough, and
  nothing infers a scope from "the current one" (wa rule 4). Every artifact a command names (a target, an item, a map
  part) must be in that run's layer stack (M13: the run's own layer, its pinned campaign version, its pinned world
  version); one from anywhere else refuses the command, so an identity guessed or copied from another world can't be
  used, even though identities are global (M15).
- **EV48. The database enforces it too.** Defense in depth, so a bug in a handler can't write across worlds:
  - every table that holds world-owned data has the **world** in its key, and references between rows include it
    (a run's token can only point at a character of the same world), so a cross-world reference is a constraint
    violation, not a convention (b:51);
  - **row-level security** in PostgreSQL, keyed on the world (and for players, on what they may read), set at the start
    of each transaction from the proved address (EV47); a query that forgets its filter returns nothing rather than
    another GM's rows;
  - one database and one schema for everyone (not a database or schema per GM), which keeps migrations, the event
    store and the links table single, with the world key and row-level security doing the separating. G0d works out
    the keys, policies and partitioning (the event store partitioned by world or run if it grows).
- **EV49. Nothing shared in memory that belongs to someone.** In a server process, anything cached is keyed by what
  makes it safe: definitions by their **immutable version** (two runs on the same world version can share one cached
  copy, since nothing can change it), run state by run and position. There's no "current world" or "current run"
  held anywhere outside a command's own handling. Each run has its own random source (EV16), its own clock and its own
  timers and scripts (EV41, EV42).
- **EV50. Updates go to the run's room only.** A screen subscribes to a run, and the subscription is authorized like a
  command (EV47); updates (EV23) fan out only to that run's subscribers, then through each viewer's filter (EV23). A user in
  two sessions at once (playing in one GM's run, watching another as a spectator) has two subscriptions, each filtered
  on its own. A player's dashboard across worlds reads only their own characters and runs, by their account.
- **EV51. Scripts are confined to their run** (M60). A script reaches only its run's state, through the model,
  scoped to the run; and it has limits (steps, time, memory per run), so a GM's runaway script fails on its own
  (H2) without slowing anyone else's table.
- **EV52. Fair shares.** One writer per run (EV8) already keeps runs from blocking each other; on top of that:
  - commands from all runs share the server's workers fairly (round robin across runs with waiting commands), so a
    busy run can't starve a quiet one;
  - rebuilds, snapshots and playback preparation are background jobs, throttled and tagged by world, always behind
    live commands;
  - per-GM limits on what costs money or space: OpenAI calls for names and artwork (A10), media storage (G6), and
    how many runs can be in session at once, each counted by world and GM (section 16, question 6).
- **EV53. Everything observable is tagged, nothing private is logged.** Metrics, traces and logs carry world,
  campaign, run and command type (EV8a), so a slow table or a noisy GM can be found; they never carry game content
  (descriptions, names, journal text, GM-only facets).
- **EV54. Backups and restores per world.** A database restore to a point in time rolls back every GM at once, so
  it's for disasters only. A GM's own "put it back" is per world: export and import (A9) for authored content, the GM's
  corrections (EV28) for play. Deleting a world deletes everything inside it and nothing else, which the world key (EV48) makes a
  single, checkable operation.
- **EV55. Admins run the server, not the games** (M4). An admin sees each world's operational figures (sizes, queue
  metrics, costs: EV8a, EV52) but not its content, unless they're also a GM or player there (section 16, question 5).

## 13. The events, area by area

Each line is an event (past tense), with the command that asks for it where a person does, and what it changes.
Names are the model's; the shapes are G0d's and G4's. Events marked **GM** are the GM's interventions (EV28), shown
as such in the GM's log. "Rules" means it follows by itself from another event.

### 13.1 The run and its pins

| Event | Asked by | Changes |
|---|---|---|
| RunCreated (pin, run name) | GM: create run | the run, its stream |
| RunImported (the run's state at import, today's session notes) | the importer | the run's projections, then a snapshot; the stream's first event for a run brought from today's app, which recorded no history (G0d section 13, Loren 2026-12-10) |
| RunBuilt (characters and tokens from placements, names) | GM: start session zero | roster, tokens (EV38) |
| CharacterJoinedRun / CharacterLeftRun | GM: add / write out; rules (death, end) | the party; markers on the character's stream (EV2) |
| RunRebased (from, to, conflict choices, effects) | GM: rebase | pins, the run's layer (EV37) |
| RunEnded (completed or terminated) | GM: end run | every living character to the Tavern (M11, J4) |

### 13.2 Sessions and the table

| Event | Asked by | Changes |
|---|---|---|
| SessionOpened (game time) | GM: open lobby | the session (M14, M54) |
| PlayerJoined / PlayerLeft | player's page checking in / leaving | presence |
| PlayerAddedForGM / PlayerLeftOut / PlayerLetIn | GM | presence, who plays whom (s:16) |
| SessionBegun / SessionEnded (summary) | GM | the session; a snapshot (EV24) |
| ActingAsChanged (GM acts as an actor, or back) | GM | the GM's view; recorded so the log says who acted (M55) |
| ControlLent / ControlReturned (an actor lent to a player) | GM | who may command the actor (s:17) |
| Pinged (spot, level) | anyone | shown for a few seconds (s:74) |

### 13.3 Characters, the roster and the actor's sources

| Event | Asked by | Changes |
|---|---|---|
| CharacterMade (creature, name, overrides, by placement or in play) | GM: add a character; rules (EV38) | roster, run character (M28) |
| CharacterOverridden (fields) | GM; player within the rules | the character's layer (M27) |
| CharacterPlaced / CharacterRemovedFromMap (to roster) | GM: place, stage; rules (fled) | tokens, roster (M32, question 10) |
| CharactersDismissed (which) | GM | roster (question 10) |
| PresenceStaged (level) | GM: stage a level | placeholders become presences (M32, s:21) |
| HealthMaximumRolled (dice) | rules, first time needed | health (M33, b:46) |
| Damaged (by type, amount, from temporary and current, cause) | rules | health |
| Healed / TemporaryHealthGained | rules; **GM** | health |
| HealthSet | **GM** | health |
| Died | rules | the character is gone (M29) |
| StrainTaken / StrainDrained (rest) | rules | strain (s:62) |
| EffectLanded (copy, rounds or time, source) / EffectEnded (why) / EffectTicked | rules; **GM** | effect instances (M22, M33) |
| ItemAdded / ItemRemoved / ItemMoved / ItemStacked | player (stow, move); rules (loot, grant); **GM** | inventory (M34) |
| ItemEquipped / ItemUnequipped | player; Refit in a round | inventory, the actor's sources (s:59, s:64) |
| ItemWorn (durability) / ItemBroke | rules (acid, b:M) | item instance (s:60) |
| RankGained | **GM**; the Tavern | ranks (M24) |
| RelationshipSet (from, to, stance) / FactionStanceSet | **GM**; scripts; rules (a charm) | relationships (M32, s:20) |
| TagAdded / TagRemoved | **GM**; scripts | tags (M35) |
| NameGenerated (for whom, theme, name) | rules, where a character is made | recorded name (M27a, EV17) |

### 13.4 Moving and seeing

| Event | Asked by | Changes |
|---|---|---|
| WalkTaken (route with times, steps revealed, stopped by) | player or GM: walk | token, fog of war (EV39, s:42) |
| WalkCutShort (where, by what) | rules, when something done mid-walk would have stopped it | token, fog of war (EV39, question 4) |
| TokenMoved | **GM**; scripts | token |
| LevelLinkOffered / LevelLinkTaken / LevelLinkDeclined | rules; player answers "Go to …?" | token to the linked level (M37, E5, s:24, s:25) |
| StandingOrderSet / StandingOrderCleared | player; rules (encounter starts) | standing orders (E4) |
| Seen (who, what, level) | rules | fog of war per character (E6, s:28); usually folded into the event that caused it as witnesses (EV13) |
| Hid / Revealed (Hide, Search result) | player; rules | hidden tokens (E7) |

### 13.5 The map's run values

| Event | Asked by | Changes |
|---|---|---|
| DoorOpened / DoorClosed / DoorLocked / DoorUnlocked / LockPicked (roll) | player (Interact); rules (triggers); **GM** | door run values (M39, s:27) |
| LightSwitched / MapEffectStarted / MapEffectStopped | rules; scripts; **GM** | lights, map effects (s:39) |
| HazardActivated / HazardSwitchedOff / HazardSprang (whom, saves, damage) / HazardSpent / HazardRearmed | rules; triggers; scripts; **GM** | hazards (M38, s:29–s:38) |
| TerrainChanged (what changed it; traits before and after; a hazard it starts, such as burning oil) | rules; scripts; **GM** | terrain's run values (M38, D11, s:34, s:36) |
| TerrainAdded / TerrainRemoved (run-made: oil spilled, a slick burnt away) | rules; **GM** | the run's terrain (M40) |
| LingeringHarmBuilt / LingeringHarmDecayed | rules, as time passes | per character, per hazard (s:32, s:41) |
| TriggerFired (whom, outcomes) / TriggerFound / TriggerRearmed | rules; Search; **GM** | triggers (M38, s:38) |
| MapPartAdded / MapPartChanged / MapPartRemoved (run-made: a wall fixed, an area left by an action) | **GM**; rules | the run's map parts (M40, s:75) |
| SoundPlaylistChanged / SoundPlayed | **GM**; scripts | sounds (D6) |

### 13.6 Rolls

| Event | Asked by | Changes |
|---|---|---|
| RollRequested (type, bonuses, (dis)advantage, visibility, queue place; asked by the GM or by the rules for a cause, with every save that throw decides) | **GM**; rules (a hazard catching someone, an effect landing) | the queue (M57, s:56) |
| RollMade (formula, faces, result, rolled by player or GM for them) | player: roll; GM for an absent player; rules, at once, for the GM's creatures | the request settled, if there was one; result to its cause (EV16) |
| Assisted (helper, whose roll) | player (Assist) | advantage on that roll (s:51) |

One request and one roll, whoever asks (Loren, r:494: a rules-raised save is the same thing as the GM's request).
What differs is carried in the request: who asked (the GM, or the rules for a cause such as a hazard or an effect);
its visibility (the GM's choice, or for the rules' requests the default: the player sees the dice and the result, the
GM only the result, M57); and how many saves the one throw decides (one per interaction, each with its own modifier,
wa).

A roll for one of the GM's creatures, which the server makes at once (wa: the server rolls only for the GM's
creatures), has no RollRequested, because no one is asked and nothing waits: it's a RollMade alone, rolled by the
rules, recorded in the same decision as what caused it (its correlation, EV11), with the same formula, faces and
result as any other roll. Its visibility follows the cause's (a goblin's save against a trap everyone saw is seen by
everyone who witnessed it, EV13).

### 13.7 Encounters and rounds

| Event | Asked by | Changes |
|---|---|---|
| EncounterStarted (level, members) / ActorJoinedEncounter / ActorLeftEncounter / EncounterEnded | **GM**; rules (link taken) | encounters (M58, s:48) |
| RollRequested (type: initiative), one per player's actor | rules, as the encounter starts | the queue: who still has to roll (13.6) |
| RollMade (initiative), one per actor | the player; the GM for an absent or slow player; rules, at once, for the GM's creatures | each actor's initiative; who rolled it is recorded, so playback shows who was rolled for in their absence (Loren, r:515) |
| InitiativeSet (the order) | rules, once every initiative is in | turn order for ties (M58) |
| RoundOpened | rules; GM | the round |
| PlanSubmitted (steps) / PlanWithdrawn | player; GM for creatures | plans, hidden until resolution (EV40) |
| PlanDiceRolled | player before Ready | the plan's dice (F4) |
| PlannerReady / CountdownStarted (start time) | player; rules | the round (s:50) |
| RoundSeedDrawn | rules | the round's seed (EV16) |
| RoundStepResolved (actor, second, step, outcome) | rules | tokens, health, effects, hazards: the resolution as events (F5–F9, s:43–s:47, s:52, s:55) |
| RoundResolutionPaused (awaiting which roll) / RoundResolved | rules | the round (F10) |
| RoundStoryWritten (per player, second person; the GM's recap) | rules | logs (F12, s:53) |

### 13.8 Discoveries, knowledge, the journal and objectives

| Event | Asked by | Changes |
|---|---|---|
| DiscoveryAuthored (by the GM, in the run; undiscovered until revealed) | **GM** | the run's discoveries (M42, Q17) |
| RevealAttempted (who, path, roll, DC, outcome) | rules (proximity, encounter); player (Search, examine) | attempts, for retries (M46) |
| DiscoveryRevealed (to whom, path, reason) | rules; **GM** (table play, an NPC: Q13) | knowledge, "knows" links (M46, M64) |
| GrantGiven (item to the finder, modifier, map knowledge, assertion, objective) | rules, with the reveal | inventory, modifiers, fog of war, knowledge, objectives (M43) |
| JournalEntryWritten (frozen copy) | rules, with the reveal | the character's journal (M47, s:67) |
| DiscoveryShared (from, to) | player | journal entries replicated, knowledge (Q1, Q1a) |
| JournalNoteWritten / JournalNoteEdited | player; GM may edit | notes (Q17, Q17a) |
| RevealRetracted (from whom) | **GM** | knowledge (EV28) |
| ObjectiveAssigned (to whom) / ObjectiveRevealed / ObjectiveDetailsRevealed | rules (grant); **GM**; scripts | objectives (M48, s:69, s:70) |
| ObjectiveSucceeded / ObjectiveFailed / ObjectivePenaltyApplied | **GM**; scripts; rules (deadline) | objectives |

### 13.9 Time, scripts and improvisations

| Event | Asked by | Changes |
|---|---|---|
| ClockAdvanced (by, what came due) | **GM**; rules (round, walk, rest) | the clock (EV41, s:73) |
| Rested (short or long) | GM; party | strain, health per the rules (s:62) |
| TimerStarted / TimerFired | scripts; rules | timers (M61) |
| OnTriggerArmed / OnTriggerFired | scripts; rules | armed conditions (M61, s:71) |
| ScriptRan (which, by what) / ScriptFailed (why) | control, trigger, discovery, objective, console | correlates the events it caused (EV42) |
| VariableSet (`game.vars`) | scripts | script state |
| ScriptAsked / ScriptAnswered (`select()`, `ask()`) | scripts; GM | waiting request and answer (EV10) |
| ImprovisationAsked (line of intent) | player | an improvisation (M23a, s:34) |
| ImprovisationRuled (outcome, cost, time, check, failure) | **GM** | the improvisation |
| AreaPlaced (by player) / AreaMovedByGM / AreaScattered (d8) | player; GM; rules | the area, then a hazard (M23a) |
| ImprovisationPlayedOut | rules | its outcome's events |

### 13.10 The character stream (outside runs)

| Event | Asked by | Changes |
|---|---|---|
| CharacterCreated (creature, profession's starting rank, name offered and chosen) | player | the character, in the Tavern (C3, s:12) |
| JoinedRun / LeftRun (run, position, why) | rules (from the run's CharacterJoinedRun, CharacterLeftRun) | markers (EV2) |
| LevelledUp (rank) | player in the Tavern | ranks (question 2a) |
| Bought / Sold (item, price) | player in the Tavern | inventory, money |
| Mended / Upgraded (item, cost) | player in the Tavern | item instances |
| Refitted / Restocked | player in the Tavern | inventory |
| PlayerChanged / PlayerRemoved | GM; admin | whose it is (M28, A3) |
| Retired / Memorialized | GM; rules (death) | shown as fallen (M29) |
| TavernCorrected (what it corrects: refund, return, rank) | GM | inventory, money, ranks (EV29) |

## 14. Coverage: every way play changes a run

G0a's play capabilities (E1–E13, F1–F12, G1–G3, H1–H4) and C4–C7, each with its events. Every one is a command
producing events above; nothing changes run state behind the store's back (plan, check 3).

| G0a | Events (section 13) |
|---|---|
| E1 sessions | 13.2 |
| E2 acting as | ActingAsChanged, ControlLent; actor on every envelope (EV11) |
| E3 walks | WalkTaken (EV39) |
| E4 standing orders | StandingOrderSet, StandingOrderCleared |
| E5 level links | LevelLink…, ActorLeftEncounter |
| E6 sight | witnesses (EV13), Seen |
| E7 Hide and Search | Hid, Revealed, RevealAttempted, TriggerFound |
| E8 Interact, Use, Assist, locks | Door…, LockPicked, Assisted, ItemAdded / Removed, EffectLanded |
| E9 roll requests | 13.6 |
| E10 game time | ClockAdvanced, Rested, EffectTicked, LingeringHarm…, TimerFired |
| E11 pings, played map effects | Pinged, MapEffectStarted (shared start in its look, EV14) |
| E12 improvisations | 13.9 |
| E13 the GM's tools | every **GM** event (EV28) |
| F1 encounters | Encounter…, RollRequested and RollMade (initiative), InitiativeSet |
| F2–F5 plans and resolution | 13.7 |
| F6–F9 combat, movement, effects, hazards | RoundStepResolved and the events it carries; Hazard…, TriggerFired |
| F10 waiting for a save | RollRequested (by the rules), RoundResolutionPaused (EV40) |
| F11 playback, scrub | playback (EV33–EV36) |
| F12 stories | RoundStoryWritten |
| G1–G3 discoveries, objectives | 13.8 |
| H1–H4 scripts | 13.9 |
| C4 health | HealthMaximumRolled, Damaged, Healed, HealthSet |
| C5 inventory | Item… |
| C6 strain, ranks, tags | Strain…, RankGained, Tag… |
| C7 journal | JournalEntryWritten, JournalNote…, DiscoveryShared |

## 15. The scenarios, walked

Each scenario from [greenfield-scenarios.md](../greenfield-scenarios.md) as its commands and events. Authoring
scenarios (worlds and campaigns) are versioned editing and have no run events; the rows each leaves are G0d's.

| # | Commands → events |
|---|---|
| 1 | Authoring publishes world v2 and campaign v2; GM rebases Run A → RunRebased (v1→v2). Run B has no event and reads v1 (EV18). |
| 2 | Authoring only (M13: the world layer is read-only from a campaign). |
| 3 | Rebase → RunRebased: the typo fix merges; where the run had overridden the field (CharacterOverridden earlier), the run's value wins (M10a default). |
| 4 | Rebase → RunRebased records the character removed upstream as a conflict resolved "keep theirs" by default; the run's character stays. |
| 5 | Identities are never reused (M15, EV5): the run's events name the old character's identity, which the new one can't take. |
| 6 | Authoring and rights (M4); no run events. |
| 7 | Playback of session 1 reads the pins in force at those positions (EV18), before the two RunRebased events. |
| 8 | Each run's stream has its own Damaged events and CharacterOverridden (name "Mr. Sigerson"); the campaign's Sherlock is untouched (M13). |
| 9 | Authoring (the campaign character's template changed); a run sees it after a rebase. |
| 10, 11 | Superseded by M27 (any template field can be overridden; who may is a matter of rights). |
| 12 | Character stream: CharacterCreated (Human, starting rank, name chosen); in the Tavern (no run marker). |
| 13 | Run A: Damaged, TagAdded (scar), CharacterOverridden (name), ItemAdded ×2, JournalEntryWritten; CharacterLeftRun → LeftRun. Character stream: JoinedRun (Run B) → its projection carries all of it (EV21); the journal folds entries from both spans. |
| 14 | Run A: CharacterJoinedRun again; its token placed where the GM places it; its state is the character's current state (EV21), not Run A's old copy. |
| 15 | CharacterMade (in play, creature, generated name) in that run's stream only (M28). |
| 16 | PlayerAddedForGM; ActingAsChanged (GM as Milo); commands for Milo's actor carry actor = Milo, given by the GM; PlayerJoined; ActingAsChanged back. |
| 17 | ControlLent (hireling to the player) … ControlReturned. |
| 18 | Rights (M4): authoring commands refused while acting as; ActingAsChanged back. |
| 19 | The actor's capabilities are assembled from sources (M31); events change sources (RankGained, ItemEquipped). |
| 20 | RelationshipSet (charm, one direction); FactionStanceSet (watch ↔ party, watch ↔ cult). |
| 21 | PresenceStaged moves the presence; placeholders aren't actors and get no events. |
| 22 | RunBuilt makes 18 rat characters and 5 campaign-character tokens; WalkTaken moves a rat; the world's placement moves by authoring; RunRebased leaves the rat where play left it (wa); a new run's RunBuilt uses the new spot. |
| 23 | Authoring. |
| 24 | WalkTaken onto a link → LevelLinkOffered → LevelLinkTaken (arrives on the link back). |
| 25 | In a round: RoundStepResolved reaching the link → LevelLinkOffered after the step plays (EV40). |
| 26 | Authoring; CharacterJoinedRun → CharacterPlaced at the party start. |
| 27 | Run A: LockPicked (roll) → DoorUnlocked, DoorOpened. Run B: nothing; the definition's starting value stands (M39). |
| 28 | Witnesses and Seen fold into each character's fog of war per level (EV13, EV19). |
| 29 | WalkTaken stopped by the pit → HazardSprang (RollRequested by the rules / RollMade, Damaged) → Hid off; later Search → TriggerFound; GM: HazardRearmed. |
| 30 | HazardSprang → HazardSpent (once-only); the map part's run value is spent. |
| 31 | TriggerFired (plate) → HazardActivated; mid-round, the cloud is active from the next RoundOpened (rules); SoundPlayed (hiss) witnessed by hearing even when hidden; RollMade fails the save → EffectLanded (Poisoned). |
| 32 | Action → MapPartAdded (fire wall, run-made); crossing → HazardSprang, LingeringHarmBuilt; leaving → LingeringHarmDecayed as ClockAdvanced passes; HazardSpent. |
| 33 | LevelLinkTaken; the burn is an effect instance on the character, so it goes with it (M33). |
| 34 | ImprovisationAsked → ImprovisationRuled (2 s, Might DC 12) → AreaPlaced → RollMade (plain miss) → AreaMovedByGM, or natural 1 → AreaScattered (d8); the oil lands → TerrainAdded (oil, Flammable, Slippery); next round the torch → TerrainChanged (lit; a burning hazard starts) → HazardSprang ×n → HazardSpent and TerrainRemoved after 3 rounds. |
| 35 | WalkTaken through never-shown gas → RollRequested by the rules (player sees their dice, GM the result) → RollMade → EffectLanded; EffectTicked per 6 s walked. |
| 36 | TerrainChanged (fire thaws the pond to deep water, permanent; a cone of cold freezes the harbour: Frozen, Slippery). Speed halving is the actor's assembly from the terrain's trait (M31). |
| 37 | Aura on the ghoul's effect: moving within 10 ft → RollRequested by the rules; a pass recorded on the effect instance until they leave (EffectLanded / EffectEnded). |
| 38 | TriggerFired (plate) → HazardSprang (darts); TriggerFound for the plate doesn't touch the darts; lever Interact → TriggerFired → DoorOpened (trap door) over the acid pool. |
| 39 | MapEffectStarted (fog, 10 ft); sight, witnesses, targets and Hide read it (EV13). |
| 40 | HazardSprang with no witness among the player's characters → nothing shown; EffectLanded on someone they see is shown (EV13). |
| 41 | ClockAdvanced (GM, rest) → LingeringHarmDecayed, EffectTicked, in order (EV41). |
| 42 | WalkTaken stopped by a trap: steps after the stop aren't taken, so their sightings aren't recorded (EV39). |
| 43 | PlanSubmitted ×n → RoundSeedDrawn → RoundStepResolved (backstab, second 2) → RoundStepResolved (rifle shot interrupted, fails). |
| 44 | RoundStepResolved (pursue) … attack only while time is left: the rule decides; the steps say what happened. |
| 45 | RoundStepResolved per second, evade and pursue re-decided against the target's spot then. |
| 46 | PlanSubmitted with a readied reaction; RoundStepResolved (triggered, robs time). |
| 47 | RoundStepResolved (incapacitated) → later steps resolve as nothing. |
| 48 | Two EncounterStarted on one level, each with its own RoundOpened… (membership per actor, M58). |
| 49 | Two runs, two streams; nothing shared but definitions. |
| 50 | CountdownStarted (start time) read by every screen (EV40). |
| 51 | Assisted → the helped actor's next RollMade records advantage and the helper; if a roll is already waiting, it applies to that one. |
| 52 | RoundStepResolved (attack at a spot; dice still recorded, no one hit) → TerrainChanged (the torch lights flammable terrain there). |
| 53 | Playback a second at a time (EV34, EV36); players can't plan during it (the round is in its playback phase in the run's state); RoundStoryWritten (GM's recap; each player's own story). |
| 54 | Retired with undo (Loren, 2026-12-10): a round stands; the GM corrects what needs it (EV28). |
| 55 | PlanSubmitted (guard's reaction watching an ally within 10 ft) → RoundStepResolved (triggered). |
| 56 | RollRequested (visibility) → RollMade; the update shows dice and result per the visibility (EV23). |
| 57 | Two commands with one idempotency key → one RollMade (EV9). |
| 58 | The effect copy's tuning is in the ring's definition (authoring); EffectLanded carries the tuned copy (M22). |
| 59 | ItemUnequipped → EffectEnded for "while equipped"; "runs" effects stay (no event). |
| 60 | HazardSprang (acid) → ItemWorn for exposed items only → ItemBroke at 0. |
| 61 | Authoring (two fields on the item). |
| 62 | StrainTaken; Rested (short) → StrainDrained (1 each); Rested (long) → all but 1. |
| 63 | EffectLanded (months, by game time) → EffectEnded when ClockAdvanced passes it; "while in use" ends with ItemUnequipped or the use ending. |
| 64 | Out of a round: ItemMoved (stowed). In a round: PlanSubmitted with Refit → RoundStepResolved → ItemEquipped (2 s, bonus action). |
| 65 | RevealAttempted (Search in range) → DiscoveryRevealed → GrantGiven (the dagger to the finder) → JournalEntryWritten. The boot: a discovery with no item grant. |
| 66 | Each attachment is a reveal path (M45): Interact with the lever → TriggerFired → DiscoveryRevealed; examining the door → RevealAttempted; the shopkeeper → GM reveals by hand (DiscoveryRevealed, reason: the NPC). |
| 67 | DiscoveryRevealed → JournalEntryWritten for each character who learned it, in that run (M47). |
| 68 | Veracity is the discovery's GM-only part (EV12); "contradicts" is an authored link (M49). |
| 69 | ObjectiveRevealed → later ObjectiveDetailsRevealed; deadline passes on ClockAdvanced → ObjectiveFailed → TimerStarted; two weeks later TimerFired → ObjectivePenaltyApplied. |
| 70 | ObjectiveAssigned (two characters) in Run A; (the party) in Run B. |
| 71 | ScriptRan → VariableSet, HazardActivated; OnTriggerArmed → OnTriggerFired → HazardActivated. |
| 72 | 13.2: SessionOpened, PlayerJoined ×n, SessionBegun, SessionEnded (summary, snapshot). |
| 73 | ClockAdvanced by rounds, walks and the GM → TimerFired. |
| 74 | Pinged. |
| 75 | MapPartChanged (run layer) in session; editing the campaign itself is authoring, reaching the run by rebase (M13). |
| 76 | Rebuild from position 1 (EV26); playback from the first event (EV33). |
| 77 | RunEnded → CharacterLeftRun (each living character) → LeftRun on their streams; Died earlier → Memorialized. |
| 78 | Looks and envelopes reference media identities (EV14); playback reads the portrait the pins named then (EV18). |

## 16. Questions for Loren

1. **The event store: ours, or a library?** (plan G4: "the store is ours, in PostgreSQL beside everything else, or a
   maintained library on top of `@nestjs/cqrs` that stores them there; G0 picks which"). The candidates:
   [Emmett](https://event-driven-io.github.io/emmett/event-stores/postgresql.html) (a maintained Node event-sourcing
   library with a PostgreSQL store, not tied to Nest), and Nest-specific packages such as
   [@event-nest](https://www.npmjs.com/package/@event-nest/core) and
   [@ocoda/event-sourcing](https://www.github.com/ocoda/event-sourcing). *Proposed:* **our own**, on
   `@nestjs/cqrs` for commands, handlers and aggregates. What this document needs from a store is small (an
   append-only table with positions per stream, an expected-position check, a transaction shared with the
   projections and the links table) and a library's part of it is the easy part; the parts that are ours either way
   (witnesses, the character stream's run spans, snapshots with outcome digests, upcasters) would
   have to be built around a library's model rather than in it. Our own keeps one database, one transaction and no
   dependency to outgrow.
   *Answered (Loren, 2026-12-10):* approved, though Loren generally prefers buy over build: revisit if the event
   sourcing becomes too complex, especially if an offering within the existing stack (NestJS, PostgreSQL) appears.
   To keep that cheap, the store sits behind its own interface (append with an expected position, read a stream from
   a position, snapshots), so a library could replace it without touching handlers or projections. Signs it's time
   to revisit, checked at each milestone's review from G4 on: the store's own code grows past what one person can
   hold in their head, or we find ourselves building something a maintained library already does well.
2. ~~How far back can the GM undo?~~ *Answered (Loren, 2026-12-10):* no undo; corrections only (section 8).
3. ~~Dice after an undo, and who sees struck events.~~ Withdrawn with undo.
4. **Walks decided at once** (EV39). *Proposed:* a walk is worked out completely when it's asked, against the state at
   that moment, and plays out on screens over its recorded duration. Something done to the walker while their walk is
   still playing (a door shut ahead of them) is decided against where the walk says they are at that time, and if it
   would have stopped them, the walk is cut short there with an event. The alternative is moving walkers a step at a
   time on the server as time passes, which is heavier and only matters when two people act on each other out of
   combat within seconds.
   *Answered (Loren, 2026-12-10):* approved.
5. **What admins can see** (EV55). *Proposed:* admins see each world's operational figures (sizes, queue metrics,
   OpenAI and storage costs) and manage users and roles, but not a world's content (maps, discoveries, journals, play),
   unless they're also a GM or player there. Support for a GM's problem happens with the GM sharing their screen or
   exporting the campaign, not by an admin reading their world.
   *Answered (Loren, 2026-12-10):* approved.
6. **Per-GM limits** (EV52). *Proposed:* the model records usage per world and GM from the start (OpenAI calls, media
   bytes, runs in session), and limits are settings with no cap by default, so the first release just measures, and
   a cap can be set later without a change to the model.
   *Answered (Loren, 2026-12-10):* approved.
