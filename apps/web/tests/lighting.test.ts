import { test } from "node:test";
import assert from "node:assert/strict";
import { EDITOR_LAYERS, LIGHT_KINDS, conePath, illuminationWords, lightWords } from "../lib/lighting.ts";

test("W3: the layers are the old editor's, top first, Lighting drawn here", () => {
  assert.equal(EDITOR_LAYERS.length, 14);
  assert.deepEqual([EDITOR_LAYERS[0]!.name, EDITOR_LAYERS.at(-1)!.name], ["Notes", "Background"]);
  assert.deepEqual(EDITOR_LAYERS.filter((l) => l.here).map((l) => l.name), ["Lighting", "Map", "Background"]);
});

test("W3: the old app's names for lights, in a few words", () => {
  assert.deepEqual(LIGHT_KINDS.map((k) => k.label), ["Point", "Directional"]);
  assert.equal(lightWords({ kind: "point", radius: 20, spread: 60 }), "Point, 20 ft");
  assert.equal(lightWords({ kind: "cone", radius: 30, spread: 60 }), "Directional, 30 ft, 60°");
  assert.deepEqual([illuminationWords(0), illuminationWords(0.4), illuminationWords(1)], ["dark (0%)", "40%", "bright (100%)"]);
});

test("W3: a cone's outline starts at its light and closes", () => {
  const d = conePath({ x: 0, y: 0 }, 10, 0, 90);
  assert.ok(d.startsWith("M 0 0 L ") && d.endsWith(" Z"));
});
