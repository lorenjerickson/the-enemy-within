/** What a value is worked out with on a rule, the same blocks a condition, a filter and a formula have: run by the engine. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { askMove, type Drawn, diagram, entity, event, field, handler, handles, inp, out, picked, plain, publish, read, start, step, tile, n, values, wired } from "./drawing.ts";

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

const result = (id: string, op: string, ins: [string, string][], [name, type]: [string, string], more: object = {}): Drawn => step(id, op, [...ins.map(([n, t], i) => inp(`${id}.${i}`, n, t, op === "Pick by value" && /^when (?!case)/.test(n) ? { pick: n === "when yes" ? "yes" : "en" + n.slice(5) } : {})), out(id + ".out", name, type)], more);
const tests = (id: string, op: string, count: number) => result(id, op, Array.from({ length: count + 1 }, (_, i) => ["test " + (i + 1), "Boolean"]), ["result", "Boolean"]);
const ends = (id: string, op: string, of: string) => result(id, op, [["item", of], ["condition", "Boolean"]], op === "First match" ? ["match", of] : ["result", "Boolean"]);

/** One entity with a few values and a list of parts, in two models that share no words. */
const MODELS = [{ thing: "hall", part: "room", parts: "rooms", open: "open", lit: "lit", wide: "width", spare: "spare", kind: "mood", list: "Mood", of: ["calm", "tense", "wild"], size: "beds", ok: "locked" },
  { thing: "crate", part: "gear", parts: "gears", open: "sealed", lit: "wet", wide: "weight", spare: "limit", kind: "grade", list: "Grade", of: ["low", "mid", "high"], size: "teeth", ok: "worn" }];
const up = (w: string) => w[0]!.toUpperCase() + w.slice(1);

