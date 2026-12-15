import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeLevel, CreateLevel, CreateLocation, Kind, LEVEL_DEFAULTS, LevelFields } from "../src/index.ts";

const inn = "01a26ca5-98fb-7780-89d5-034cea989890";
const ground = "01a26ca5-98fb-7780-89d5-034cea989891";
const image = "01a26ca5-98fb-7780-89d5-034cea989892";

test("a location inside another, and a level above another with only a name, read; both are kinds", () => {
  assert.ok(CreateLocation.safeParse({ fields: { name: "The Sleeping Dog", description: "", parent: inn } }).success);
  assert.ok(CreateLocation.safeParse({ fields: { name: "Altdorf", description: "", parent: null } }).success);
  const l = CreateLevel.safeParse({ fields: { name: "Cellar", location: inn }, place: { next: ground, side: "below" } });
  assert.ok(l.success, l.success ? "" : l.error.message);
  assert.ok(LevelFields.safeParse({ ...LEVEL_DEFAULTS, name: "Ground floor", location: inn, position: 0, map: image, pixelsPerFoot: 12.5 }).success);
  assert.ok(Kind.options.includes("location") && Kind.options.includes("level"));
  assert.ok(ChangeLevel.safeParse({ fields: { pixelsPerFoot: null, perspective: "portrait", figureHeight: 6 } }).success);
});

test("a nameless location, an unknown perspective, a bad colour, light over 1 or a level moved by a change is refused", () => {
  assert.ok(!CreateLocation.safeParse({ fields: { name: " ", description: "", parent: null } }).success);
  assert.ok(!CreateLevel.safeParse({ fields: { name: "Roof", location: inn, perspective: "isometric" }, place: null }).success);
  assert.ok(!CreateLevel.safeParse({ fields: { name: "Roof", location: inn, background: "navy" }, place: null }).success);
  assert.ok(!CreateLevel.safeParse({ fields: { name: "Roof", location: inn, illumination: 2 }, place: null }).success);
  assert.ok(!CreateLevel.safeParse({ fields: { name: "Roof", location: inn, pixelsPerFoot: 0 }, place: null }).success);
  const moved = ChangeLevel.safeParse({ fields: { location: ground } });
  assert.ok(moved.success && !("location" in moved.data.fields), "a level's location isn't changed by a change");
});
