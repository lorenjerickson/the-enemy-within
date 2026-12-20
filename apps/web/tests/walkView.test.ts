import { test } from "node:test";
import assert from "node:assert/strict";
import { along, lengthOf } from "../lib/walkView.ts";
import { logLine } from "../lib/runWords.ts";

test("F6P6: another token is drawn only along the stretches seen, at its pace", () => {
  // At 10 ft/s, out of sight for 40 ft, then seen 0-20 and 40-60 ft along the cut path (which starts at x 40).
  const path = [{ x: 40, y: 0 }, { x: 100, y: 0 }];
  const w = { path, feetPerSecond: 10, start: 0, length: lengthOf(path), skip: 40, seen: [[0, 20], [40, 60]] as [number, number][] };
  assert.equal(along(w, 2).shown, false, "20 ft in: still out of sight");
  assert.deepEqual([along(w, 5).shown, along(w, 5).at], [true, { x: 50, y: 0 }], "50 ft in: in view");
  assert.equal(along(w, 7).shown, false, "behind the pillar");
  assert.deepEqual([along(w, 10).shown, along(w, 10).at, along(w, 10).done], [true, { x: 100, y: 0 }, 1]);
  assert.equal(along({ path, feetPerSecond: 10, start: 0, length: 60 }, 3).shown, true, "a walk sent whole is always drawn");
});

test("F6P6: the old GM log lines for something going off", () => {
  assert.equal(logLine({ what: { type: "went-off", name: "Wren", kind: "trigger", what: "Creaky board" } } as never), "⚡ Creaky board (activated by Wren).");
  assert.equal(logLine({ what: { type: "went-off", name: "Wren", kind: "hazard", what: "Fire" } } as never), "Wren activates Fire.");
});
