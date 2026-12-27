/** Numbers that can be fractions, run by the engine: worked out exactly, rounded only where a whole number is needed or a Round says so. */
import assert from "node:assert/strict";
import test from "node:test";
import { rounded, tidy, whole } from "@wanderlust/engine/numbers";
import type { Values } from "../src/deps.ts";
import { apart, askMove, type Drawn, change, diagram, each, entity, event, field, handler, handles, inp, listOf, n, number, out, plain, publish, read, start, step, sum, throwing, tile, values, wired } from "./drawing.ts";
import { lengthOf, table } from "./table.ts";

const round = (id: string, way?: string) => step(id, "Round", [inp(id + ".value", "value", "Number"), out(id + ".result", "result", "Number")], way ? { round: way } : {});
const compare = (id: string, op: string, more: object = {}) => step(id, op, [inp(id + ".first", "first", "Number"), inp(id + ".second", "second", "Number"), out(id + ".result", "result", "Boolean"), out(id + ".a", "first", "Number"), out(id + ".b", "second", "Number")], more);
const dice = (id: string) => step(id, "Make dice", [inp(id + ".count", "count", "Number"), inp(id + ".sides", "sides", "Number"), out(id + ".formula", "formula", "Dice formula")]);

test("the two rules for numbers: no noise after six decimals, and whole is down, below 0 too", () => {
  assert.deepEqual([tidy(0.1 + 0.2), tidy(0.3 - 0.1 - 0.2), tidy(5), tidy("0.1"), tidy(null)], [0.3, 0, 5, "0.1", null]);
  assert.deepEqual([2.7, -1.5, 0.3 / 0.1, 3].map(whole), [2, -2, 3, 3]);
  assert.deepEqual([rounded("down", 3.5), rounded("up", 3.2), rounded("nearest", 3.5), rounded("nearest", 3.4), rounded("nearest", -1.5), rounded("up", -0.5), rounded("up", 1.1 + 2.2 - 0.3), rounded("down", null)], [3, 4, 4, 3, -1, 0, 3, null]);
});