for (const m of MODELS) test(`each value block on a rule about a ${m.thing}: what it gives, and what happens when something is missing`, async () => {
  const s = await start(), Thing = up(m.thing), Part = up(m.part);
  try {
    const model = [values("en", m.list, ...m.of), entity("part", Part, [plain("p1", m.size), plain("p2", m.ok, "Boolean")]),
      entity("thing", Thing, [plain("t1", m.open, "Boolean"), plain("t2", m.lit, "Boolean"), plain("t3", m.wide), plain("t4", m.spare), enumOf("t5", m.kind, "en", m.list), field("t6", m.parts, "List of " + Part, { kind: "list", of: { kind: "entity", id: "part" } }),
        event("ev", "began", `it:${Thing}`), event("num", "a number", "n:Integer"), event("yes", "yes", `it:${Thing}`), event("one", "a part", `part:${Part}`), handles("h", "Begin", "thing", "ev")])];
    const its = (f: string, name: string, type: string) => [name, type, { root: "thing", owner: "thing", field: f }] as [string, string, object];
    const base = [handler("on", "h", [["it", Thing]]), read("r", Thing, its("t1", "open", "Boolean"), its("t2", "lit", "Boolean"), its("t3", "wide", "Integer"), its("t4", "spare", "Integer"), its("t5", "kind", m.list), its("t6", "parts", Part + "[]"))];
    const loop = [step("e", "For each", [inp("e.in", "collection", "Any[]"), out("e.current", "current", Part), out("e.done", "done", "Signal")], { each: true }), read("ok", Part, [m.ok, "Boolean", { root: "part", owner: "part", field: "p2" }])], looped = ["r.parts > e.in", "e.current > ok.source", "e.current > x.0", `ok.${m.ok} > x.1`];
    const say = { n: publish("say", "thing", "num", [["n", "Integer"]]), yes: publish("say", "thing", "yes", [["it", Thing]]), part: publish("say", "thing", "one", [["part", Part]]) };
    /** Draws a rule with one block, "x", and says what it published for each thing it's sent. */
    const rule = async (x: Drawn[], wires: string[], gives: keyof typeof say) => {
      await s.draw(diagram([...model, ...base, ...x, say[gives]], wired("on.it > r.source", ...wires, ...(gives === "yes" ? ["x.out > say.when", "on.it > say.it"] : ["on.triggered > say.when", `x.out > say.${gives}`]))));
      assert.deepEqual(s.problems(), [null]);
      return async (...its: object[]) => { const got: unknown[] = []; for (const it of its) { const e = (await s.send({ type: "ev", it: { $is: "thing", ...it } })).events[1]; got.push(gives === "yes" ? !!e : e ? (gives === "n" ? e.n : e.part[m.size]) : undefined); } return got; };
    };
    const both = ["r.open > x.0", "r.lit > x.1"], bits = [{ [m.open]: true, [m.lit]: true }, { [m.open]: true, [m.lit]: false }, { [m.open]: true }, { [m.open]: false, [m.lit]: false }, {}];
    assert.deepEqual(await (await rule([tests("x", "All of", 2)], both, "yes"))(...bits), [true, false, false, false, false]);
    assert.deepEqual(await (await rule([tests("x", "At least one of", 2)], both, "yes"))(...bits), [true, true, true, false, false]);
    assert.deepEqual(await (await rule([tests("x", "None of", 2)], both, "yes"))(...bits), [false, false, false, true, true]);
    const w = m.wide, sp = m.spare, k = m.kind, [a, b, c] = m.of as [string, string, string];
    assert.deepEqual(await (await rule([result("x", "Use a default", [["value", "Integer"], ["default", "Integer"]], ["value", "Integer"])], ["r.wide > x.0", "r.spare > x.1"], "n"))({ [w]: 4, [sp]: 9 }, { [w]: 0, [sp]: 9 }, { [sp]: 9 }), [4, 0, 9]);
    // An enum's values: one left empty, and nothing there, are both otherwise.
    const pick = (...cases: string[]) => result("x", "Pick by value", [["value", "Any"], ["otherwise", "Integer"], ...cases.map((n): [string, string] => [n, "Integer"])], ["value", "Integer"]), five = step("five", "Constant", [out("five.v", "value", "Integer")], { number: 5 });
    assert.deepEqual(await (await rule([pick("when " + a, "when " + b, "when " + c), five], ["r.kind > x.0", "r.spare > x.1", "r.wide > x.2", "five.v > x.3"], "n"))({ [k]: a, [w]: 1, [sp]: 2 }, { [k]: b, [w]: 1, [sp]: 2 }, { [k]: c, [w]: 1, [sp]: 2 }, { [w]: 1, [sp]: 2 }), [1, 5, 2, 2]);
    assert.deepEqual(await (await rule([pick("when yes")], ["r.open > x.0", "r.spare > x.1", "r.wide > x.2"], "n"))({ [m.open]: true, [w]: 1, [sp]: 2 }, { [m.open]: false, [w]: 1, [sp]: 2 }, { [w]: 1, [sp]: 2 }), [1, 2, 2]);
    assert.deepEqual(await (await rule([pick("case 1", "when case 1"), five], ["r.wide > x.0", "r.spare > x.1", "five.v > x.2", "five.v > x.3"], "n"))({ [w]: 5, [sp]: 2 }, { [w]: 6, [sp]: 2 }), [5, 2]);
    // What ends a For each: empty places are skipped, and no list is an empty one.
    const part = (n: number, ok?: boolean) => ({ $is: "part", [m.size]: n, ...(ok === undefined ? {} : { [m.ok]: ok }) }), lists = [[part(1, true), part(2, true)], [part(1, false), part(2, true)], [part(1), part(2, false)], [], undefined].map((l) => (l ? { [m.parts]: l } : {}));
    assert.deepEqual(await (await rule([...loop, ends("x", "At least one item", Part)], looped, "yes"))(...lists), [true, true, false, false, false]);
    assert.deepEqual(await (await rule([...loop, ends("x", "Every item", Part)], looped, "yes"))(...lists), [true, false, false, true, true]);
    assert.deepEqual(await (await rule([...loop, ends("x", "No item", Part)], looped, "yes"))(...lists), [false, false, true, true, true]);
    assert.deepEqual(await (await rule([...loop, ends("x", "First match", Part)], looped, "part"))(...lists), [1, 2, undefined, undefined, undefined]);
    assert.deepEqual(await (await rule([result("x", "How many", [["list", "Any[]"]], ["count", "Integer"])], ["r.parts > x.0"], "n"))(...lists), [2, 2, 2, 0, 0]);
    // Several together: a missing look for a part is what the default is for.
    const size = read("size", Part, [m.size, "Integer", { root: "part", owner: "part", field: "p1" }]);
    assert.deepEqual(await (await rule([...loop, ends("f", "First match", Part), size, result("x", "Use a default", [["value", "Integer"], ["default", "Integer"]], ["value", "Integer"])], ["r.parts > e.in", "e.current > ok.source", "e.current > f.0", `ok.${m.ok} > f.1`, "f.out > size.source", `size.${m.size} > x.0`, "r.spare > x.1"], "n"))({ ...lists[1], [sp]: 7 }, { ...lists[2], [sp]: 7 }), [2, 7]);
    // What isn't finished says so.
    await s.draw(diagram([...model, ...base, tests("x", "All of", 0), say.yes], wired("x.out > say.when", "on.it > say.it", "on.it > r.source")));
    assert.deepEqual(s.problems().map((p: unknown) => typeof p), ["string"]);
    await s.draw(diagram([...model, ...base, ends("x", "Every item", Part), say.yes], wired("on.it > r.source", "r.open > x.1", "x.out > say.when", "on.it > say.it", "on.it > x.0")));
    assert.deepEqual(s.problems(), ["Every item: connect a For each's current to item."]);
  } finally { await s.t.app.close(); }
});

