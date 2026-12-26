/** A dice formula put together by a drawn rule when it's needed, thrown once by the engine, and published with what went into it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDice, isDice, takeDice, throwDice, usingDice } from "@wanderlust/engine/dice";
import { type Drawn, change, collect, diagram, each, entity, event, field, handler, handles, inp, isa, join, link, listOf, mapOf, n, number, out, plain, publish, read, start, step, sum, throwing, total, values, wired } from "./drawing.ts";

const dice = (id: string, name: string) => plain(id, name, "Dice formula");
const DICE = "Dice formula";

/** One system only ever throws d6s; the other mixes sizes, a d7 among them. No size is special. */
const THROWN = { armor: ["1d6 + 1", "1d6", "1d6"], weapon: ["1d7 + 1", "1d12", "1d3"] };

test("formulas add up, keep every term its own, and come to whatever they come to", () => {
  assert.equal(addDice(["2d6+1", "1d4", "1d6", 2, -3]), "2d6 + 1 + 1d4 + 1d6 + 2 - 3");
  assert.deepEqual([addDice([]), addDice([null, 4]), takeDice("2d6 + 1", 3), takeDice("2d6", "1d6")], ["0", "4", "2d6 + 1 - 3", "2d6 - 1d6"]);
  assert.deepEqual(["2d6 + 1d4 + 2", "1d7 + 3d1 + 1d1000003", "d8", "-2", "", "1d0", "2d", "d6 fire", 3].map(isDice), [true, true, true, true, false, false, false, false, false]);
  assert.deepEqual(usingDice([4, 3, 1], () => throwDice("2d6 - 1d4 + 1 + 2 - 15")), { formula: "2d6 - 1d4 + 1 + 2 - 15", total: -6,
    terms: [{ term: "2d6", faces: [4, 3], value: 7 }, { term: "-1d4", faces: [1], value: -1 }, { term: "1", value: 1 }, { term: "2", value: 2 }, { term: "-15", value: -15 }] });
});

type Side = { what: string; kind: string; ask: string; done: string };
/** Gathers one kind of item's own formula, and every modifier's that affects this, into one throw. */
const resolving = ({ what, kind, ask, done }: Side, condition: string) => [handler("on", "r", [["who", "Creature"]]),
  read("has", "Creature", ["equipment", "Map of Slot to Item", { root: "creature", owner: "creature", field: "c1" }], ["modifiers", "Modifier[]", { root: "creature", owner: "creature", field: "c2" }]),
  each("items", "Item"), isa("isa", kind, what), read("own", what, ["formula", DICE, { root: kind, owner: kind, field: kind + "1" }]), collect("worn", DICE),
  each("mods", "Modifier"), step("test", "Condition", [inp("test.mod", "mod", "Modifier"), out("test.result", "result", "Boolean")], { condition }),
  step("gate", "Filter", [inp("gate.item", "item", "Modifier"), inp("gate.condition", "condition", "Boolean"), out("gate.passed", "passed", "Modifier")], { filterBy: "item" }), read("amount", "Modifier", ["amount", DICE, { root: "mod", owner: "mod", field: "m2" }]), collect("more", DICE),
  join("parts", DICE), total("all", DICE), throwing("roll"), publish("tell", "creature", done, [["who", "Creature"], ["formula", DICE], ["parts", DICE + "[]"], ["total", "Integer"]])];
const resolvingWires = ["on.who > has.source", "has.equipment > items.collection", "items.current > isa.thing", "isa.as > own.source", "own.formula > worn.each", "has.modifiers > mods.collection", "mods.current > test.mod", "mods.current > gate.item", "test.result > gate.condition", "gate.passed > amount.source", "amount.amount > more.each",
  "worn.all > parts.first", "more.all > parts.second", "parts.all > all.list", "all.total > roll.formula", "on.triggered > tell.when", "on.who > tell.who", "all.total > tell.formula", "parts.all > tell.parts", "roll.total > tell.total"];

