import { test } from "node:test";
import assert from "node:assert/strict";
import { copyBundle, measurementOf, scratchBundle, withMeasurement, withTokenSpace, worldListsOf } from "../src/system/designer.ts";
import { turnOfTheCentury as tew } from "../src/system/bundles.ts";

test("V4a: Turn of the Century is imperial, a token takes up 5 ft, and a copy carries it", () => {
  const m = measurementOf(copyBundle(tew as never, "s1", "Mine"));
  assert.equal(m.measures, "imperial"); assert.equal(m.tokenSpace, 5); assert.equal(m.unit, "ft");
  assert.deepEqual(m.distances.map((d) => d.name), ["inches", "feet", "yards", "miles"]);
  assert.deepEqual(m.weights.map((w) => w.name), ["ounces", "pounds", "tons"]);
  assert.deepEqual(worldListsOf(tew as never).measurement, { measures: "imperial", unit: "ft", weightUnit: "lb", tokenSpace: 5 });
});

test("V4a: a system from nothing measures as chosen, with no token's space until its designer sets one", () => {
  const b = scratchBundle("s2", "Saltwater", {}, "metric");
  const m = measurementOf(b);
  assert.equal(m.measures, "metric"); assert.equal(m.tokenSpace, null);
  assert.deepEqual(m.distances.map((d) => d.name), ["decimeters", "meters", "kilometers"]);
  assert.deepEqual(m.weights.map((w) => w.name), ["grams", "kilograms", "metric tons"]);
  const set = withTokenSpace(b, 1.5); assert.ok(set.ok);
  assert.equal(measurementOf(set.bundle).tokenSpace, 1.5);
});

test("V4a: the token's space is refused in words; switching keeps its size", () => {
  const b = copyBundle(tew as never, "s3", "Mine");
  assert.deepEqual(withTokenSpace(b, 0), { ok: false, problems: ["A character token's space is a number more than 0."] });
  assert.deepEqual(withTokenSpace(b, 120), { ok: false, problems: ["A character token's space is at most 100 ft."] });
  assert.deepEqual(withMeasurement(b, "furlongs"), { ok: false, problems: ["A system measures in imperial or metric."] });
  const metric = withMeasurement(b, "metric"); assert.ok(metric.ok);
  assert.equal(Math.round(measurementOf(metric.bundle).tokenSpace! * 10) / 10, 1.5);
  const back = withMeasurement(metric.bundle, "imperial"); assert.ok(back.ok);
  assert.equal(measurementOf(back.bundle).tokenSpace, 5);
});