/** The same rules in two models that share no words. */
const MODELS = [{ thing: "wound", a: "harm", b: "share", out: "taken" }, { thing: "stew", a: "salt", b: "bowls", out: "served" }];
const up = (w: string) => w[0]!.toUpperCase() + w.slice(1);
for (const m of MODELS) test(`sums, comparisons, Round and dice on a rule about a ${m.thing}`, async () => {
  const s = await start(), Thing = up(m.thing);
  try {
    const model = [entity("thing", Thing, [plain("t1", m.a), plain("t2", m.b), field("t3", "all", "List of Number", { kind: "list", of: { kind: "primitive", name: "Number" } }), event("ev", "began", `it:${Thing}`), event("num", m.out, "n:Number"), handles("h", "Begin", "thing", "ev")])];
    const r = read("r", Thing, ...([["a", m.a, "t1", "Number"], ["b", m.b, "t2", "Number"], ["all", "all", "t3", "Number[]"]] as const).map(([, name, f, type]) => [name, type, { root: "thing", owner: "thing", field: f }] as [string, string, object]));
    const on = handler("on", "h", [["it", Thing]]), base = ["on.it > r.source", "on.triggered > say.when"], [a, b] = ["r." + m.a, "r." + m.b], say = publish("say", "thing", "num", [["n", "Number"]]);
    const gives = async (x: Drawn[], wires: string[], ...of: [number, number?][]) => {
      await s.draw(diagram([...model, on, r, ...x, say], wired(...base, ...wires)));
      assert.deepEqual(s.problems(), [null]);
      const got: unknown[] = [];
      for (const [p, q] of of) got.push((await s.send({ type: "ev", it: { $is: "thing", [m.a]: p, ...(q === undefined ? {} : { [m.b]: q }), all: [p, q ?? 0] } })).events[1]?.n);
      return got;
    };
    const two = (id: string) => [`${a} > ${id}.first`, `${b} > ${id}.second`];
    assert.deepEqual(await gives([sum("x", "/")], [...two("x"), "x.value > say.n"], [7, 2], [6, 3], [1, 0], [0, 0], [1, 3]), [3.5, 2, undefined, undefined, 0.333333], "exact, and by nothing there's no answer, so nothing that needs it happens");
    assert.deepEqual(await gives([sum("x", "+")], [...two("x"), "x.value > say.n"], [0.1, 0.2], [2, 3]), [0.3, 5]);
    assert.deepEqual(await gives([sum("x", "/"), number("three", 3), sum("y", "*")], [...two("x"), "x.value > y.first", "three.value > y.second", "y.value > say.n"], [1, 3]), [1], "nothing is lost on the way");
    assert.deepEqual(await gives([step("x", "Total", [inp("x.list", "list", "Any[]"), out("x.total", "total", "Number")])], ["r.all > x.list", "x.total > say.n"], [0.1, 0.2], [1.5, 1.5]), [0.3, 3]);
    for (const [way, is] of [[undefined, [3, -4]], ["down", [3, -4]], ["up", [4, -3]], ["nearest", [4, -3]]] as const)
      assert.deepEqual(await gives([sum("x", "/"), round("o", way)], [...two("x"), "x.value > o.value", "o.result > say.n"], [7, 2], [-7, 2]), is, `half of 7, ${way}`);
    // 0.1 + 0.2 is 0.3 when it's compared, too.
    for (const [op, more, is] of [["Equal to", {}, [9, undefined]], ["Greater than", {}, [undefined, 9]], ["Greater than", { inclusive: true }, [9, 9]]] as const)
      assert.deepEqual(await gives([sum("x", "+"), number("c", 0.3), compare("t", op, more), number("nine", 9)], [...two("x"), "x.value > t.first", "c.value > t.second", "t.result > say.if", "nine.value > say.n"], [0.1, 0.2], [0.2, 0.2]), is, op);
    // How many dice, and of how many sides, are whole; what's added to them needn't be.
    await s.draw(diagram([...model, on, r, dice("d"), number("half", 1.5), step("x", "Calculate", [inp("x.first", "first", "Dice formula"), inp("x.second", "second", "Number"), out("x.value", "value", "Dice formula")], { math: "+" }), throwing("roll"), say], wired(...base, `${a} > d.count`, `${b} > d.sides`, "d.formula > x.first", "half.value > x.second", "x.value > roll.formula", "roll.total > say.n")));
    assert.deepEqual(s.problems(), [null]);
    const thrown = await s.send({ type: "ev", it: { $is: "thing", [m.a]: 2.7, [m.b]: 6.9 } }, [4, 5]);
    assert.deepEqual([thrown.events[1].formula, thrown.events[1].terms[0].faces, thrown.events[2].n, thrown.words[1]], ["2d6 + 1.5", [4, 5], 10.5, "Rolled 2d6 + 1.5: 4 + 5 + 1.5 = 10.5."]);
    // A value keeps its fraction as it changes.
    await s.draw(diagram([...model, on, change("c", { owner: "thing", field: "t1", type: "Number", way: "lose", value: 0.1 })], wired("on.it > c.target", "on.triggered > c.when")));
    const it = { $is: "thing", name: "It", [m.a]: 0.3 }, lost = await s.send({ type: "ev", it });
    assert.deepEqual([(it as any)[m.a], lost.words[1]], [0.2, `It: ${up(m.a)} 0.3 → 0.2.`]);
  } finally { await s.t.app.close(); }
});

