import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { contextOf, formulaOf, graphOf, graphProblems, sameGraph, type Context, type Graph, type GraphNode, type In } from "../src/system/condition-graph.ts";
import { conditionsOf, runConditionExample, useProblems, vocabularyOf, withCondition, type ConditionDraft } from "../src/system/conditions.ts";
import { copyBundle } from "../src/system/designer.ts";
import { compared } from "../src/system/comparisons.ts";
import { compile, evaluate, parse } from "../src/system/expr.ts";
import { exprText } from "../src/system/exprText.ts";
import { loadSystem, type Bundle } from "../src/system/interpreter.ts";

type Raw = { formulas: Record<string, { expr: string; condition?: { layout?: unknown } }> };
const base = () => copyBundle(turnOfTheCentury, "mine", "Mine");
const raw = (b: Bundle) => (b as unknown as Raw).formulas;
const ok = (r: { ok: true; bundle: Bundle } | { ok: false; problems: string[] }) => { assert.ok(r.ok, JSON.stringify(r)); return r.bundle; };
const no = (r: { ok: boolean; problems?: string[] }) => { assert.equal(r.ok, false); return r.problems!.join("\n"); };
const get = (b: Bundle, id: string) => conditionsOf(b).find((c) => c.id === id)!;
const draftOf = (b: Bundle, id: string): ConditionDraft => { const c = get(b, id); return { name: c.name, inputs: c.inputs.map(({ id, name, type }) => ({ id, name, type })), graph: c.graph, examples: c.examples.map((e) => e.example) }; };
const creature = [{ id: "creature", name: "creature", type: "creature" }];
const w = (from: string, port?: string): In => ({ from, ...(port ? { port } : {}) }), v = (value: number | string | boolean | null): In => ({ value });
const n = (id: string, kind: GraphNode["kind"], ins: In[], more: Partial<GraphNode> = {}): GraphNode => ({ id, kind, x: 0, y: 0, in: ins, ...more });
const graph = (result: In, ...nodes: GraphNode[]): Graph => ({ nodes: [n("inputs", "inputs", []), ...nodes, n("result", "result", [result])] });
const words = (b: Bundle, inputs = creature, id?: string): Context => contextOf(vocabularyOf(b), inputs, id);
const text = (g: Graph) => exprText(formulaOf(g, new Set(["creature"])));
const health = n("hp", "read", [w("inputs", "creature")], { path: ["health", "current"] });

test("all ten conditions draw as graphs that pass their own checks, and saving one unchanged keeps its formula", () => {
  const b = base();
  for (const c of conditionsOf(b)) {
    const [sig, f] = Object.entries(raw(b)).find(([s]) => s.startsWith(c.id + "("))!;
    assert.ok(c.graph, c.id);
    assert.deepEqual(graphProblems(c.graph, words(b, c.inputs.map((i) => ({ ...i })), c.id)), [], c.id);
    const again = graphOf(parse(exprText(formulaOf(c.graph, new Set(c.inputs.map((i) => i.id))))), c.inputs.map((i) => i.id))!;
    assert.ok(sameGraph(again, c.graph), c.id + " drawn again is the same drawing");
    assert.equal(raw(ok(withCondition(b, draftOf(b, c.id), c.id)))[sig]!.expr, f.expr, c.id);
  }
});

