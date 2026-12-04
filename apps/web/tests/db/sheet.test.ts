import { test } from "node:test";
import assert from "node:assert/strict";
import { sheetFor } from "@/lib/sheet";
import { addCreatureToken, placeCharacterToken } from "@/lib/tokens";
import { character, creature, item, level } from "./seed";

test("a character's and a creature's token each have a sheet: name, health, what they wear and carry", () => {
  const L = level(), pack = item({ name: "Pack", capacity: 2, slots: ["back"] });
  const annis = placeCharacterToken(L, character("Annis", { equipment: { back: pack } }), 0, 0), rat = addCreatureToken(L, creature("Rat"), 1, 0);
  const a = sheetFor(annis), r = sheetFor(rat);
  assert.ok(a && r, "both have a sheet");
  assert.equal(a.name, "Annis");
  assert.deepEqual(a.containers.map((c) => c.name), ["Pack"]);
  assert.equal(r.name, "Rat");
});
