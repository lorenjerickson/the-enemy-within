import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeCharacter, Gear } from "../src/index.ts";

const pack = "01938a4e-7c1f-7a3b-9d2e-000000000001", rope = "01938a4e-7c1f-7a3b-9d2e-000000000002";

test("gear: a slot holds a stack, a container's contents are stacks again; a count is at least one", () => {
  const g = { back: { item: pack, count: 1, contents: [{ item: rope, count: 3, contents: [] }] }, "main hand": null };
  assert.deepEqual(Gear.parse(g), g);
  assert.ok(!Gear.safeParse({ back: { item: pack, count: 0, contents: [] } }).success);
  assert.ok(!Gear.safeParse({ tail: null }).success);
});

test("a character's own gear is saved, or given back to the creature with null", () => {
  assert.ok(ChangeCharacter.safeParse({ fields: { own: { gear: { back: null } } } }).success);
  assert.deepEqual(ChangeCharacter.parse({ fields: { own: { gear: null } } }).fields.own, { gear: null });
});
