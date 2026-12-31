import { test } from "node:test";
import assert from "node:assert/strict";
import { falloffWords } from "../lib/lighting.ts";

test("a light's falloff is said in words", () => {
  assert.deepEqual([0, 8, 24].map(falloffWords), ["soft, like a lantern", "a lamp", "sharp, like a candle"]);
});
