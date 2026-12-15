import assert from "node:assert/strict";
import { test } from "node:test";
import { feetBetween, feetLabel, mapFeet, markerDiameter, scaleFromMarker } from "../src/mapScale.ts";

test("a 5 ft marker 70 px across sets 14 px per foot; that scale shows the marker at 70 px again", () => {
  assert.equal(scaleFromMarker(70, 5), 14);
  assert.equal(markerDiameter(14, 5), 70);
  assert.equal(scaleFromMarker(0, 5), null);
  assert.equal(scaleFromMarker(70, 0), null);
});

test("distances are in feet at the map's scale, shown to a tenth under 10 ft and whole above", () => {
  assert.equal(feetBetween({ x: 0, y: 0 }, { x: 42, y: 56 }, 14), 5);
  assert.equal(feetLabel(7.46), "7.5 ft");
  assert.equal(feetLabel(42.4), "42 ft");
});

test("a map's size in feet follows its image and scale; no image is 100 ft square; no scale, no size", () => {
  assert.deepEqual(mapFeet({ width: 1400, height: 700 }, 14), { width: 100, height: 50 });
  assert.deepEqual(mapFeet(null, null), { width: 100, height: 100 });
  assert.equal(mapFeet({ width: 1400, height: 700 }, null), null);
});