test("a condition, a filter and a formula: Divide and Round give the same as on a rule, and read back as drawn", async () => {
  const s = await start(), at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) });
  try {
    const model = [entity("jar", "Jar", [plain("j1", "volume")]), entity("shelf", "Shelf", [plain("s1", "length"), plain("s2", "count"), listOf("s3", "jars", "jar", "Jar"), event("ev", "began", "it:Shelf"), event("num", "a number", "n:Number"), event("one", "a jar", "jar:Jar"), handles("h", "Begin", "shelf", "ev")])];
    await s.draw(diagram(model));
    const inputs = [{ id: "it", name: "it", type: "shelf" }], get = (id: string, f: string, from: object = at("inputs", "it")) => n(id, "read", [from], { path: [f] }), end = (from: string) => n("result", "result", [at(from)]);
    const half = [get("l", "length"), get("c", "count"), n("d", "calc", [at("l"), at("c")], { op: "/" })], on = handler("on", "h", [["it", "Shelf"]]), it = { $is: "shelf", length: 7, count: 2, jars: [3, 3.2, 3.5, 4].map((volume) => ({ $is: "jar", volume })) };
    for (const [pick, is] of [["", 3.5], ["down", 3], ["up", 4], ["nearest", 4]] as const) {
      const f = await s.make("formula", "Half " + pick, inputs, pick ? [...half, n("r", "round", [at("d")], { pick }), end("r")] : [...half, end("d")]);
      if (pick) assert.deepEqual(s.sys.formulas.find((x: any) => x.id === f.id).graph.nodes.filter((x: any) => x.kind === "round").map((x: any) => x.pick), [pick]);
      await s.draw(diagram([...model, on, tile("f", f), publish("say", "shelf", "num", [["n", "Number"]])], wired("on.it > f.it", "f.result > say.n", "on.triggered > say.when")));
      assert.deepEqual([s.problems(), (await s.send({ type: "ev", it })).events[1].n], [[null], is]);
      if (!pick) assert.equal((await s.send({ type: "ev", it: { ...it, count: 0 } })).events.length, 1, "by nothing: no number to publish");
    }
    const f = await s.make("filter", "Jars over half", inputs, [...half, n("r", "round", [at("d")], { pick: "down" }), get("js", "jars"), n("e", "each", [at("js")]), get("v", "volume", at("e")), n("t", "compare", [at("v"), at("r")], { op: ">" }), n("m", "filter", [at("e"), at("t")]), end("m")]);
    await s.draw(diagram([...model, on, step("f", "Filter list", [inp("f.it", "it", "Shelf"), out("f.out", "matches", "Jar[]")], { filter: f.id }), each("l", "Jar"), publish("say", "shelf", "one", [["jar", "Jar"]])], wired("on.it > f.it", "f.out > l.collection", "l.current > say.jar", "on.triggered > say.when")));
    assert.deepEqual([s.problems(), (await s.send({ type: "ev", it })).events.slice(1).map((e) => e.jar.volume)], [[null], [3.2, 3.5, 4]]);
    const c = await s.make("condition", "Over three", inputs, [...half, n("three", "constant", [], { value: 3.25 }), n("t", "compare", [at("d"), at("three")], { op: ">" }), end("t")]);
    await s.draw(diagram([...model, on, step("c", "Condition", [inp("c.it", "it", "Shelf"), out("c.result", "result", "Boolean")], { condition: c.id }), number("one", 1.5), publish("say", "shelf", "num", [["n", "Number"]])], wired("on.it > c.it", "c.result > say.when", "one.value > say.n")));
    assert.deepEqual([s.problems(), (await s.send({ type: "ev", it })).events[1]?.n, (await s.send({ type: "ev", it: { ...it, length: 6 } })).events[1]?.n], [[null], 1.5, undefined]);
  } finally { await s.t.app.close(); }
});

const legacy = (v: object) => JSON.parse(JSON.stringify(v).replace(/"Number"/g, '"Integer"').replace(/\bto Number\b/g, "to Integer").replace(/:Number\b/g, ":Integer").replace(/"Number\[\]"/g, '"Integer[]"'));

/** A declared move, as far as a speed by its method, on a real map; the last block says what to do with the speed. */
const mover = (extra: Drawn[] = [], via: string[] = ["speed.value > go.most"]) => {
  const model = [values("how", "Method", "walk", "limp"), entity("creature", "Creature", [plain("c1", "name", "Text"), field("c2", "speeds", "Map of Method to Number", { kind: "map", key: "how", value: { kind: "primitive", name: "Number" } }), event("dec", "movement declared", "mover:Creature, method:Method, to:Position", "declared"), handles("h", "Move", "creature", "dec")], { stands: "all" })];
  const cards = [handler("on", "h", [["mover", "Creature"], ["method", "Method"], ["to", "Position"]]), read("its", "Creature", ["speeds", "Map of Method to Number", { root: "creature", owner: "creature", field: "c2" }]), step("speed", "Look up", [inp("speed.in", "in", "Map of Method to Number"), inp("speed.for", "for", "Method"), out("speed.value", "value", "Number")]), askMove("go"), ...extra];
  return diagram([...model, ...cards], wired("on.mover > its.source", "its.speeds > speed.in", "on.method > speed.for", "on.triggered > go.when", "on.mover > go.thing", "on.to > go.to", ...via));
};
const speeds: Values = (things) => { for (const t of things.values()) (t as any).speeds = { walk: 7.5, limp: 15 }; return []; };

