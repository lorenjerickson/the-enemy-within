import { test } from "node:test";
import assert from "node:assert/strict";
import { Command, CommandRequest, gameClock, LogEntry, RunUpdate } from "../src/index.ts";

test("commands parse by type and refuse what isn't theirs", () => {
  assert.equal(Command.parse({ type: "roll", expression: "2d6+1", visibility: "gm" }).type, "roll");
  assert.equal(Command.safeParse({ type: "advance-clock", minutes: 0 }).success, false);
  assert.equal(Command.safeParse({ type: "move", to: 1 }).success, false);
  assert.equal(CommandRequest.safeParse({ idempotencyKey: "k", command: { type: "end-run" } }).success, false);
});

test("a roll's log line and an update carry the model's terms", () => {
  const entry = LogEntry.parse({
    position: 4, at: "2026-12-11T20:00:00.000Z", gameTime: 52200, by: "Loren", visibility: "open",
    what: { type: "rolled", expression: "2d6+1", dice: [{ sides: 6, rolled: 4, sign: 1 }, { sides: 6, rolled: 2, sign: 1 }], modifier: 1, total: 7 },
  });
  const u = RunUpdate.parse({ kind: "changes", runId: "01a2668b-d712-7033-beb2-ebc0b3bde4cc", position: 4,
    state: { status: "in-session", session: 2, gameTime: 52200 }, added: [entry] });
  assert.equal(u.kind, "changes");
});

test("game time reads as the screens say it", () => {
  assert.equal(gameClock(52200), "Day 1, 14:30");
  assert.equal(gameClock(86400 + 300), "Day 2, 00:05");
});
