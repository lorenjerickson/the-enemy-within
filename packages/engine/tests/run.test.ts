import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, EMPTY, fold, foldAll, gmOnly, parseDice, type RunEvent, type RunState } from "../src/run.ts";

const created: RunEvent = { type: "RunCreated", name: "Night at the inn", startsAt: 28800 };
const at = (s: RunState, ...events: RunEvent[]) => foldAll(events, s);
const dice = (...faces: number[]) => () => faces.shift() ?? 1;

test("dice expressions parse, and what isn't one doesn't", () => {
  assert.deepEqual(parseDice("2d6+1"), [{ count: 2, sides: 6, sign: 1 }, { flat: 1 }]);
  assert.deepEqual(parseDice(" d20 - 1 + 1d4 "), [{ count: 1, sides: 20, sign: 1 }, { flat: -1 }, { count: 1, sides: 4, sign: 1 }]);
  for (const bad of ["", "7", "2d", "d1", "2x6", "2d6++1", "101d6"]) assert.equal(parseDice(bad), null, bad);
});

test("a roll records every face and its total; the state doesn't change", () => {
  const s = at(EMPTY, created);
  const d = decide(s, { type: "roll", expression: "2d6+1", visibility: "gm" }, dice(4, 2));
  assert.ok(d.ok);
  const e = d.events[0]!;
  assert.deepEqual(e, { type: "RollMade", expression: "2d6+1", dice: [{ sides: 6, rolled: 4, sign: 1 }, { sides: 6, rolled: 2, sign: 1 }], modifier: 1, total: 7, visibility: "gm" });
  assert.ok(gmOnly(e));
  assert.equal(fold(s, e), s);
  const no = decide(s, { type: "roll", expression: "lots", visibility: "open" }, dice());
  assert.deepEqual(no.ok ? null : no.reason, "not-dice");
});

test("sessions, the clock and the run's end, in order", () => {
  let s = at(EMPTY, created);
  assert.deepEqual(s, { name: "Night at the inn", status: "not-started", session: 0, gameTime: 28800 });
  const step = (c: Parameters<typeof decide>[1]) => {
    const d = decide(s, c, dice());
    assert.ok(d.ok, JSON.stringify(d));
    s = foldAll(d.events, s);
    return d.events;
  };
  assert.equal((decide(s, { type: "end-session", summary: "" }, dice()) as { reason: string }).reason, "no-session");
  assert.equal((decide(s, { type: "begin-session" }, dice()) as { reason: string }).reason, "no-lobby", "F6P2: play begins from a lobby");
  step({ type: "open-session" });
  step({ type: "begin-session" });
  assert.equal((decide(s, { type: "begin-session" }, dice()) as { reason: string }).reason, "session-in-progress");
  step({ type: "advance-clock", minutes: 390 });
  assert.deepEqual(s, { name: "Night at the inn", status: "in-session", session: 1, gameTime: 52200, lobby: { session: 1, open: false, who: {} } });
  step({ type: "end-session", summary: "They met the innkeeper." });
  step({ type: "open-session" });
  step({ type: "begin-session" });
  assert.equal(s.session, 2);
  assert.deepEqual(step({ type: "end-run" }).map((e) => e.type), ["SessionEnded", "RunEnded"]);
  assert.equal(s.status, "ended");
  assert.equal((decide(s, { type: "advance-clock", minutes: 5 }, dice()) as { reason: string }).reason, "run-ended");
});
