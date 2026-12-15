import assert from "node:assert/strict";
import { test } from "node:test";
import { changeHealth, healthIn, isDown } from "../src/health.ts";
import type { RunEvent } from "../src/run.ts";

const rolled: RunEvent = { type: "CharacterHealthRolled", id: "m", name: "Mags", dice: "2d6", rolls: [4, 3], plus: 0, max: 7 };

test("F3d2: health folds from the run's events: rolled starts full, each change sets current and temporary", () => {
  assert.equal(healthIn([]).size, 0);
  const h = healthIn([rolled, { type: "CharacterHealthSet", id: "m", name: "Mags", how: "damage", amount: 3, current: 4, temporary: 0 }]).get("m")!;
  assert.deepEqual([h.max, h.current, h.temporary, h.rolls], [7, 4, 0, [4, 3]]);
});

test("F3d2: damage takes temporary first, never below 0; heal up to the maximum; temporary is set; restore fills", () => {
  const h = { dice: "2d6", rolls: [4, 3], plus: 0, max: 7, current: 5, temporary: 3 };
  assert.deepEqual(changeHealth(h, "damage", 2), { current: 5, temporary: 1 });
  assert.deepEqual(changeHealth(h, "damage", 5), { current: 3, temporary: 0 });
  assert.deepEqual(changeHealth(h, "damage", 20), { current: 0, temporary: 0 });
  assert.deepEqual(changeHealth(h, "heal", 10), { current: 7, temporary: 3 });
  assert.deepEqual(changeHealth(h, "temporary", 2), { current: 5, temporary: 2 });
  assert.deepEqual(changeHealth({ ...h, current: 0 }, "restore", 0), { current: 7, temporary: 3 });
  assert.equal(typeof changeHealth(h, "damage", -1), "string");
  assert.equal(typeof changeHealth(h, "heal", 1.5), "string");
  assert.ok(isDown({ ...h, current: 0 }));
});
