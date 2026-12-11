# G4 task list: an event-sourced run

The green-field plan's G4 ([greenfield-plan.md](../greenfield-plan.md)): command handlers and an event store that is
a run's only record; everything that happens in it an event; its state a projection, rebuilt by replaying the store;
playback of a whole run, like a film; changes pushed over the gateway as they're recorded, so nothing polls. Built
on NestJS's CQRS module with our own store in PostgreSQL, behind its own interface (G0c question 1, Loren
2026-12-10). The signed-off spec: G0c (EV1–EV36), G0d D19–D22, G0e API-12, API-15 to API-19. **This list is G4's
scope: anything not on it goes to BACKLOG.md.** Drafted 2026-12-11, approved by Loren 2026-12-11 (with his run-card image rule).

G4 proves the run's machinery end to end on a thin slice of play that needs nothing from Tier 2: a run, its
sessions, its clock, the GM's dice rolls and corrections. Every Tier 2 slice after it (characters, maps, encounters,
rolls for characters, discoveries) adds its events, projections and screens to the same machinery.

## What Loren can try at the end

In the new app (`pnpm dev`, signed in):

1. **A run.** In a campaign, **New run** makes one (its stream starts with "Run created"). The run page shows its
   state: the session (none, in progress, ended), the game clock, and the GM's log.