test("a For each around another: what ends the inner one answers for each of the outer's", async () => {
  const s = await start();
  try {
    const model = [entity("bed", "Bed", [plain("b1", "made", "Boolean")]), entity("room", "Room", [plain("r1", "number"), field("r2", "beds", "List of Bed", { kind: "list", of: { kind: "entity", id: "bed" } })]),
      entity("inn", "Inn", [field("n1", "rooms", "List of Room", { kind: "list", of: { kind: "entity", id: "room" } }), event("ev", "asked", "inn:Inn"), event("ready", "room ready", "number:Integer"), handles("h", "Ask", "inn", "ev")])];
    const loop = (id: string, of: string) => step(id, "For each", [inp(id + ".in", "collection", "Any[]"), out(id + ".current", "current", of), out(id + ".done", "done", "Signal")], { each: true });
    await s.draw(diagram([...model, handler("on", "h", [["inn", "Inn"]]), read("a", "Inn", ["rooms", "Room[]", { root: "inn", owner: "inn", field: "n1" }]), loop("rooms", "Room"), read("b", "Room", ["beds", "Bed[]", { root: "room", owner: "room", field: "r2" }], ["number", "Integer", { root: "room", owner: "room", field: "r1" }]), loop("beds", "Bed"), read("c", "Bed", ["made", "Boolean", { root: "bed", owner: "bed", field: "b1" }]), ends("x", "Every item", "Bed"), publish("say", "inn", "ready", [["number", "Integer"]])],
      wired("on.inn > a.source", "a.rooms > rooms.in", "rooms.current > b.source", "b.beds > beds.in", "beds.current > c.source", "beds.current > x.0", "c.made > x.1", "x.out > say.when", "b.number > say.number")));
    assert.deepEqual(s.problems(), [null]);
    const beds = (...made: boolean[]) => made.map((x) => ({ $is: "bed", made: x }));
    const r = await s.send({ type: "ev", inn: { $is: "inn", rooms: [{ $is: "room", number: 1, beds: beds(true, true) }, { $is: "room", number: 2, beds: beds(true, false) }, { $is: "room", number: 3, beds: beds(true) }] } });
    assert.deepEqual(r.events.slice(1).map((e) => e.number), [1, 3]);
  } finally { await s.t.app.close(); }
});

