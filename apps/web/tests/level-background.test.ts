import assert from "node:assert/strict";
import { test } from "node:test";
import { colorOfPixels, colorTyped, inTheDark } from "../lib/level-background.ts";

test("a color is typed with or without its #, and isn't one until it's all there", () => {
  assert.deepEqual(["#34422F", " 34422f ", "#34422", "green", ""].map(colorTyped), ["#34422f", "#34422f", null, null, null]);
});
test("a color picked from the picture is that of the few pixels there, and none where it's see-through", () => {
  assert.equal(colorOfPixels([52, 66, 47, 255, 54, 68, 49, 255]), "#354330");
  assert.equal(colorOfPixels([52, 66, 47, 255, 0, 0, 0, 0]), "#34422f");
  assert.equal(colorOfPixels([52, 66, 47, 20, 0, 0, 0, 0]), null);
});
test("what's around the picture is as dark as the level is with no lights on", () => {
  assert.deepEqual([1, 0.5, 0].map((n) => inTheDark("#806040", n)), ["#806040", "#503c28", "#201810"]);
});
