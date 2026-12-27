import { comparisonOf } from "../src/system/comparisons.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { graphProblems, contextOf, typeOf, type Graph } from "../src/system/condition-graph.ts";
import { conditionsOf, runConditionExample, vocabularyOf, withCondition } from "../src/system/conditions.ts";
import { withDiagram } from "../src/system/enums.ts";
import { filtersOf } from "../src/system/filters.ts";
import type { Bundle } from "../src/system/interpreter.ts";

const at = { x: 0, y: 0 };
const zoneType = { id: "card-type", name: "ZoneType", kind: "enum", position: at, rows: [{ id: "a", name: "once", type: "", group: "Values" }, { id: "b", name: "every time", type: "", group: "Values" }] };
const zone = { id: "card-zone", name: "Zone", kind: "entity", position: at, rows: [{ id: "t", name: "type", type: "ZoneType", group: "Fields", fieldType: { kind: "enum", id: "card-type" } }] };
const drawing = (...cards: object[]) => ({ version: 1, wires: [], cards }) as never;
const base = () => { const r = withDiagram(structuredClone(turnOfTheCentury) as Bundle, drawing(zone, zoneType)); assert.ok(r.ok, JSON.stringify(r)); return r.bundle; };
const inputs = [{ id: "zone", name: "zone", type: "card-zone" }];
/** Loren's nine steps. */
const graph = (pick?: string): Graph => ({ nodes: [
  { id: "inputs", kind: "inputs", x: 0, y: 0, in: [] },
  { id: "list", kind: "enum", list: "zonetype", x: 10, y: 300, in: [] },
  { id: "pick", kind: "select", ...(pick ? { pick } : {}), x: 400, y: 300, in: [{ from: "list" }] },
  { id: "read", kind: "read", path: ["type"], x: 400, y: 0, in: [{ from: "inputs", port: "zone" }] },
  { id: "same", kind: "compare", op: "==", x: 800, y: 100, in: [{ from: "pick" }, { from: "read" }] },
  { id: "result", kind: "result", x: 1200, y: 100, in: [{ from: "same" }] },
] });
const saved = (b: Bundle) => { const r = withCondition(b, { name: "Goes off once", inputs, graph: graph("once"), examples: [] }); assert.ok(r.ok, JSON.stringify(r)); return r; };

test("an enum's selected value equals a property of the designer's own entity, and comes back as it was drawn", () => {
  const { bundle, id } = saved(base()), c = conditionsOf(bundle).find((x) => x.id === id)!;
  assert.equal((bundle as unknown as { formulas: Record<string, { expr: string }> }).formulas[`${id}(zone)`]!.expr, "compared_('==', 'once', zone.type)");
  assert.deepEqual(c.inputs[0]!.canvas, "Zone");
  assert.deepEqual(c.graph!.nodes.map((n) => [n.kind, n.x, n.y]).sort(), graph("once").nodes.map((n) => [n.kind, n.x, n.y]).sort());
  assert.equal(c.graph!.nodes.find((n) => n.kind === "enum")!.list, "zonetype");
  const answer = (type: string) => runConditionExample(bundle, id, { facts: { "zone.type": type }, expect: true }).got;
  assert.deepEqual([answer("once"), answer("every time")], [true, false]);
  assert.deepEqual(runConditionExample(bundle, id, { facts: {}, expect: true }).need!.choices, ["once", "every time"]);
  // Saved again as it came back, it's the same.
  const again = withCondition(bundle, { name: c.name, inputs, graph: c.graph as Graph, examples: [] }, id);
  assert.ok(again.ok);
  assert.deepEqual(conditionsOf(again.bundle).find((x) => x.id === id)!.graph, c.graph);
});

test("both sides are known to be the enum; an enum goes only to a Select, which needs a value it has", () => {
  const cx = contextOf(vocabularyOf(base()), inputs), said = (g: Graph) => graphProblems(g, cx).map((p) => p.text);
  assert.deepEqual([typeOf(graph("once"), { from: "pick" }, cx).type, typeOf(graph("once"), { from: "read" }, cx).type], ["zonetype", "zonetype"]);
  assert.deepEqual(said(graph("once")), []);
  assert.deepEqual(said(graph()), ["“Select”: choose which value."]);
  assert.match(said(graph("twice"))[0]!, /twice isn't one of ZoneType's values/);
  const raw = graph("once"); raw.nodes[4]!.in[0] = { from: "list" };
  assert.match(said(raw)[0]!, /takes .*, not every value of an enum/);
});

