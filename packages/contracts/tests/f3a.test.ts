import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeCharacter, CreateCharacter, Kind } from "../src/index.ts";

const rat = "01938a4e-7c1f-7a3b-9d2e-000000000001";

test("a character names its creature and maybe a rank; its own values are optional; character is a kind", () => {
  assert.ok(CreateCharacter.safeParse({ fields: { name: "Old Whiskers", creature: rat, rank: null } }).success);
  assert.ok(CreateCharacter.safeParse({ fields: { name: "Old Whiskers", creature: rat, rank: null, own: { health: "2d4" } } }).success);
  assert.ok(Kind.options.includes("character"));
});

test("a change can give a field back to the creature with null, but not set a bad value or its name in `own`", () => {
  assert.ok(ChangeCharacter.safeParse({ fields: { own: { health: null, height: 0.5 } } }).success);
  assert.ok(!ChangeCharacter.safeParse({ fields: { own: { height: 0 } } }).success);
  assert.equal((ChangeCharacter.parse({ fields: { own: { name: "x" } } }).fields.own as Record<string, unknown>).name, undefined);
});
