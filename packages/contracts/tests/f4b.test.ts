import { test } from "node:test";
import assert from "node:assert/strict";
import { BreakStructure, ChangeStructure, CreateStructure, Kind, STRUCTURE_DEFAULTS, StructureFields } from "../src/index.ts";

const ground = "01a26ca5-98fb-7780-89d5-034cea989891";
const cellar = "01a26ca5-98fb-7780-89d5-034cea989893";

test("a wall with only its ends, a locked door and a link to another level read; structure is a kind", () => {
  assert.ok(CreateStructure.safeParse({ fields: { kind: "wall", level: ground, a: { x: 0, y: 0 }, b: { x: 20, y: 0 } } }).success);
  const door = { ...STRUCTURE_DEFAULTS, kind: "door", level: ground, a: { x: 20, y: 0 }, b: { x: 25, y: 0 }, name: "Cellar door", locked: true, lockDc: 18 };
  assert.ok(StructureFields.safeParse(door).success);
  assert.ok(CreateStructure.safeParse({ fields: { kind: "link", level: ground, a: { x: 5, y: 5 }, b: { x: 10, y: 15 }, leadsTo: cellar } }).success);
  assert.ok(Kind.options.includes("structure"));
  assert.ok(BreakStructure.safeParse({ at: { x: 10, y: 0 } }).success);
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
  assert.ok(CreateMapEffect.safeParse({ fields: { level: ground, look: "fog" } }).success);
  assert.ok(Kind.options.includes("tile") && Kind.options.includes("light") && Kind.options.includes("map_effect"));
  assert.ok(!CreateLight.safeParse({ fields: { level: ground, at: { x: 0, y: 0 }, colour: "yellow" } }).success);
  assert.ok(!CreateMapEffect.safeParse({ fields: { level: ground, look: "fog", intensity: 2 } }).success);
  assert.ok(!CreateMapEffect.safeParse({ fields: { level: ground, look: "glitter" } }).success);
  assert.ok(!CreateTile.safeParse({ fields: { level: ground, image, x: 0, y: 0, width: 0, height: 5 } }).success);
});
