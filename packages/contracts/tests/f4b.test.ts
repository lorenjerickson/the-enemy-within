import { test } from "node:test";
import assert from "node:assert/strict";
import { BreakStructure, ChangeStructure, CreateStructure, Kind, STRUCTURE_DEFAULTS, STRUCTURE_PRESETS, StructureFields, kindFlags, presetOf } from "../src/index.ts";

const ground = "01a26ca5-98fb-7780-89d5-034cea989891";
const cellar = "01a26ca5-98fb-7780-89d5-034cea989893";

test("a wall with only its ends, a locked door and a link to another level read; structure is a kind", () => {
  assert.ok(CreateStructure.safeParse({ fields: { kind: "wall", level: ground, a: { x: 0, y: 0 }, b: { x: 20, y: 0 } } }).success);
  const door = { ...STRUCTURE_DEFAULTS, ...kindFlags("door"), kind: "door", level: ground, a: { x: 20, y: 0 }, b: { x: 25, y: 0 }, name: "Cellar door", locked: true, lockDc: 18 };
  assert.ok(StructureFields.safeParse(door).success);
  assert.ok(CreateStructure.safeParse({ fields: { kind: "link", level: ground, a: { x: 5, y: 5 }, b: { x: 10, y: 15 }, leadsTo: cellar } }).success);
  assert.ok(Kind.options.includes("structure"));
  assert.ok(BreakStructure.safeParse({ at: { x: 10, y: 0 } }).success);
});

test("F4b2: each kind starts as it always behaved; the presets, and Custom when a flag changes", () => {
  assert.deepEqual(kindFlags("wall"), { blocksMovement: true, blocksSight: true, blocksLight: true, opens: false });
  assert.deepEqual(kindFlags("window"), { blocksMovement: true, blocksSight: false, blocksLight: false, opens: false });
  assert.deepEqual(kindFlags("door"), { blocksMovement: true, blocksSight: true, blocksLight: true, opens: true });
  assert.deepEqual(kindFlags("link"), { blocksMovement: false, blocksSight: false, blocksLight: false, opens: false });
  assert.deepEqual(Object.values(STRUCTURE_PRESETS).map((p) => p.label), ["Wall", "Door", "Window", "Cell door", "Curtain"]);
  assert.equal(presetOf({ kind: "door", ...kindFlags("door") }), "door");
  assert.equal(presetOf({ kind: "door", blocksMovement: true, blocksSight: false, blocksLight: false, opens: true }), "cell-door");
  assert.equal(presetOf({ kind: "wall", blocksMovement: false, blocksSight: true, blocksLight: true, opens: false }), "curtain");
  assert.equal(presetOf({ kind: "wall", blocksMovement: true, blocksSight: false, blocksLight: true, opens: false }), null, "custom");
  const changed = ChangeStructure.safeParse({ fields: { blocksSight: false, opens: true } });
  assert.ok(changed.success && changed.data.fields.blocksSight === false && changed.data.fields.opens === true, "flags change like any field");
});

test("an unknown kind, a lock DC of 0 or a change of kind or level is refused or left out", () => {
  assert.ok(!CreateStructure.safeParse({ fields: { kind: "portcullis", level: ground, a: { x: 0, y: 0 }, b: { x: 1, y: 0 } } }).success);
  assert.ok(!CreateStructure.safeParse({ fields: { kind: "door", level: ground, a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, lockDc: 0 } }).success);
  const changed = ChangeStructure.safeParse({ fields: { kind: "window", level: cellar, open: true } });
  assert.ok(changed.success && !("kind" in changed.data.fields) && !("level" in changed.data.fields) && changed.data.fields.open === true);
});

test("F4c: a tile, a cone light and fog over the whole map read with their defaults; a bad colour, intensity or look is refused", async () => {
  const { CreateTile, CreateLight, CreateMapEffect, LightFields, LIGHT_DEFAULTS } = await import("../src/index.ts");
  const image = "01a26ca5-98fb-7780-89d5-034cea989894";
  assert.ok(CreateTile.safeParse({ fields: { level: ground, image, x: 5, y: 5, width: 10, height: 5 } }).success);
  assert.ok(CreateLight.safeParse({ fields: { level: ground, kind: "cone", at: { x: 10, y: 10 }, angle: 90, spread: 45 } }).success);
  assert.ok(LightFields.safeParse({ ...LIGHT_DEFAULTS, level: ground, at: { x: 0, y: 0 } }).success);
  // W3b: a light saved before effects, with the old flicker flag, reads as one brightness effect (and F8's importer).
  const { effectsFrom, OLD_FLICKER } = await import("../src/index.ts");
  assert.deepEqual([effectsFrom({ flicker: true }), effectsFrom({ flicker: false }), effectsFrom({}), effectsFrom({ effects: [], flicker: true })], [[OLD_FLICKER], [], [], []]);
  assert.ok(CreateMapEffect.safeParse({ fields: { level: ground, look: "fog" } }).success);
  assert.ok(Kind.options.includes("tile") && Kind.options.includes("light") && Kind.options.includes("map_effect"));
  assert.ok(!CreateLight.safeParse({ fields: { level: ground, at: { x: 0, y: 0 }, colour: "yellow" } }).success);
  assert.ok(!CreateMapEffect.safeParse({ fields: { level: ground, look: "fog", intensity: 2 } }).success);
  assert.ok(!CreateMapEffect.safeParse({ fields: { level: ground, look: "glitter" } }).success);
  assert.ok(!CreateTile.safeParse({ fields: { level: ground, image, x: 0, y: 0, width: 0, height: 5 } }).success);
});
