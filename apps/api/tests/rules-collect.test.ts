/** Collecting, run by the engine: a drawn rule goes through a map, skips its empty places, and joins what each thing holds into one list. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Drawn, type Row, diagram, entity, event, field, handler, handles, inp, n, out, plain, publish, read, start, step, wired } from "./drawing.ts";

const values = (id: string, name: string, ...of: string[]): Drawn => ({ id, name, kind: "enum", position: { x: 0, y: 0 }, rows: of.map((v) => ({ id: id + v, group: "Values", name: v, type: "" })) });
const mapOf = (id: string, name: string, key: [string, string], value: [string, string], more: object = {}): Row => field(id, name, `Map of ${key[1]} to ${value[1]}`, { kind: "map", key: key[0], value: { kind: "entity", id: value[0] }, ...more });
const listOf = (id: string, name: string, of: string, words: string): Row => field(id, name, "List of " + words, { kind: "list", of: { kind: "entity", id: of } });
const each = (id: string, of: string) => step(id, "For each", [inp(id + ".collection", "collection", "Any[]"), out(id + ".current", "current", of), out(id + ".done", "done", "Signal")], { each: true });
const collect = (id: string, of: string) => step(id, "Collect", [inp(id + ".each", "each", of), out(id + ".all", "all", of.replace(/(\[\])?$/, "[]"))]);

test("Available actions: what a creature has equipped gives it one list of actions", async () => {
  const s = await start();
  try {
    await s.draw(diagram([values("slot", "Slot", "hand", "belt", "head"),
      entity("action", "Action", [plain("a1", "label", "Text")]),
      entity("item", "Item", [field("i1", "slot", "Slot", { kind: "enum", id: "slot" }), listOf("i2", "actions", "action", "Action")]), entity("weapon", "Weapon", [plain("w1", "weight")], { kindOf: "item" }),
      entity("creature", "Creature", [mapOf("c1", "equipment", ["slot", "Slot"], ["item", "Item"], { match: "i1" }), event("ask", "actions asked for", "who:Creature"), event("have", "actions available", "who:Creature, actions:Action[]"), handles("r", "Available actions", "creature", "ask")]),
      handler("on", "r", [["who", "Creature"]]), read("worn", "Creature", ["equipment", "Map of Slot to Item", { root: "creature", owner: "creature", field: "c1" }]), each("each", "Item"),
      read("own", "Item", ["actions", "Action[]", { root: "item", owner: "item", field: "i2" }]), collect("all", "Action[]"), publish("tell", "creature", "have", [["who", "Creature"], ["actions", "Action[]"]]),
    ], wired("on.who > worn.source", "worn.equipment > each.collection", "each.current > own.source", "own.actions > all.each", "on.triggered > tell.when", "on.who > tell.who", "all.all > tell.actions")));
    assert.deepEqual(s.problems(), [null]);
    const slash = { label: "Slash" }, stab = { label: "Stab" }, drink = { label: "Drink" };
    const sword = { $is: "weapon", slot: "hand", weight: 3, actions: [slash, stab] }, flask = { slot: "belt", actions: [drink] }, hat = { slot: "head" };
    const available = async (equipment?: object) => { const r = await s.send({ type: "ask", who: { equipment } }); assert.deepEqual(r.types, ["actions asked for", "actions available"]); return r.events[1].actions.map((a: any) => a.label); };
    assert.deepEqual(await available({ hand: sword }), ["Slash", "Stab"]);
    assert.deepEqual([await available({}), await available(), await available({ hand: null })], [[], [], []], "nothing equipped");
    assert.deepEqual(await available({ hand: sword, head: null, belt: flask }), ["Slash", "Stab", "Drink"]);
    assert.deepEqual(await available({ head: hat, belt: flask }), ["Drink"], "one with no actions of its own");
  } finally { await s.t.app.close(); }
});

test("the same blocks on another map: a gate, one thing from each, steps for each, and what can't be collected", async () => {
  const s = await start();
  try {
    const base = [values("wing", "Wing", "north", "south", "east"), entity("room", "Room", [plain("m1", "beds"), plain("m2", "locked", "Boolean")]),
      entity("inn", "Inn", [mapOf("n1", "rooms", ["wing", "Wing"], ["room", "Room"]), event("dusk", "dusk fell", "inn:Inn"), event("free", "rooms counted", "rooms:Room[], beds:Integer[]"), event("lit", "lamp lit", "room:Room"), handles("r", "At dusk", "inn", "dusk")])];
    await s.draw(diagram(base));
    const locked = await s.make("condition", "Is locked", [{ id: "room", name: "room", type: "room" }], [n("l", "read", [{ from: "inputs", port: "room" }], { path: ["locked"] }), n("result", "result", [{ from: "l" }])]);
    const open = await s.make("filter", "Locked rooms", [{ id: "inn", name: "inn", type: "inn" }], [n("m", "read", [{ from: "inputs", port: "inn" }], { path: ["rooms"] }), n("e", "each", [{ from: "m" }]), n("l", "read", [{ from: "e" }], { path: ["locked"] }), n("f", "filter", [{ from: "e" }, { from: "l" }]), n("result", "result", [{ from: "f" }])]);
    assert.deepEqual([open.output, open.graph.nodes.map((x: any) => x.kind).sort()], [{ name: "matches", type: "Room[]" }, ["each", "filter", "inputs", "read", "read", "result"]], "a filter goes through a map too, and opens as it was drawn");
    const some = await s.make("condition", "Has a locked room", [{ id: "inn", name: "inn", type: "inn" }], [n("m", "read", [{ from: "inputs", port: "inn" }], { path: ["rooms"] }), n("e", "each", [{ from: "m" }]), n("l", "read", [{ from: "e" }], { path: ["locked"] }), n("f", "some", [{ from: "e" }, { from: "l" }]), n("result", "result", [{ from: "f" }])]);
    assert.equal(some.rows[0].text.includes("filled"), false, some.rows[0].text);

    const rooms = read("rooms", "Inn", ["rooms", "Map of Wing to Room", { root: "inn", owner: "inn", field: "n1" }]), beds = read("beds", "Room", ["beds", "Integer", { root: "room", owner: "room", field: "m1" }]);
    const test_ = step("test", "Condition", [inp("test.room", "room", "Room"), out("test.result", "result", "Boolean")], { condition: locked.id });
    const gate = step("gate", "Filter", [inp("gate.item", "item", "Room"), inp("gate.condition", "condition", "Boolean"), out("gate.passed", "passed", "Room")], { filterBy: "item" });
    const tell = publish("tell", "inn", "free", [["rooms", "Room[]"], ["beds", "Integer[]"]]), lamp = publish("lamp", "inn", "lit", [["room", "Room"]]);
    const on = handler("on", "r", [["inn", "Inn"]]);
    const wires = ["on.inn > rooms.source", "rooms.rooms > each.collection", "each.current > test.room", "each.current > gate.item", "test.result > gate.condition", "gate.passed > beds.source"];
    await s.draw(diagram([...base, on, rooms, each("each", "Room"), test_, gate, beds, collect("those", "Room"), collect("many", "Integer"), tell, lamp],
      wired(...wires, "gate.passed > those.each", "beds.beds > many.each", "on.triggered > tell.when", "those.all > tell.rooms", "many.all > tell.beds", "on.triggered > lamp.when", "each.current > lamp.room")));
    assert.deepEqual(s.problems(), [null]);
    const inn = { rooms: { north: { beds: 2, locked: true }, south: null, east: { beds: 5, locked: false } } };
    const r = await s.send({ type: "dusk", inn });
    assert.deepEqual(r.types, ["dusk fell", "rooms counted", "lamp lit", "lamp lit"]);
    assert.deepEqual([r.events[1].rooms, r.events[1].beds], [[inn.rooms.north], [2]]);

    // The filter's own matches, and the condition, in a rule.
    const found = step("found", "Filter list", [inp("found.inn", "inn", "Inn"), out("found.out", "matches", "Room[]")], { filter: open.id }), ask = step("ask", "Condition", [inp("ask.inn", "inn", "Inn"), out("ask.result", "result", "Boolean")], { condition: some.id });
    await s.draw(diagram([...base, on, found, ask, each("each", "Room"), lamp], wired("on.inn > found.inn", "on.inn > ask.inn", "found.out > each.collection", "each.current > lamp.room", "on.triggered > lamp.when", "ask.result > lamp.if")));
    assert.deepEqual((await s.send({ type: "dusk", inn })).events.slice(1).map((e) => e.room.beds), [2]);
    assert.deepEqual((await s.send({ type: "dusk", inn: {} })).types, ["dusk fell"]);

    // An example answers for what's in the map, by how many there are.
    const tried = async (facts: object) => { const x = await s.t.call(`/systems/${s.sys.id}/conditions/try`, s.gm, { method: "POST", json: { condition: { name: "Tried", inputs: some.inputs.map(({ canvas: _, ...i }: any) => i), examples: [], graph: some.graph }, facts, expect: true } }); assert.ok(x.status < 300, JSON.stringify(x.body)); return x.body; };
    const first = await tried({}); assert.equal(first.need.answer, "count");
    const then = await tried({ [first.need.key]: 1 }); assert.equal((await tried({ [first.need.key]: 1, [then.need.key]: true })).got, true);

    await s.draw(diagram([...base, on, rooms, collect("those", "Map of Wing to Room"), lamp], wired("on.triggered > lamp.when", "on.inn > rooms.source", "rooms.rooms > those.each", "those.all > lamp.room")));
    assert.ok(s.problems()[0], "what isn't from a For each keeps it a draft");
  } finally { await s.t.app.close(); }
});