test("each condition's graph answers as the condition did, in 5,000 random cases", () => {
  const b = base();
  let seed = 11;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  const traits = Object.keys((b as unknown as { lists: { terrainTrait: { traits: object } } }).lists.terrainTrait.traits), sides = ["party", "enemy", "neutral"];
  const all = conditionsOf(b), seen = new Set<string>();
  let near = false, sight = false, mods: object[] = [], people: object[] = [];
  const platform = { modifiers: () => mods, creatures: () => people, sees: () => sight, adjacent: () => near, inView: (_: object, l: object[]) => sight && l.length > 0 } as never;
  const sys = loadSystem(b, platform);
  const drawn = new Map(all.map((c) => [c.id, compile(exprText(formulaOf(c.graph!, new Set(c.inputs.map((i) => i.id)))))]));
  const who = () => ({ allegiance: pick(sides), hiding: pick([null, { stealth: 3 }]), health: { current: pick([-2, 0, 1, 9]) } });
  for (let i = 0; i < 5000; i++) {
    near = rnd() < 0.5; sight = rnd() < 0.5; people = [who(), who()]; mods = Array.from({ length: Math.floor(rnd() * 3) }, () => ({ on: pick(["hit", "start"]) }));
    const zone = pick<object>([{}, { once: true }, { once: false }, { stops: true }, { steps: [{ do: "stop" }] }, { steps: [{ do: "damage" }], stops: true }]), kind = pick(["trigger", "hazard"]);
    const args: Record<string, unknown[]> = { isHidden: [who()], canSee: [who(), who()], seenByEnemy: [people[0]], enemyAdjacent: [people[0]], has: [who(), "boost"], isDown: [who()],
      blocksWalking: [pick([null, [], [pick(traits)], [pick(traits), pick(traits)]]), pick([{}, { swim: 30 }, { fly: 20, climb: 0 }])], zoneStops: [kind, zone], zoneOnce: [kind, zone], hasTrigger: [who(), pick(["hit", "start"])] };
    for (const c of all) {
      const was = sys.formula(c.id)(...args[c.id]!), at = c.inputs.map((x) => x.id);
      const is = drawn.get(c.id)!((k) => (at.includes(k) ? args[c.id]![at.indexOf(k)] : k in (platform as object) ? (platform as Record<string, unknown>)[k] : sys.formula(k)));
      assert.deepEqual(is, was, c.id);
      seen.add(c.id + is);
    }
  }
  assert.ok(seen.size >= 18, [...seen].sort().join());
});

