import { test } from "node:test";
import assert from "node:assert/strict";
import { diceRange } from "../src/dice.ts";
import { relation } from "../src/sides.ts";
import { feetPerSecond } from "../src/speed.ts";

test("the engine's rules run on their own (no app, no database)", () => {
  assert.deepEqual(diceRange("2d6+1"), { min: 3, max: 13 });
  assert.equal(relation("party", "hostile"), "enemy");
  assert.equal(feetPerSecond({ value: 30, dist: "ft", per: "round" }), 5);
});
