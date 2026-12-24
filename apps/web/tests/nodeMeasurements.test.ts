import assert from "node:assert/strict";
import { test } from "node:test";
import { updateMeasurements } from "../lib/node-measurements.ts";

const initial = updateMeasurements(new Map(), [
  { type: "dimensions", id: "character", dimensions: { width: 290, height: 1085 } },
  { type: "dimensions", id: "party", dimensions: { width: 290, height: 505 } },
]);

test("drag and selection keep both endpoints measured without changing state", () => {
  const next = updateMeasurements(initial, [
    { type: "select", id: "character", selected: true },
    { type: "position", id: "character", position: { x: 74, y: 28 }, dragging: true },
    { type: "dimensions", id: "party", dimensions: { width: 290, height: 505 } },
  ]);
  assert.equal(next, initial);
  assert.equal(next.get("character")?.height, 1085);
  assert.equal(next.get("party")?.height, 505);
});

test("a fold during position updates replaces only the resized card's measurement", () => {
  const next = updateMeasurements(initial, [
    { type: "dimensions", id: "character", dimensions: { width: 290, height: 665 } },
    { type: "position", id: "character", position: { x: 108, y: 58 }, dragging: false },
    { type: "dimensions", id: "party", resizing: false },
  ]);
  assert.equal(initial.get("character")?.height, 1085);
  assert.equal(next.get("character")?.height, 665);
  assert.equal(next.get("party"), initial.get("party"));
});
