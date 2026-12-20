import { test } from "node:test";
import assert from "node:assert/strict";
import { Presence, PRESENCE_MS } from "../src/presence.ts";

test("F6P1: a player is present from their page's check-in until 15 seconds after the last (as the old app)", () => {
  let now = 1_000_000;
  const p = new Presence(() => now);
  assert.deepEqual(p.present("r1"), []);
  p.mark("r1", "ada");
  assert.deepEqual([p.present("r1"), p.present("r2")], [["ada"], []], "one run's, not another's");
  now += PRESENCE_MS - 1;
  assert.deepEqual(p.present("r1"), ["ada"], "still there just before 15 s");
  now += 1;
  assert.deepEqual(p.present("r1"), [], "gone at 15 s");
  p.mark("r1", "ada");
  assert.deepEqual(p.present("r1"), ["ada"], "back when the page checks in again");
});