test("every node writes the formula it stands for, reads back as itself, and gives the right answer", () => {
  const hiding = n("hide", "read", [w("inputs", "creature")], { path: ["hiding"] }), everyone = n("all", "call", [], { fn: "creatures" });
  const each = n("each", "each", [w("all")], { item: "it" }), down = n("down", "call", [w("each")], { fn: "isDown" });
  const loop = (kind: GraphNode["kind"]) => n("end", kind, [w("each"), w("down")]);
  const low = n("low", "compare", [w("hp"), v(3)], { op: "<" }), hid = n("hid", "compare", [w("hide"), v(null)], { op: "!=" });
  const LOW = "compared_('<', creature.health.current, constant_(3))", HID = "given_(creature.hiding) != none";
  const cases: [Graph, string, boolean][] = [
    [graph(w("low"), health, low), LOW, true],
    [graph(w("x"), health, low, hiding, hid, n("x", "all", [w("low"), w("hid")])), `${LOW} and (${HID})`, false],
    [graph(w("x"), health, low, hiding, hid, n("x", "any", [w("low"), w("hid")])), `${LOW} or (${HID})`, true],
    [graph(w("x"), health, low, hiding, hid, n("x", "none", [w("low"), w("hid")])), `not (${LOW} or (${HID}))`, false],
    [graph(w("x"), health, n("sum", "calc", [w("hp"), v(-2)], { op: "*" }), n("x", "equals", [w("sum"), v(-4)])), "compared_('==', creature.health.current * (-(2)), constant_(-(4)))", true],
    [graph(w("x"), health, low, n("x", "branch", [w("hp"), w("low"), v(true), v(false)], { cases: [0, 1] })), "(creature.health.current == 0) ? true : ((creature.health.current == 1) ? false : " + LOW + ")", true],
    [graph(w("x"), health, low, n("x", "branch", [w("low"), v(false), v(true)], { cases: [true] })), `${LOW} ? true : false`, true],
    [graph(w("some"), everyone, each, down, { ...loop("some"), id: "some" }), "creatures().some(it => isDown(it))", true],
    [graph(w("end"), everyone, each, down, loop("every")), "creatures().every(it => isDown(it))", false],
    [graph(w("end"), everyone, each, down, loop("no")), "not creatures().some(it => isDown(it))", false],
    [graph(w("x"), everyone, each, down, loop("filter"), n("many", "count", [w("end")]), n("x", "equals", [w("many"), v(1)])), "compared_('==', creatures().filter(it => isDown(it)).length, constant_(1))", true],
    [graph(w("x"), everyone, n("both", "list", [{ from: "all", all: true }, w("inputs", "creature")]), n("many", "count", [w("both")]), n("x", "equals", [w("many"), v(3)])), "compared_('==', [...creatures(), creature].length, constant_(3))", true],
  ];
  const no = (from: string) => ({ from, port: "false" });
  cases.push(
    [graph(no("low"), health, low), `not_(${LOW})`, false],
    [graph(no("x"), health, low, hiding, hid, n("x", "all", [w("low"), no("hid")])), `not_(${LOW} and not_(${HID}))`, false],
    [graph(no("x"), health, low, hiding, hid, n("x", "none", [w("low"), w("hid")])), `not_(not (${LOW} or (${HID})))`, true],
    [graph(no("set"), hiding, n("set", "isset", [w("hide")])), "not_(given_(creature.hiding) != none)", true],
    [graph(no("some"), everyone, each, down, { ...loop("some"), id: "some" }), "not_(creatures().some(it => isDown(it)))", false],
    [graph(no("call"), n("call", "call", [w("inputs", "creature")], { fn: "isDown" })), "not_(isDown(creature))", true],
  );
  for (const [yes, not] of [[graph(w("low"), health, low), graph(no("low"), health, low)], [graph(w("x"), health, low, n("x", "all", [w("low")])), graph(w("x"), health, low, n("x", "all", [no("low")]))]] as [Graph, Graph][])
    assert.deepEqual([sameGraph(yes, not), sameGraph(not, structuredClone(not))], [false, true], "moving a wire from true to false is a change to save");
  const b = base(), me = { hiding: null, health: { current: 2 } }, others = [{ health: { current: 0 } }, { health: { current: 5 } }];
  for (const [g, expr, answer] of cases) {
    assert.deepEqual(graphProblems(g, words(b)), [], expr);
    assert.equal(text(g), expr);
    assert.deepEqual(parse(expr), formulaOf(g, new Set()), expr);
    const back = graphOf(parse(expr), ["creature"])!;
    assert.equal(text(back), expr);
    const look = (k: string) => (k === "creature" ? me : k === "creatures" ? () => others : k === "compared_" ? compared : k === "not_" ? (x: unknown) => !x : ["constant_", "given_"].includes(k) ? (x: unknown) => x : (c: typeof me) => c.health.current <= 0);
    assert.equal(evaluate(parse(expr), look), answer, expr);
  }
  // Two loops over the same list, and one inside the other, keep their own items.
  for (const e of ["creatures().some(a => creatures().some(b => (adjacent(a, b) and (not isDown(a)))))", "creatures().some(x => isDown(x)) and creatures().every(y => isDown(y))"]) {
    const g = graphOf(parse(e), ["creature"])!;
    assert.deepEqual(graphProblems(g, words(b)), [], e);
    assert.equal(text(g), e);
  }
});