test("what a condition uses can't go from under it, and renaming its entity keeps it", () => {
  const { bundle } = saved(base());
  const tried = (...cards: object[]) => { const r = withDiagram(bundle, drawing(...cards)); return r.ok ? [] : r.problems; };
  assert.match(tried(zoneType).join(), /Zone is used by Goes off once/);
  assert.match(tried({ ...zone, rows: [] }).join(), /ZoneType is used by Goes off once/);
  assert.match(tried(zone, { ...zoneType, rows: zoneType.rows.slice(1) }).join(), /once/);
  const renamed = withDiagram(bundle, drawing({ ...zone, name: "Region" }, zoneType));
  assert.ok(renamed.ok);
  assert.equal(conditionsOf(renamed.bundle).find((c) => c.name === "Goes off once")!.inputs[0]!.canvas, "Region");
});

test("every comparison in the shipped conditions and filters opens as one of the six, with nothing written in it", () => {
  const nodes = [...conditionsOf(turnOfTheCentury), ...filtersOf(turnOfTheCentury)].flatMap((p) => { assert.ok(p.graph, p.id); return p.graph.nodes; });
  const all = nodes.filter((n) => n.kind === "compare");
  assert.ok(all.length > 5 && !nodes.some((n) => n.kind === "equals") && all.every((n) => comparisonOf(n.op) && n.in.every((x) => "from" in x)), JSON.stringify(all));
});

test("a move's strategy against the one chosen, the enum picked first: yes for it, no for the others", () => {
  const named = (all: string[]) => all.map((name, i) => ({ id: "v" + i, name, type: "", group: "Values" }));
  const strategy = { id: "card-strategy", name: "Move Strategy", kind: "enum", position: at, rows: named(["evade", "follow", "pursue"]) };
  const action = { id: "card-action", name: "Action", kind: "entity", position: at, rows: [] };
  const move = { id: "card-move", name: "Move", kind: "entity", position: at, kindOf: "card-action", rows: [{ id: "s", name: "strategy", type: "Move Strategy", group: "Fields", fieldType: { kind: "enum", id: "card-strategy" } }] };
  const made = withDiagram(structuredClone(turnOfTheCentury) as Bundle, drawing(strategy, action, move));
  assert.ok(made.ok, JSON.stringify(made));
  const drawn = graph("evade");
  drawn.nodes[1]!.list = Object.keys(contextOf(vocabularyOf(made.bundle), []).enums).find((id) => /strategy/i.test(id))!;
  drawn.nodes[3]!.path = ["strategy"];
  drawn.nodes[3]!.in = [{ from: "inputs", port: "move" }];
  const r = withCondition(made.bundle, { name: "Evades", inputs: [{ id: "move", name: "move", type: "card-move" }], graph: drawn, examples: [] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual(["evade", "follow", "pursue"].map((s) => runConditionExample(r.bundle, r.id, { facts: { "move.strategy": s }, expect: true }).got), [true, false, false]);
});

test("a Pick by value with an answer for each of an enum's values answers for each, and what's missing is otherwise", () => {
  const drawn: Graph = { nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "read", kind: "read", path: ["type"], x: 0, y: 0, in: [{ from: "inputs", port: "zone" }] },
    { id: "by", kind: "branch", cases: ["once", "every time"], x: 0, y: 0, in: [{ from: "read" }, { value: false }, { value: true }, { value: false }] }, { id: "result", kind: "result", x: 0, y: 0, in: [{ from: "by" }] }] };
  const r = withCondition(base(), { name: "By type", inputs, graph: drawn, examples: [] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual(["once", "every time"].map((v) => runConditionExample(r.bundle, r.id, { facts: { "zone.type": v }, expect: true }).got), [true, false]);
  assert.deepEqual(conditionsOf(r.bundle).find((c) => c.id === r.id)!.graph!.nodes.find((n) => n.kind === "branch")!.cases, ["once", "every time"]);
});

test("an If / else in a condition: a different check for two of an enum's values, read back as one node, and a value added later", () => {
  const ifElse = { id: "by", kind: "cases" as const, list: "zonetype", x: 9, y: 9, in: [{ from: "read" }] };
  const by = (port: string) => ({ from: "by", port }), n = (id: string, kind: "all" | "any" | "compare", ...of: Graph["nodes"][number]["in"]) => ({ id, kind, x: 0, y: 0, in: of, ...(kind === "compare" ? { op: ">" as const } : {}) });
  const ends = (...middle: Graph["nodes"]): Graph => ({ nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "read", kind: "read", path: ["type"], x: 0, y: 0, in: [{ from: "inputs", port: "zone" }] }, ifElse, ...middle] });
  const more = [...inputs, { id: "size", name: "size", type: "int" }], count = { from: "inputs", port: "size" };
  const drawn = ends({ id: "three", kind: "constant", value: 3, x: 0, y: 0, in: [] }, { id: "ten", kind: "constant", value: 10, x: 0, y: 0, in: [] }, n("few", "compare", { from: "three" }, count), n("many", "compare", count, { from: "ten" }), n("a", "all", by("=once"), { from: "few" }), n("b", "all", by("=every time"), { from: "many" }), n("or", "any", { from: "a" }, { from: "b" }), { id: "result", kind: "result", x: 0, y: 0, in: [{ from: "or" }] });
  const r = withCondition(base(), { name: "By type", inputs: more, graph: drawn, examples: [] });
  assert.ok(r.ok, JSON.stringify(r));
  const got = (b: Bundle, type: string | null, count: number): boolean | null => runConditionExample(b, r.id, { facts: { "zone.type": type, size: count }, expect: true }).got;
  assert.deepEqual([got(r.bundle, "once", 1), got(r.bundle, "once", 11), got(r.bundle, "every time", 1), got(r.bundle, "every time", 11), got(r.bundle, null, 11)], [true, false, false, true, false]);
  const back = conditionsOf(r.bundle).find((c) => c.id === r.id)!.graph!.nodes.filter((x) => x.kind === "cases");
  assert.deepEqual(back.map((x) => [x.list, x.in.length, x.x]), [["zonetype", 1, 9]]);
  const none = withCondition(base(), { name: "None", inputs, graph: ends({ id: "result", kind: "result", x: 0, y: 0, in: [by("else")] }), examples: [] });
  assert.ok(none.ok, JSON.stringify(none));
  const later = withDiagram(none.bundle, drawing(zone, { ...zoneType, rows: [...zoneType.rows, { ...zoneType.rows[0]!, id: "new", name: "twice" }] }));
  assert.ok(later.ok, JSON.stringify(later));
  assert.deepEqual([null, "once", "twice"].map((v) => runConditionExample(later.bundle, none.id, { facts: { "zone.type": v }, expect: true }).got), [true, false, false]);
});

