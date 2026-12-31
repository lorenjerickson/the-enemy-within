import assert from "node:assert/strict";
import { test } from "node:test";
import { acrossAt, broughtAlong, picturesIn, slideOf, slidTo } from "../lib/level-token.ts";

test("how far across a picture is follows from how much of it a token is, and the slider says the same", () => {
  assert.equal(acrossAt(1 / 24, 5), 120);
  assert.equal(acrossAt(1 / 24, 1.5), 36);
  // A token is never nothing, nor more than half the picture.
  assert.deepEqual([acrossAt(0, 5), acrossAt(3, 5)], [2000, 10]);
  assert.deepEqual([slidTo(0, 5), slidTo(100, 5)], [2000, 10]);
  for (const across of [12, 44, 120, 700]) assert.ok(Math.abs(slidTo(slideOf(across, 5), 5) - across) / across < 0.01, String(across));
});
test("what's on the picture is where it was when that's measured anew: an area is as big on it, but a light reaches as far as it did", () => {
  const area = { shape: "circle" as const, radius: 10, x: 20, y: 30, facing: 0 }, m = { id: "a", name: "A", at: { x: 20, y: 30 }, area };
  assert.deepEqual(broughtAlong(m, 2), { ...m, at: { x: 40, y: 60 }, area: { ...area, radius: 20, x: 40, y: 60 } });
  assert.deepEqual(broughtAlong({ ...m, light: {} }, 2).area, { ...area, x: 40, y: 60 });
  assert.equal(broughtAlong(m, 1), m);
});
test("the world's pictures are by name, and only pictures", () => {
  assert.deepEqual(picturesIn([{ kind: "image", name: "Mill" }, { kind: "audio", name: "Crypt hum" }, { kind: "image", name: "Crypt" }], "").map((a) => a.name), ["Crypt", "Mill"]);
  assert.deepEqual(picturesIn([{ kind: "image", name: "Mill" }, { kind: "image", name: "Crypt" }], " cry").map((a) => a.name), ["Crypt"]);
});