for (const m of MODELS) test(`the same blocks in a formula and in a filter about a ${m.thing}, run from a rule`, async () => {
  const s = await start(), Thing = up(m.thing), Part = up(m.part), at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) }), it = at("inputs", "it");
  try {
    const model = [values("en", m.list, ...m.of), entity("part", Part, [plain("p1", m.size), plain("p2", m.ok, "Boolean")]),
      entity("thing", Thing, [plain("t1", m.open, "Boolean"), plain("t2", m.lit, "Boolean"), plain("t3", m.wide), plain("t4", m.spare), enumOf("t5", m.kind, "en", m.list), field("t6", m.parts, "List of " + Part, { kind: "list", of: { kind: "entity", id: "part" } }), numbers("t7", "table", "en", m.list),
        event("ev", "began", `it:${Thing}`), event("num", "a number", "n:Integer"), event("one", "a part", `part:${Part}`), handles("h", "Begin", "thing", "ev")])];
    await s.draw(diagram(model));
    const get = (id: string, f: string, from: object = it) => n(id, "read", [from], { path: [f] }), end = (from: object) => n("result", "result", [from]), each = [get("ps", m.parts), n("e", "each", [at("ps")]), get("ok", m.ok, at("e"))];
    const inputs = [{ id: "it", name: "it", type: "thing" }], bits = [get("a", m.open), get("b", m.lit)], one = (from: string) => [n("p", "branch", [at(from), { value: 0 }, { value: 1 }], { cases: [true] }), end(at("p"))];
    const full = { $is: "thing", [m.open]: true, [m.lit]: false, [m.wide]: 7, [m.spare]: 3, [m.kind]: m.of[1], table: { [m.of[1]!]: 30 }, [m.parts]: [{ $is: "part", [m.size]: 2, [m.ok]: false }, { $is: "part", [m.size]: 5, [m.ok]: true }] };
    const graphs: [string, object[], number][] = [["all", [...bits, n("x", "all", [at("a"), at("b")]), ...one("x")], 0], ["any", [...bits, n("x", "any", [at("a"), at("b")]), ...one("x")], 1], ["none", [...bits, n("x", "none", [at("a"), at("b")]), ...one("x")], 0],
      ["default", [get("a", m.wide), get("b", m.spare), n("x", "else", [at("a"), at("b")]), end(at("x"))], 7], ["pick", [get("k", m.kind), get("a", m.wide), get("b", m.spare), n("x", "branch", [at("k"), at("a"), at("b")], { cases: [m.of[1]] }), end(at("x"))], 3],
      ["look up", [get("t", "table"), get("k", m.kind), n("x", "lookup", [at("t"), at("k")]), end(at("x"))], 30], ["count", [get("ps", m.parts), n("x", "count", [at("ps")]), end(at("x"))], 2],
      ["some", [...each, n("x", "some", [at("e"), at("ok")]), ...one("x")], 1], ["every", [...each, n("x", "every", [at("e"), at("ok")]), ...one("x")], 0], ["no", [...each, n("x", "no", [at("e"), at("ok")]), ...one("x")], 0],
      ["first", [...each, n("x", "first", [at("e"), at("ok")]), get("z", m.size, at("x")), end(at("z"))], 5]];
    const on = handler("on", "h", [["it", Thing]]);
    for (const [name, nodes, is] of graphs) {
      const f = await s.make("formula", "Works out " + name, inputs, nodes);
      await s.draw(diagram([...model, on, tile("f", f), publish("say", "thing", "num", [["n", "Integer"]])], wired("on.it > f.it", "f.result > say.n", "on.triggered > say.when")));
      assert.deepEqual([name, s.problems(), (await s.send({ type: "ev", it: full })).events[1]?.n], [name, [null], is]);
    }
    const used = (nodes: any[]): any[] => { const left = nodes.filter((x) => x.kind === "result" || nodes.some((y) => y.in.some((i: any) => i.from === x.id))); return left.length === nodes.length ? nodes : used(left); };
    // In a filter, each decides which of the parts match: the size it has to be, or a yes or no.
    const pass = (test: object[], from: string) => [get("ps", m.parts), n("e", "each", [at("ps")]), get("z", m.size, at("e")), ...test, n("f", "filter", [at("e"), at(from)]), end(at("f"))], is = (x: string) => n("c", "compare", [at("z"), at(x)], { op: ">" });
    const inner = [get("ps2", m.parts), n("e2", "each", [at("ps2")], { item: "other" }), get("ok2", m.ok, at("e2"))];
    const filters: [string, object[], string, number[]][] = [["all", [...bits, n("x", "all", [at("a"), at("b")])], "x", []], ["any", [...bits, n("x", "any", [at("a"), at("b")])], "x", [2, 5]], ["none", [...bits, n("x", "none", [at("b")])], "x", [2, 5]],
      ["default", [get("a", m.spare), get("b", m.wide), n("x", "else", [at("a"), at("b")]), is("x")], "c", [5]], ["pick", [get("k", m.kind), get("a", m.wide), get("b", m.spare), n("x", "branch", [at("k"), at("a"), at("b")], { cases: [m.of[1]] }), is("x")], "c", [5]],
      ["look up", [get("t", "table"), get("k", m.kind), n("x", "lookup", [at("t"), at("k")]), is("x")], "c", []], ["count", [n("x", "count", [at("ps")]), is("x")], "c", [5]],
      ["some", [...inner, n("x", "some", [at("e2"), at("ok2")])], "x", [2, 5]], ["every", [...inner, n("x", "every", [at("e2"), at("ok2")])], "x", []], ["no", [...inner, n("x", "no", [at("e2"), at("ok2")])], "x", []],
      ["first", [...inner, n("x", "first", [at("e2"), at("ok2")]), get("z2", m.size, at("x")), n("c", "compare", [at("z"), at("z2")], { op: "<" })], "c", [2]]];
    for (const [name, nodes, from, is_] of filters) {
      const f = await s.make("filter", "Which by " + name, inputs, used(pass(nodes, from)));
      await s.draw(diagram([...model, on, step("f", "Filter list", [inp("f.it", "it", Thing), out("f.out", "matches", Part + "[]")], { filter: f.id }), step("l", "For each", [inp("l.in", "collection", "Any[]"), out("l.current", "current", Part), out("l.done", "done", "Signal")], { each: true }), publish("say", "thing", "one", [["part", Part]])], wired("on.it > f.it", "f.out > l.in", "l.current > say.part", "on.triggered > say.when")));
      assert.deepEqual([name, s.problems(), (await s.send({ type: "ev", it: full })).events.slice(1).map((e) => e.part[m.size])], [name, [null], is_]);
    }
  } finally { await s.t.app.close(); }
});
