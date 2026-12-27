/** What a value is worked out with on a rule, the same blocks a condition, a filter and a formula have: run by the engine. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { askMove, type Drawn, diagram, entity, event, field, handler, handles, inp, out, picked, plain, publish, read, start, step, values, wired } from "./drawing.ts";

const enumOf = (id: string, name: string, of: string, words: string) => field(id, name, words, { kind: "enum", id: of });
const numbers = (id: string, name: string, key: string, words: string) => field(id, name, `Map of ${words} to Integer`, { kind: "map", key, value: { kind: "primitive", name: "Integer" } });
const lookUp = (id: string, map: string, key: string, value: string): Drawn => step(id, "Look up", [inp(id + ".in", "in", map), inp(id + ".for", "for", key), out(id + ".value", "value", value)]);
const spot = { x: 40, y: 0 };

test("Look up on a rule: a declared movement goes as far as the creature's speed by the move's method, and nowhere without one", async () => {
  const s = await start();
  try {
    const model = [values("how", "Method", "walk", "fly"), entity("move", "Move", [enumOf("m1", "method", "how", "Method")]), entity("movement", "Movement", [numbers("v1", "speeds", "how", "Method")]),
      entity("creature", "Creature", [plain("c1", "name", "Text"), field("c2", "movement", "Movement", { kind: "entity", id: "movement" }), event("dec", "movement declared", "mover:Creature, move:Move, to:Position"), handles("h", "Move", "creature", "dec")], { stands: "creatures" })];
    const steps = [handler("on", "h", [["mover", "Creature"], ["move", "Move"], ["to", "Position"]]), read("its", "Creature", ["movement", "Movement", { root: "creature", owner: "creature", field: "c2" }]), read("all", "Movement", ["speeds", "Map of Method to Integer", { root: "movement", owner: "movement", field: "v1" }]),
      read("by", "Move", ["method", "Method", { root: "move", owner: "move", field: "m1" }]), lookUp("speed", "Map of Method to Integer", "Method", "Integer"), askMove("go")];
    const wires = ["on.mover > its.source", "its.movement > all.source", "all.speeds > speed.in", "on.move > by.source", "by.method > speed.for", "speed.value > go.most", "on.triggered > go.when", "on.mover > go.thing", "on.to > go.to"];
    await s.draw(diagram([...model, ...steps], wired(...wires)));
    assert.deepEqual(s.problems(), [null]);
    const go = async (speeds?: object, method?: string) => (await s.send({ type: "dec", mover: { $is: "creature", id: "ada", name: "Ada", $at: { x: 0, y: 0 }, movement: { $is: "movement", ...(speeds ? { speeds } : {}) } }, move: { $is: "move", ...(method ? { method } : {}) }, to: spot })).events.slice(1).map((e) => [e.type, e.atMost]);
    assert.deepEqual([await go({ walk: 30, fly: 60 }, "walk"), await go({ walk: 30, fly: 60 }, "fly"), await go({ walk: 0 }, "walk")], [[["MoveAsked", 30]], [["MoveAsked", 60]], [["MoveAsked", 0]]]);
    assert.deepEqual([await go({ walk: 30 }, "fly"), await go(undefined, "walk"), await go({ walk: 30 })], [[], [], []], "no entry, no map, no key");

    // What it can't take keeps the rule a draft, and says so.
    await s.draw(diagram([...model, ...steps], wired(...wires.filter((w) => !w.endsWith("speed.for")))));
    assert.deepEqual(s.problems(), ["Look up needs for."]);
    await s.draw(diagram([...model, ...steps], wired(...wires.map((w) => (w === "all.speeds > speed.in" ? "its.movement > speed.in" : w)))));
    assert.match(s.problems()[0], /takes a map, not Movement|takes Map of/);
  } finally { await s.t.app.close(); }
});

test("Look up on a rule in another model: by a chosen value of an enum, for an entity whose own values are read", async () => {
  const s = await start();
  try {
    const model = [values("sh", "Shelf", "top", "bottom"), entity("pot", "Pot", [plain("p1", "glazes")]), entity("kiln", "Kiln", [field("k1", "pots", "Map of Shelf to Pot", { kind: "map", key: "sh", value: { kind: "entity", id: "pot" } }), event("lit", "lit", "kiln:Kiln"), event("fired", "pot fired", "pot:Pot, glazes:Integer"), event("over", "firing over", "kiln:Kiln"), handles("h", "Fire", "kiln", "lit")])];
    await s.draw(diagram([...model, handler("on", "h", [["kiln", "Kiln"]]), read("its", "Kiln", ["pots", "Map of Shelf to Pot", { root: "kiln", owner: "kiln", field: "k1" }]), ...picked("top", "sh", "Shelf", "top"), lookUp("pot1", "Map of Shelf to Pot", "Shelf", "Pot"), read("n", "Pot", ["glazes", "Integer", { root: "pot", owner: "pot", field: "p1" }]),
      publish("p", "kiln", "fired", [["pot", "Pot"], ["glazes", "Integer"]]), publish("o", "kiln", "over", [["kiln", "Kiln"]])], wired("on.kiln > its.source", "topAll.values > top.enum", "its.pots > pot1.in", "top.value > pot1.for", "pot1.value > n.source", "on.triggered > p.when", "pot1.value > p.pot", "n.glazes > p.glazes", "on.triggered > o.when", "on.kiln > o.kiln")));
    assert.deepEqual(s.problems(), [null]);
    const fire = async (pots?: object) => { const r = await s.send({ type: "lit", kiln: { $is: "kiln", ...(pots ? { pots } : {}) } }); return [r.types.slice(1).join(), r.events.find((e) => e.type === "fired")?.glazes]; };
    assert.deepEqual([await fire({ top: { $is: "pot", glazes: 2 }, bottom: { $is: "pot", glazes: 9 } }), await fire({ bottom: { $is: "pot", glazes: 9 } }), await fire()], [["pot fired,firing over", 2], ["firing over", undefined], ["firing over", undefined]]);
  } finally { await s.t.app.close(); }
});