test("every path must end in a yes or no: the save is refused, pointing at the one that doesn't", () => {
  const b = base(), low = n("low", "compare", [w("hp"), v(3)], { op: "<" }), at = (g: Graph) => graphProblems(g, words(b)).map((p) => [p.node, p.text] as const);
  const says = (g: Graph, node: string, about: RegExp) => { const p = at(g); assert.ok(p.some(([id, t]) => id === node && about.test(t)), JSON.stringify(p)); assert.match(no(withCondition(b, { name: "Odd", inputs: creature, graph: g, examples: [] })), about); };
  says(graph({ open: true }), "result", /Nothing reaches Result yet/);
  says(graph(w("hp"), health), "hp", /Every path must end in yes or no.*a number/);
  says(graph(v(3)), "result", /Nothing reaches Result/);
  says(graph(w("b"), health, low, n("b", "branch", [w("hp"), w("low"), w("hp")], { cases: [1] })), "hp", /“Pick by value”\.when 1 gets a number/);
  says(graph(w("b"), health, low, n("b", "branch", [w("hp"), w("low"), v(null)], { cases: [1] })), "b", /“Pick by value”\.when 1 gets nothing/);
  says(graph(w("b"), health, low, n("b", "branch", [w("hp"), { open: true }, w("low")], { cases: [1] })), "b", /“Pick by value”\.otherwise isn't connected/);
  says(graph(w("a"), health, low, n("a", "all", [w("low"), w("a")])), "a", /feeds itself/);
  says(graph(w("low"), health, low, n("lost", "count", [{ open: true }])), "lost", /doesn't lead to Result/);
  says(graph(w("d"), n("all", "call", [], { fn: "creatures" }), n("each", "each", [w("all")], { item: "it" }), n("d", "call", [w("each")], { fn: "isDown" })), "d", /outside its loop/);
  says(graph(w("d"), n("d", "call", [w("hp")], { fn: "isDown" }), health), "d", /takes a creature, not a number/);
  // A yes or no that may not be set needs what it is when it isn't.
  const zone = [{ id: "kind", name: "kind", type: "any" }, { id: "zone", name: "zone", type: "any" }], once = n("o", "read", [w("inputs", "zone")], { path: ["once"] });
  assert.match(no(withCondition(b, { ...draftOf(b, "zoneOnce"), inputs: zone, graph: graph(w("o"), once) }, "zoneOnce")), /may not be set/);
  ok(withCondition(b, { ...draftOf(b, "zoneOnce"), graph: graph(w("e"), once, n("e", "else", [w("o"), v(false)])) }, "zoneOnce"));
  // Shared so often that it would never end if each use were walked again.
  const deep = Array.from({ length: 40 }, (_, i) => n("d" + i, "all", i ? [w("d" + (i - 1)), w("d" + (i - 1))] : [w("low"), w("low")]));
  assert.match(no(withCondition(b, { name: "Odd", inputs: creature, graph: graph(w("d39"), health, low, ...deep), examples: [] })), /too much for one condition/);
});

test("one definition: a save keeps the formula and where the nodes stand, and a reload draws the same", () => {
  const drawn = graph(w("low"), { ...health, x: 300, y: 40 }, n("three", "constant", [], { value: 3, x: 300, y: 200 }), n("low", "compare", [w("hp"), w("three")], { op: "<", x: 700, y: 60 }));
  drawn.nodes.at(-1)!.x = 1100;
  const b = ok(withCondition(base(), { name: "Nearly down", inputs: creature, graph: drawn, examples: [] })), f = raw(b)["nearlyDown(creature)"]!;
  assert.equal(f.expr, "compared_('<', creature.health.current, constant_(3))");
  assert.deepEqual(Object.keys(f.condition!).sort(), ["inputs", "layout", "name"]);
  const back = get(b, "nearlyDown").graph!;
  assert.deepEqual(back.nodes.map(({ kind, x, y }) => [kind, x, y]), [["inputs", 0, 0], ["read", 300, 40], ["constant", 300, 200], ["compare", 700, 60], ["result", 1100, 0]]);
  assert.deepEqual(ok(withCondition(b, draftOf(b, "nearlyDown"), "nearlyDown")), b);
  assert.equal(runConditionExample(b, "nearlyDown", { facts: { "creature.health.current": 2 }, expect: true }).passes, true);
  // Changed some other way, the old places no longer fit and are left out.
  raw(b)["nearlyDown(creature)"]!.expr = "creature.hiding == none and creature.health.current < 3";
  assert.ok(get(b, "nearlyDown").graph!.nodes.every((x) => !x.x && !x.y));
});

test("a condition's own inputs are what its block takes; other conditions are closed blocks that can't reach back", () => {
  const low = n("low", "compare", [w("hp"), v(3)], { op: "<" }), b = ok(withCondition(base(), { name: "Nearly down", inputs: creature, graph: graph(w("low"), health, low), examples: [] }));
  const use = (type: string) => ({ ...b, diagram: { version: 1, wires: [], cards: [{ id: "u", name: "x", kind: "step", condition: "nearlyDown", rows: [{ id: "a", group: "Inputs", name: "creature", type }, { id: "r", group: "Outputs", name: "result", type: "Boolean" }] }] } }) as unknown as Bundle;
  assert.deepEqual(useProblems(use("Creature")), []);
  const two = [...creature, { id: "other", name: "other", type: "creature" }], both = graph(w("x"), health, low, n("near", "call", [w("inputs", "creature"), w("inputs", "other")], { fn: "adjacent" }), n("x", "all", [w("low"), w("near")]));
  const draft = { name: "Nearly down", inputs: two, graph: both, examples: [] };
  assert.match(no(withCondition(use("Creature"), draft, "nearlyDown")), /used by the saved diagram, so its inputs can't change/);
  const wider = ok(withCondition(b, draft, "nearlyDown"));
  assert.deepEqual(get(wider, "nearlyDown").inputs.map((i) => [i.name, i.canvas]), [["creature", "Creature"], ["other", "Creature"]]);
  assert.equal(vocabularyOf(wider).blocks.find((x) => x.fn === "nearlyDown")!.inputs.length, 2);
  const calls = (fn: string) => graph(w("c"), n("c", "call", [w("inputs", "creature")], { fn }));
  assert.match(no(withCondition(b, { name: "Nearly down", inputs: creature, graph: calls("nearlyDown"), examples: [] }, "nearlyDown")), /would test itself/);
  const outer = ok(withCondition(b, { name: "Outer", inputs: creature, graph: calls("nearlyDown"), examples: [] }));
  assert.match(no(withCondition(outer, { name: "Nearly down", inputs: creature, graph: calls("isOuter"), examples: [] }, "nearlyDown")), /would test itself|isn't one of/);
  assert.match(no(withCondition(outer, { name: "Nearly down", inputs: creature, graph: calls("outer"), examples: [] }, "nearlyDown")), /would test itself/);
});

test("blocks say what they give, and anything that rolls dice is marked", () => {
  const blocks = new Map(vocabularyOf(base()).blocks.map((x) => [x.fn, x]));
  assert.deepEqual(["sees", "distance", "creatures", "modifiers", "isDown", "enemies"].map((f) => blocks.get(f)!.gives), ["bool", "int", "creature[]", "modifier[]", "bool", "creature[]"]);
  assert.ok(blocks.get("boosts")!.rolls && !blocks.get("relation")!.rolls && blocks.has("traitProp"));
});

test("one saved before the six opens as them, with a Constant for each value written on it, and answers the same", () => {
  const cases: [string, string[]][] = [["creature.health.current > 3", ["inputs", "read", "constant", "compare >", "result"]], ["creature.health.current <= 3", ["inputs", "read", "constant", "compare <=", "result"]], ["creature.health.current == 3", ["inputs", "read", "constant", "compare ==", "result"]],
    ["creature.health.current != 3", ["inputs", "read", "constant", "compare ==", "none", "result"]], ["creature.hiding == none", ["inputs", "read", "isset", "none", "result"]], ["creature.hiding != none", ["inputs", "read", "isset", "result"]]];
  for (const [expr, kinds] of cases) {
    const g = graphOf(parse(expr), ["creature"])!, now = compile(text(g)), was = compile(expr);
    assert.deepEqual(g.nodes.map((x) => x.kind + (x.op ? " " + x.op : "")), kinds, expr);
    assert.deepEqual(graphProblems(g, words(base())), [], expr);
    assert.ok(!g.nodes.some((x) => x.neither), expr);
    for (const current of [2, 3, 4, undefined]) for (const hiding of [null, undefined, {}]) {
      const look = (k: string) => (k === "creature" ? { hiding, health: { current } } : k === "compared_" ? compared : k === "not_" ? (x: unknown) => !x : (x: unknown) => x);
      assert.equal(now(look), was(look), `${expr} for ${current}, ${JSON.stringify(hiding)}`);
    }
  }
  // Two that are read may both be missing, which was the same then. It still is, and says so, until it's set not to.
  const both = graphOf(parse("creature.health.current == creature.health.max"), ["creature"])!, at = both.nodes.find((x) => x.kind === "compare")!;
  assert.deepEqual([at.neither, text(both)], [true, "creature.health.current == creature.health.max"]);
  assert.equal(text({ nodes: both.nodes.map((x) => (x === at ? { ...x, neither: undefined } : x)) }), "compared_('==', creature.health.current, creature.health.max)");
});
