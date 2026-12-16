# F6. Live play on events: plan (for Loren's review)

The green-field plan's F6: sessions and the lobby, encounters, rounds, rolls (with roll visibility, Y), effects and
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
  play, and ends it with a summary of what changed (E1). The player's own blind Roll for a check, moved from F5e2,
  lands here, since players can now be asked.
- **F6b. The map in play.** The GM and each player see the level: tokens, fog of war per character, light, darkvision
  and blindness (E6). The GM acts as any token (E2). Free movement walks by the shortest route, cut short by hazards,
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
  visibility (Y) decides who sees what (E9).
- **F6d. Acting outside encounters.** Interact, Use, Assist and picking a lock (E8). Hide and Search (E7). Game time
  advanced by the GM and by rests, with timers, triggers, lingering harm and effects ticking (E10). The GM's tools in
  play: set health, add or remove an effect, set allegiance, hide or reveal a token, clear an area, run a console
  script (E13). Improvise: a player asks, and the GM settles how it plays out (E12).
- **F6e. Encounters and planning.** An encounter on a level, with initiative and a turn order for ties (F1).
  Simultaneous planning on a 6-second timeline per token (F2), all the step kinds (F3), plan dice and the 30-second
  countdown for the last planner (F4).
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