test("a move limited to 7.5 feet stops there on a real map, and so does half of 15", async () => {
  const s = await start(speeds);
  try {
    await s.draw(mover([number("two", 2), sum("half", "/")], ["speed.value > half.first", "two.value > half.second", "half.value > go.most"]));
    assert.deepEqual(s.problems(), [null]);
    const t = await table(s, { players: { Ada: { x: 10, y: 10 } } });
    const go = async (method: string, to: object) => { await t.reset(); const r = await t.declare("Ada", "dec", { method: { option: method }, to: { spot: to } }); assert.equal(r.status, 200, JSON.stringify(r.body)); return [(await t.spots()).Ada, Math.round(lengthOf((await t.tokens()).Ada!.walk!.path) * 1000) / 1000]; };
    assert.deepEqual(await go("limp", { x: 40, y: 10 }), [[17.5, 10], 7.5]);
    assert.deepEqual(await go("walk", { x: 40, y: 10 }), [[13.75, 10], 3.75]);
    assert.deepEqual(await go("limp", { x: 13, y: 14.5 }), [[13, 14.5], 5.408], "nearer than the limit: all the way");
  } finally { await s.t.app.close(); }
});

test("5.4 feet isn't within 5, and is within 5.5", async () => {
  const s = await start();
  try {
    await s.draw(diagram([entity("lamp", "Lamp", [event("lit", "lit", "from:Position, to:Position, reach:Number"), event("near", "near", "feet:Number"), handles("h", "Light", "lamp", "lit")]), handler("on", "h", [["from", "Position"], ["to", "Position"], ["reach", "Number"]]), apart("d"), compare("t", "Less than", { inclusive: true }), publish("say", "lamp", "near", [["feet", "Number"]])],
      wired("on.from > d.from", "on.to > d.to", "d.feet > t.first", "on.reach > t.second", "t.result > say.when", "d.feet > say.feet")));
    assert.deepEqual(s.problems(), [null]);
    const lit = async (y: number, reach: number) => (await s.send({ type: "lit", from: { $is: "position", x: 0, y: 0 }, to: { $is: "position", x: 0, y }, reach })).events[1]?.feet;
    assert.deepEqual([await lit(5.4, 5), await lit(5.4, 5.5), await lit(5, 5)], [undefined, 5.4, 5]);
  } finally { await s.t.app.close(); }
});

test("a system saved when a number was an Integer opens as Number, runs as it did, and is kept as it was until it's saved", async () => {
  const s = await start(speeds);
  try {
    await s.draw(mover());
    const me = (await s.t.call("/me", s.gm)).body.id as never, kept = async () => (await s.t.repos.systems.byId(me, s.sys.id))!;
    const old = await kept(), older = legacy(old.bundle);
    assert.match(JSON.stringify(older.diagram), /"Integer"/);
    assert.doesNotMatch(JSON.stringify(older.diagram), /\bNumber\b/);
    await s.t.repos.systems.change(me, s.sys.id as never, old.revision, { bundle: older });
    const seen = (await s.t.call("/systems/" + s.sys.id, s.gm)).body;
    assert.doesNotMatch(JSON.stringify(seen.diagram), /Integer/);
    assert.deepEqual([seen.drawn.map((d: any) => d.problem), seen.diagram.cards.find((c: any) => c.id === "creature").rows[1].type], [[null], "Map of Method to Number"]);
    assert.deepEqual((await kept()).bundle, older, "opening it changes nothing");
    const t = await table(s, { players: { Ada: { x: 10, y: 10 } } });
    assert.equal((await t.declare("Ada", "dec", { method: { option: "walk" }, to: { spot: { x: 40, y: 10 } } })).status, 200);
    assert.deepEqual((await t.spots()).Ada, [17.5, 10]);
    // A page that was open since before sends the old word; it's saved as the new one.
    s.sys = seen;
    await s.draw(legacy(seen.diagram));
    assert.deepEqual([s.problems(), /Integer/.test(JSON.stringify((await kept()).bundle.diagram))], [[null], false]);
  } finally { await s.t.app.close(); }
});