test("an If / else with cases connected takes the first that's the same", () => {
  const nums = ["a", "b", "c"].map((id) => ({ id, name: id, type: "int" })), at = (port: string) => ({ from: "inputs", port });
  const graph = (port: string): Graph => ({ nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "by", kind: "cases", x: 0, y: 0, in: [at("a"), at("b"), at("c")] }, { id: "result", kind: "result", x: 0, y: 0, in: [{ from: "by", port }] }] });
  const got = ["=0", "=1", "else"].map((port): (boolean | null)[] => { const r = withCondition(base(), { name: "Which", inputs: nums, graph: graph(port), examples: [] }); assert.ok(r.ok, JSON.stringify(r)); return [[1, 1, 1], [1, 2, 1], [1, 2, 3]].map(([a, b, c]) => runConditionExample(r.bundle, r.id, { facts: { a: a!, b: b!, c: c! }, expect: true }).got); });
  assert.deepEqual(got, [[true, false, false], [false, true, false], [false, false, true]]);
  assert.equal(withCondition(base(), { name: "Gone", inputs: nums, graph: graph("=2"), examples: [] }).ok, false);
});

test("an enum's value a Pick by value answers can't be renamed or removed, and one drawn before that still answers the same", () => {
  const drawn: Graph = { nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "read", kind: "read", path: ["type"], x: 0, y: 0, in: [{ from: "inputs", port: "zone" }] },
    { id: "by", kind: "branch", cases: ["once"], x: 0, y: 0, in: [{ from: "read" }, { value: false }, { value: true }] }, { id: "result", kind: "result", x: 0, y: 0, in: [{ from: "by" }] }] };
  const r = withCondition(base(), { name: "By type", inputs, graph: drawn, examples: [] });
  assert.ok(r.ok, JSON.stringify(r));
  const [once, every] = zoneType.rows, redraw = (b: Bundle, ...rows: object[]): ReturnType<typeof withDiagram> => withDiagram(b, drawing(zone, { ...zoneType, rows }));
  for (const rows of [[{ ...once!, name: "one time" }, every!], [every!]]) { const x = redraw(r.bundle, ...rows); assert.ok(!x.ok); assert.match(x.problems.join(), /By type/); }
  assert.ok(redraw(r.bundle, once!, { ...every!, name: "always" }).ok, "one it doesn't answer can be");
  assert.deepEqual(conditionsOf(r.bundle).find((c) => c.id === r.id)!.graph!.nodes.map((n) => n.kind).sort(), ["branch", "inputs", "read", "result"]);
  const older = structuredClone(r.bundle) as unknown as { formulas: Record<string, { condition?: { enums?: unknown } }> };
  delete older.formulas[`${r.id}(zone)`]!.condition!.enums;
  for (const b of [r.bundle, older as unknown as Bundle]) assert.deepEqual(["once", "every time"].map((v): boolean | null => runConditionExample(b, r.id, { facts: { "zone.type": v }, expect: true }).got), [true, false]);
});
