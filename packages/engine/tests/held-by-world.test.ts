import assert from "node:assert/strict";
import test from "node:test";
import { blanksOf, cantFill, filledIn, heldThing, inLists, worldLists } from "../src/system/held-by-world.ts";

const kinds = {
  world: { name: "World", drawn: true, fields: { system: { type: "sys", name: "system" }, characters: { type: "pc[]", name: "characters" }, foes: { type: "oneOf<pc,beast>[]", name: "foes" }, users: { type: "user[]", name: "users" }, days: { type: "int[]", name: "days" }, chief: { type: "pc", name: "chief" } } },
  sys: { name: "System", drawn: true, fields: {} }, user: { name: "User", drawn: true, fields: {} },
  pc: { name: "Character", drawn: true, fields: { name: { type: "text", name: "name" }, strength: { type: "int", name: "Strength" }, inspired: { type: "bool", name: "inspired" }, hitDice: { type: "diceFormula", name: "hit dice" }, size: { type: "sizes", name: "size" },
    scores: { type: "map<abilities,int>", name: "scores" }, tongues: { type: "text[]", name: "tongues" }, skills: { type: "skill[]", name: "skills" } }, values: { strength: 10, scores: { STR: 10 }, tongues: { 0: "Common" } } },
  rogue: { name: "Rogue", kindOf: "pc", drawn: true, fields: { sneak: { type: "diceFormula", name: "sneak" } }, values: { sneak: "1d6" } },
  beast: { name: "Beast", drawn: true, fields: { kind: { type: "text", name: "kind" } } }, skill: { name: "Skill", drawn: true, fields: {} },
};
const cards = [["world", "world"], ["sys", "system"], ["user", "user"], ["pc"], ["beast"]].map(([id, app]) => ({ id: id!, app, name: id, kind: "entity", rows: [] }));
const b = { kinds, lists: { abilities: { name: "Ability", values: ["STR", "DEX"] }, sizes: { name: "Size", values: ["small", "medium"] } }, diagram: { cards } };

test("World's lists of the designer's own entities are what a world holds, with whatever is a kind of one", () => {
  assert.deepEqual(worldLists(b).map((l) => [l.key, l.label, l.can.map((c) => c.name)]), [["characters", "Characters", ["Character", "Rogue"]], ["foes", "Foes", ["Character", "Beast", "Rogue"]]]);
  assert.deepEqual(worldLists({ kinds }), [], "a system with no World of its own has none");
});

test("each field is filled in by its type, from what its entity starts as; one that holds an entity isn't yet", () => {
  assert.deepEqual(blanksOf(b, "rogue").map((x) => [x.key, x.type, x.many, x.keys, x.starts]), [
    ["name", "text", false, null, null], ["strength", "number", false, null, 10], ["inspired", "yes-no", false, null, null], ["hitDice", "dice", false, null, null], ["size", "choice", false, null, null],
    ["scores", "number", false, ["STR", "DEX"], { STR: 10 }], ["tongues", "text", true, null, ["Common"]], ["skills", null, true, null, null], ["sneak", "dice", false, null, "1d6"]]);
  assert.equal(blanksOf(b, "pc").find((x) => x.key === "skills")!.holds, "Skill");
});

test("what doesn't fit a field is refused, saying what does", () => {
  const no = (v: Record<string, unknown>) => cantFill(b, "pc", v);
  assert.equal(no({ name: "Annika", strength: 14, inspired: false, hitDice: "1d8 + 2", size: "small", scores: { STR: 15, DEX: null }, tongues: ["Elvish"] }), undefined);
  assert.equal(no({ strength: "strong" }), "Strength has to be a number.");
  assert.equal(no({ hitDice: "lots" }), "Hit dice has to be a dice formula, like 2d6 + 1.");
  assert.equal(no({ size: "huge" }), "Size has to be one of its choices.");
  assert.equal(no({ scores: { STR: "x" } }), "Scores, Str, has to be a number.");
  assert.equal(no({ scores: { LUCK: 3 } }), "Scores has nothing called LUCK.");
  assert.equal(no({ skills: [] }), "Skills can't be filled in here yet.");
  assert.equal(no({ might: 3 }), "There's no field called might to fill in.");
});

test("the rules get one as its entity starts, with what was filled in; what no longer fits is as it starts", () => {
  const h = { id: "1", in: "characters", is: "pc", values: { name: "Annika", strength: null, scores: { STR: 15, DEX: null }, size: "huge", might: 3 } };
  assert.deepEqual(heldThing(b, h), { $is: "pc", name: "Annika", scores: { STR: 15 }, tongues: ["Common"] });
  assert.deepEqual(filledIn(b, "pc", h.values), { name: "Annika", strength: null, inspired: null, hitDice: null, size: null, scores: { STR: 15, DEX: null }, tongues: ["Common"] });
  const wolf = { id: "2", in: "foes", is: "beast", values: { kind: "Wolf" } }, plain = { id: "3", in: "foes", is: "beast", values: {} };
  assert.deepEqual(inLists(b, [h, wolf, plain, { ...h, id: "4", in: "gone" }]).map((l) => [l.list.key, l.things.map((t) => t.name)]), [["characters", ["Annika"]], ["foes", ["Wolf", "Beast"]]]);
});