for (const side of [{ what: "Armor", kind: "armor", ask: "a1", done: "a2" }, { what: "Weapon", kind: "weapon", ask: "d1", done: "d2" }] as Side[]) test(`${side.what}: what's equipped and what modifies it are added up when it's asked for, and thrown once`, async () => {
  const s = await start();
  try {
    const affects = side.kind === "armor" ? "defense" : "damage", carries = `who:Creature, formula:${DICE}, parts:${DICE}[], total:Integer`;
    const model = [values("slot", "Slot", "chest", "hand", "arm"), values("affects", "Affects", "defense", "damage"), entity("item", "Item", [plain("i1", "weight")]), entity("armor", "Armor", [dice("armor1", "formula")], { kindOf: "item" }), entity("weapon", "Weapon", [dice("weapon1", "formula")], { kindOf: "item" }),
      entity("mod", "Modifier", [field("m1", "affects", "Affects", { kind: "enum", id: "affects" }), dice("m2", "amount")]),
      entity("creature", "Creature", [mapOf("c1", "equipment", ["slot", "Slot"], ["item", "Item"]), listOf("c2", "modifiers", "mod", "Modifier"), event("a1", "defense asked for", "who:Creature"), event("a2", "defense resolved", carries), event("d1", "damage asked for", "who:Creature"), event("d2", "damage resolved", carries), handles("r", "Resolve", "creature", side.ask)])];
    await s.draw(diagram(model));
    const enumId = s.sys.enums.find((e: any) => e.name === "Affects").id;
    const test_ = await s.make("condition", "Affects this", [{ id: "mod", name: "mod", type: "mod" }], [n("a", "read", [{ from: "inputs", port: "mod" }], { path: ["affects"] }), n("l", "enum", [], { list: enumId }), n("p", "select", [{ from: "l" }], { pick: affects }), n("q", "equals", [{ from: "a" }, { from: "p" }]), n("result", "result", [{ from: "q" }])]);
    const rule = resolving(side, test_.id);
    await s.draw(diagram([...model, ...rule], wired(...resolvingWires)));
    assert.deepEqual([s.problems(), rule.length], [[null], 15]);

    const [one, two, more] = THROWN[side.kind as "armor"], plate = { $is: "armor", weight: 9, formula: THROWN.armor[0] }, shield = { $is: "armor", weight: 4, formula: THROWN.armor[1] }, sword = { $is: "weapon", weight: 3, formula: THROWN.weapon[0] }, bow = { $is: "weapon", weight: 1, formula: THROWN.weapon[1] }, rope = { weight: 1 };
    const [first, second] = side.kind === "armor" ? [plate, shield] : [sword, bow], other = side.kind === "armor" ? sword : plate;
    const resolve = async (equipment: object, modifiers: object[] | undefined, thrown: number[]) => {
      const r = await s.send({ type: side.ask, who: { equipment, modifiers } }, thrown), last = r.events.at(-1);
      assert.deepEqual(r.types, [`${affects} asked for`, "DiceRolled", `${affects} resolved`], "one throw");
      return [last.formula, last.parts, last.total, r.events[1].terms.flatMap((t: any) => t.faces ?? []), r.words[1]];
    };
    const has = { chest: first, hand: other, arm: rope };
    assert.deepEqual(await resolve(has, [], [4]), [one, [one], 5, [4], `Rolled ${one}: 4 + 1 = 5.`]);
    assert.deepEqual(await resolve(has, [{ affects, amount: more }, { affects: affects === "defense" ? "damage" : "defense", amount: "9" }], [4, 3]), [`${one} + ${more}`, [one, more], 8, [4, 3], `Rolled ${one} + ${more}: 4 + 1 + 3 = 8.`]);
    assert.deepEqual((await resolve(has, [{ affects, amount: "-2" }], [4])).slice(0, 3), [one + " - 2", [one, "-2"], 3]);
    assert.deepEqual((await resolve({ chest: first, hand: second }, undefined, [2, 6])).slice(0, 3), [`${one} + ${two}`, [one, two], 9]);
    assert.deepEqual(await resolve({}, [], []), ["0", [], 0, [], "Rolled 0: 0."]);
    const bad = await s.send({ type: side.ask, who: { equipment: {}, modifiers: [{ affects, amount: "two" }] } }).catch((e) => String(e));
    assert.match(String(bad), /isn't one Modifier|dice formula/i);
  } finally { await s.t.app.close(); }
});

test("an unrelated model: numbers total, a formula is made, added to and taken from, and one comes from a map and a constant", async () => {
  const s = await start();
  try {
    const cards = (...more: Drawn[]) => [values("soil", "Soil", "clay", "sand"), entity("row", "Row", [plain("w1", "vines"), plain("w2", "sides")]), entity("farm", "Farm", [listOf("f1", "rows", "row", "Row"), field("f2", "luck", "Map of Soil to Dice formula", { kind: "map", key: "soil", value: { kind: "primitive", name: DICE } }), plain("f3", "grapes"),
      event("day", "harvest day", "farm:Farm, bonus:Integer"), event("got", "harvest in", `farm:Farm, formula:${DICE}, vines:Integer, total:Integer`), handles("r", "Harvest", "farm", "day")]), ...more];
    await s.draw(diagram(cards()));
    const constant = step("base", "Constant", [out("base.value", "value", DICE)], { dice: "1d4 + 2" });
    const make = step("make", "Make dice", [inp("make.count", "count", "Integer"), inp("make.sides", "sides", "Integer"), out("make.formula", "formula", DICE)]);
    const calc = (id: string, math: string, second: string) => { const c = sum(id, math); c.rows[0]!.type = c.rows[2]!.type = DICE; c.rows[1]!.type = second; return c; };
    const rule = [handler("on", "r", [["farm", "Farm"], ["bonus", "Integer"]]), read("farm_", "Farm", ["rows", "Row[]", { root: "farm", owner: "farm", field: "f1" }], ["luck", "Map of Soil to Dice formula", { root: "farm", owner: "farm", field: "f2" }]),
      each("rows", "Row"), read("one", "Row", ["vines", "Integer", { root: "row", owner: "row", field: "w1" }], ["sides", "Integer", { root: "row", owner: "row", field: "w2" }]), make, collect("dice", DICE), collect("vines", "Integer"), total("made", DICE), total("many", "Integer"), total("luck", DICE), constant,
      calc("a", "+", DICE), calc("b", "+", DICE), calc("c", "-", "Integer"), throwing("roll"), change("add", { owner: "farm", field: "f3", type: "Integer", way: "gain", value: 0 }), publish("tell", "farm", "got", [["farm", "Farm"], ["formula", DICE], ["vines", "Integer"], ["total", "Integer"]])];
    const wires = ["on.farm > farm_.source", "farm_.rows > rows.collection", "rows.current > one.source", "one.vines > make.count", "one.sides > make.sides", "make.formula > dice.each", "one.vines > vines.each", "dice.all > made.list", "vines.all > many.list", "farm_.luck > luck.list",
      "made.total > a.first", "base.value > a.second", "a.value > b.first", "luck.total > b.second", "b.value > c.first", "on.bonus > c.second", "c.value > roll.formula", "on.triggered > add.when", "on.farm > add.target", "roll.total > add.value", "add.changed > tell.when", "on.farm > tell.farm", "c.value > tell.formula", "many.total > tell.vines", "roll.total > tell.total"];
    await s.draw(diagram(cards(...rule), wired(...wires)));
    assert.deepEqual(s.problems(), [null]);
    const farm = { grapes: 1, rows: [{ vines: 2, sides: 6 }, { vines: 1, sides: 8 }], luck: { clay: "1d4", sand: null } };
    const r = await s.send({ type: "day", farm, bonus: 1 }, [3, 4, 8, 1, 2]), last = r.events.at(-1);
    assert.deepEqual([last.formula, last.vines, last.total, farm.grapes], ["2d6 + 1d8 + 1d4 + 2 + 1d4 - 1", 3, 19, 20]);
    assert.deepEqual(r.events[1].terms.map((t: any) => t.value), [7, 8, 1, 2, 2, -1]);
    const bare = await s.send({ type: "day", farm: { grapes: 0 }, bonus: 0 }, [1]);
    assert.deepEqual([bare.events.at(-1).formula, bare.events.at(-1).vines], ["1d4 + 2", 0], "empty lists add up to nothing");

    const held = await s.send({ type: "day", farm: { ...farm, luck: { clay: "lots" } }, bonus: 0 }).catch((e) => String(e));
    assert.match(String(held), /luck: what's under clay isn't a dice formula/);
    const times = rule.map((c) => (c.id === "c" ? { ...c, math: "*" } : c));
    await s.draw(diagram(cards(...times), wired(...wires)));
    assert.match(s.problems()[0], /not multiplied or divided/);
  } finally { await s.t.app.close(); }
});