2. **Play that's recorded.** **Begin session**, **Advance the clock** (minutes or hours), **Roll** dice (an
   expression like `2d6+1`, seen by everyone or by the GM only), a **Correction** (a note the GM adds to the record,
   since there's no undo), **End session** with a summary. Each appears at once in the log, and in a second tab
   with no refresh.
3. **Nothing lost, nothing doubled.** A double click on Roll rolls once. With two tabs sending at once, both commands
   are recorded, one after the other, never mixed.
4. **The state is the events.** A **Rebuild** check (in `pnpm api:demo` and the tests) throws the run's state away,
   replays its events, and compares: the same, every time. Ending a session writes a snapshot; rebuilding from it
   gives the same state.
5. **Playback, like a film.** **Play back** a session or the whole run: its events replay on screen in order at the
   pace chosen (as it happened, 4×, 16×, or a step at a time), with the clock and log moving as they did. It never
   changes the run.
6. **Each viewer's film.** A spectator admitted to the run (G2) sees it live and in playback, but never a roll the
   GM made hidden. Another GM's run is not found, over HTTP and on the socket.
7. `pnpm check` passes; `pnpm api:demo` gains the run story (commands, a refused one, a retried one, rebuild,
   snapshot, playback for the GM and for a spectator).

Not deployed (G7). Production keeps running the frozen app.

## Decisions I've taken (say if you want any changed)

1. **A thin slice of play.** Run lifecycle (created, ended), sessions (begun, ended with a summary), the clock
   (advanced), the GM's rolls (made, open or GM-only) and corrections. Characters, tokens, maps, encounters, roll
   requests to players and everything else in G0c section 13 arrive with their Tier 2 slices, each adding events to
   this machinery. The lobby (players checking in) comes with characters (F3/F6), so G4's session starts at
   "Begin session".
2. **Our own store, behind an interface** (append at an expected position, read from a position, snapshots), as
   approved in G0c. Tables per G0d D19–D21 (stream, event, event_touch, event_witness, snapshot), append-only for the
   application's role and scoped by world in the database (RLS), like the rest. An in-memory twin runs the same
   contract tests. Checked against the "time to revisit" signs at G4's review.
3. **The rules are pure and in the engine's style:** for each command, a function that decides the events from the
   current state, and one that folds an event into the state. The same fold builds the projections, rebuilds them,
   and drives playback, so all three agree by construction.
4. **One writer per run:** a database lock on the run's stream for the command's transaction, plus the expected
   position; commands for one run queue in order, other runs in parallel. Each command's wait and handling time is
   measured and logged; past a queue cap or a per-person rate, a command is refused at once as "busy, try again"
   (EV8a). The GM's queue indicator and the admins' dashboard come with monitoring (G7).
5. **Who sees what, before characters:** an event is either **open** (everyone in the run) or **GM-only** (the GM's
   hidden roll, a correction's GM note). Witnesses per character (EV13) need characters and sight, so the
   `event_witness` table is made now and filled from F3/F6. A spectator sees what's open.
6. **Updates, not events, reach screens** (EV23): after each commit, a run room gets the changed state in the UI's
   terms with the position it brings the screen to; a screen joining with `since` gets what it missed, or a fresh
   view if `since` is older than the latest snapshot. Run rooms are for the run's GM and its admitted spectators.
7. **Playback on the server** (EV33): the server reads the events, folds them, filters for the viewer and sends the
   same updates at the chosen pace over the socket. Paces: as it happened (quiet gaps over ten seconds shortened to
   two), 4×, 16×, step. The recap pace ("Previously on…", EV34a) comes with sessions for players (F6).
8. **Snapshots at each session's end** (EV24), and a rebuild check that compares replayed state with the stored
   projections; the admin tools to run it on demand come with G7's operations.
9. **The character stream** (EV2: joined and left markers, the Tavern) comes with characters (F3, F7).

## Screen wording (for your review with the list)

- Campaign page: tabs **Items** · **Runs**. Runs: a list of cards (name, status "Not started", "Session in
  progress", "Between sessions", "Ended", and the game time), **New run** (name). Each card's image (Loren,
  2026-12-11), in order of preference: a screen capture of the map at the end of the last session; else the level
  the characters were on when the last session ended; else the location's starting level (where characters first
  arrive); else a solid background. Maps and tokens arrive with F4 and F6, so in G4 every card shows the solid
  background, and those slices fill in the rest (the capture taken when a session ends, kept with its snapshot).
- Run page: the run's name; a status line ("Session 2 in progress · Day 1, 14:30"); for the GM, buttons **Begin
  session**, **Advance the clock** (a number and minutes or hours), **Roll** (an expression, and "Only I see this"),
  **Add a correction** (a note, optionally GM-only), **End session** (asks for a summary in the app's dialog),
  **End run** (asks to confirm: "End {run}? No more play can be recorded in it.").
- The log, newest first, one line each: "Session 2 began", "The clock advanced 30 minutes to Day 1, 14:30",
  "Loren rolled 2d6+1: 4 + 2 + 1 = 7" (with "(only you)" on a GM-only roll), "Correction: …", "Session 2 ended: …".
- Refusals in the page's words: "That's not a dice expression (try 2d6+1).", "A session is already in progress.",
  "There's no session in progress.", "This run has ended.", "Busy, try again in a moment."
- Live: new log lines appear at the top; if the connection drops, "Reconnecting…" until it's back, then the lines
  it missed.
- Playback: **Play back** on the run page, then a choice of **This session**, **Last session** or **The whole run**,
  and pace buttons **As it happened** · **4×** · **16×** · **Step**, with **Pause** and **Stop**. A bar under the log
  says "Playing back session 2: 12 of 40".
- A spectator's run page: the same status, log and playback, with no buttons for play and no GM-only lines.

## Tasks

1. **Contracts** (`@wanderlust/contracts`): the commands (with their idempotency key), the run view, log entries,
   the update message, the run room's join, playback's start, pause, step and stop. **Review point:** these come to
   you before tasks 3–8 are written.
2. **The event store** (`packages/db`, `packages/services`): the migration (stream, event, event_touch, event_witness,
   snapshot; append-only grants; RLS by world), the interface, PostgreSQL and in-memory implementations, contract
   tests on both (positions with no gaps, the expected position, idempotency, the per-run lock under two writers,
   append-only, two worlds side by side).
3. **The run's rules and projections:** the slice's events and their pure decide and fold; projection tables (the
   run's state and its sessions), updated in the append's transaction; snapshots at session end; rebuild from
   nothing and from a snapshot, compared with the stored state.
4. **Commands in the API** (`@nestjs/cqrs`): `POST …/runs` (makes the run and its stream), `POST …/runs/:r/commands`,
   the per-run queue with its cap, rate, timings and busy refusal, idempotent retries; refusals in the page's words.
5. **Views and the run room:** `GET …/runs/:r` (the run view for the viewer, with its position) and the runs list;
   the socket's run room with `since`, updates after commit, filtered per viewer, a fresh view when `since` is too old.
6. **Playback:** the socket's playback session (start with a span and pace, pause, step, stop), per viewer.
7. **The typed client in the screens' terms:** `run.view()`, `run.do(command)` (pending until accepted, the same
   key on a retry, busy retried with back-off), `run.watch(onUpdate)` with rejoin from its last position,
   `run.playBack(span, pace)`.
8. **Screens:** the campaign's Runs tab, the run page (GM's controls, the log, live), playback controls, the
   spectator's view, all confirmations in the app's dialog.
9. **Access end to end** on PostgreSQL: another GM's run (HTTP and socket), a spectator's commands refused and hidden
   rolls never sent (live or in playback), commands while acting as a character, a closed run.
10. **`pnpm api:demo`** extended with the run story.
11. **Each screen's journey checked in a browser** (two tabs; a spectator needs a second signed-in account, so that
    journey is checked by the tests and the demo unless you have one to sign in with).
12. **Close-out:** full checks, the backlog and a report, the store's "time to revisit" signs checked, then the merge
    once you've seen it.

## Not in G4 (where it goes)

- Every other event of G0c section 13 (characters, the roster, tokens, moving and seeing, the map's run values, roll
  requests to players, encounters and rounds, discoveries and knowledge, scripts, improvisations): their Tier 2
  slices (F3 to F7).
- The character stream and its run markers (EV2): F3 and F7. Witnesses per character (EV13): F3 and F6.
- The lobby and players' presence: F6. "Previously on…" and the recap pace: F6.
- Rebases of a run (EV37): F1. Upcasters (EV43): when an event's shape first changes.
- The GM's queue indicator, admins' metrics and on-demand rebuilds: G7 (monitoring and operations).
- Importing today's runs (RunImported): F8.
