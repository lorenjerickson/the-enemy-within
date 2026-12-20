import { test } from "node:test";
import assert from "node:assert/strict";
import { pressTile, tileLabel, tileNote, tileTitle } from "../lib/actionWords.ts";

test("F6P5: the old Move and Run tiles", () => {
  assert.deepEqual([tileLabel("move"), tileLabel("run")], ["Move", "Run"]);
  assert.equal(tileTitle("move", 10), "Move: click anywhere you've seen to walk there");
  assert.equal(tileTitle("run", 10), "Run: while it's on, clicking where to go runs there (your running speed) instead of walking");
  assert.deepEqual([tileTitle("run", 0), tileNote("run", 0), tileNote("move", 0)], ["No running speed", "No running speed", "free"]);
  // Move and Run are one switch: each turns on (the other off), and off again when pressed while on.
  assert.deepEqual([pressTile(null, "move", 10), pressTile("move", "move", 10), pressTile("move", "run", 10), pressTile("run", "move", 10)], ["move", null, "run", "move"]);
  assert.equal(pressTile(null, "run", 0), null, "no running speed: Run stays off");
});
