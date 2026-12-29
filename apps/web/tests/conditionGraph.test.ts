import assert from "node:assert/strict";
import { test } from "node:test";
import { ConditionDraft } from "@wanderlust/contracts";
import { graphProblems } from "@wanderlust/engine/system/condition-graph";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { conditionsOf, vocabularyOf } from "@wanderlust/engine/system/conditions";
import { filtersOf } from "@wanderlust/engine/system/filters";
import { addCase, addNode, draftOf, connect, contextFor, letGo, loopsOf, needsBoth, offers, removeCase, removeInput, removeNode, setIn, setInclusive, settled, shownNode, wiresOf, type Graph } from "../lib/condition-graph.ts";

const words = vocabularyOf(turnOfTheCentury), cx = contextFor(words, [{ id: "creature", name: "creature", type: "creature" }]);
const pick = (label: string) => offers(words).flatMap(([, l]) => l).find((o) => o.label === label)!;
const wired = (g: Graph, ...w: [string, string, string, number]) => { const r = connect(g, cx, ...w); assert.ok("graph" in r, JSON.stringify(r)); return r.graph; };

test("a condition is built from nodes: added, wired, and only finished once every path ends in yes or no", () => {
  let g = draftOf().graph as Graph, each: string, down: string, end: string, all: string;
  ({ graph: g, id: all } = addNode(g, pick("Everyone on the map"), { x: 1, y: 1 }));
  ({ graph: g, id: each } = addNode(g, pick("For each"), { x: 2, y: 2 }));
  ({ graph: g, id: down } = addNode(g, pick("Is down"), { x: 3, y: 3 }));
  ({ graph: g, id: end } = addNode(g, pick("At least one item"), { x: 4, y: 4 }));
  assert.ok(graphProblems(g, cx).length);
  assert.match((connect(g, cx, "inputs", "creature", each, 0) as { problem: string }).problem, /Creature cannot feed List\./);
  assert.match((connect(g, cx, all, "out", end, 0) as { problem: string }).problem, /For each’s current/);
  g = wired(g, all, "out", each, 0);
  g = wired(g, each, "out", down, 0);
  g = wired(g, each, "out", end, 0);
  g = wired(g, down, "out", end, 1);
  assert.match((connect(g, cx, down, "out", each, 0) as { problem: string }).problem, /in a circle/);
  g = wired(g, end, "out", "result", 0);
  assert.deepEqual(graphProblems(g, cx), []);
  assert.ok(ConditionDraft.safeParse({ ...draftOf(), graph: g }).success);
  assert.deepEqual(loopsOf(g, cx).map((l) => [l.label, [...l.members].sort()]), [["For each creature", [down, end].sort()]]);
  assert.equal(shownNode(g, g.nodes.find((n) => n.id === each)!, cx).outputs[0]!.type, "Creature");
  assert.deepEqual(graphProblems(removeNode(g, down), cx).map((p) => p.node), [end]);
});

test("a node that takes any number grows and shrinks; taking an input away lets go of what it fed", () => {
  let g = draftOf().graph as Graph, any: string, one: string;
  ({ graph: g, id: any } = addNode(g, pick("At least one of"), { x: 0, y: 9 }));
  ({ graph: g, id: one } = addNode(g, pick("Is down"), { x: 0, y: 5 }));
  g = wired(g, "inputs", "creature", one, 0);
  g = wired(g, one, "out", any, 0);
  g = setIn(g, any, 1, { value: false });
  assert.deepEqual(shownNode(g, g.nodes.find((n) => n.id === any)!, cx).inputs.map((i) => [i.name, i.value]), [["test 1", undefined], ["test 2", "no"]]);
  assert.equal(letGo(g, any, 0).nodes.find((n) => n.id === any)!.in.length, 1);
  assert.deepEqual(wiresOf(removeInput(g, "creature")).map((w) => w.source), [one]);
});

test("the panel offers what Loren's list and the ten conditions need, never the condition itself or anything that rolls dice", () => {
  const groups = offers(words, "isDown"), all = groups.flatMap(([, l]) => l);
  assert.deepEqual(groups.map(([g]) => g), ["Combine", "Compare", "Branch", "Math", "Values", "Collections", "Enums", "From the map", "Conditions", "Filters", "System formulae"]);
  assert.ok(!all.some((o) => o.key === "isDown" || o.key === "boosts"));
  assert.deepEqual(offers(words, undefined, "divide").flatMap(([, l]) => l.map((o) => o.label)), ["Divide"]);
  const kinds = new Set(all.map((o) => o.node.kind)), fns = new Set(all.map((o) => o.node.fn));
  for (const c of [...conditionsOf(turnOfTheCentury), ...filtersOf(turnOfTheCentury)]) for (const n of c.graph!.nodes) if (!["inputs", "result"].includes(n.kind)) assert.ok(kinds.has(n.kind) && (!n.fn || fns.has(n.fn) || n.fn === "isDown"), `${c.id}: ${n.kind} ${n.fn ?? ""}`);
});

test("a filter is built from the same nodes, and only finished once it gives its matches or the first", () => {
  const of = contextFor(words, [{ id: "creature", name: "creature", type: "creature" }], undefined, "filter");
  for (const [closer, type] of [["Filter", "List of Creature"], ["First match", "Creature"]]) {
    let g = draftOf().graph as Graph, all: string, each: string, down: string, end: string;
    ({ graph: g, id: all } = addNode(g, pick("Everyone on the map"), { x: 1, y: 1 }));
    ({ graph: g, id: each } = addNode(g, pick("For each"), { x: 2, y: 2 }));
    ({ graph: g, id: down } = addNode(g, pick("Is down"), { x: 3, y: 3 }));
    ({ graph: g, id: end } = addNode(g, pick(closer!), { x: 4, y: 4 }));
    for (const w of [[all, each, 0], [each, down, 0], [each, end, 0], [down, end, 1]] as const) { const r = connect(g, of, w[0], "out", w[1], w[2]); assert.ok("graph" in r); g = r.graph; }
    const wrong = connect(g, of, down, "out", "result", 0), right = connect(g, of, end, "out", "result", 0);
    assert.ok("graph" in wrong && "graph" in right);
    assert.match(graphProblems(wrong.graph, of).map((p) => p.text).join(), /Every path must end in matches/);
    assert.deepEqual(graphProblems(right.graph, of), []);
    assert.equal(shownNode(right.graph, right.graph.nodes.find((n) => n.id === "result")!, of).inputs[0]!.type, type);
  }
});

test("an input shows the type of what's wired to it, all the way down, and goes back when it's let go", () => {
  let g = draftOf().graph as Graph, list: string, pickOne: string, same: string;
  assert.deepEqual(draftOf().inputs, []);
  ({ graph: g, id: list } = addNode(g, pick("Damage types"), { x: 1, y: 1 }));
  ({ graph: g, id: pickOne } = addNode(g, pick("Select"), { x: 2, y: 2 }));
  ({ graph: g, id: same } = addNode(g, pick("Equal to"), { x: 3, y: 3 }));
  const type = (id: string) => shownNode(g, g.nodes.find((n) => n.id === id)!, cx).inputs[0]!.type;
  assert.match((connect(g, cx, list, "out", same, 0) as { problem: string }).problem, /Connect Damage types to a Select/);
  assert.match((connect(g, cx, "inputs", "creature", pickOne, 0) as { problem: string }).problem, /Select takes an enum/);
  assert.equal(type(same), "");
  g = wired(g, list, "out", pickOne, 0);
  g = wired(g, pickOne, "out", same, 0);
  assert.deepEqual([type(pickOne), type(same)], ["Damage types", "Damage types"]);
  g = letGo(g, same, 0);
  assert.equal(type(same), "");
});

test("a Select's value goes when its enum does, and stays when the same enum is wired again", () => {
  const cx = { inputs: [], names: {}, paths: {}, kinds: {}, enums: { strategy: ["evade", "follow"], weather: ["rain"] }, block: () => undefined, gives: "yesno" } as unknown as Parameters<typeof connect>[1];
  const list = (id: string, list: string) => ({ id, kind: "enum" as const, list, x: 0, y: 0, in: [] });
  const g: Graph = { nodes: [list("a", "strategy"), list("same", "strategy"), list("other", "weather"), { id: "s", kind: "select" as const, pick: "evade", x: 0, y: 0, in: [{ from: "a" }] }] };
  const pick = (x: Graph) => x.nodes.find((n) => n.id === "s")!.pick;
  const wire = (from: string) => { const r = connect(g, cx, from, "out", "s", 0); assert.ok("graph" in r, JSON.stringify(r)); return pick(r.graph); };
  assert.equal(wire("same"), "evade");
  assert.equal(wire("other"), undefined);
  assert.equal(pick(letGo(g, "s", 0)), undefined);
  assert.equal(pick(removeNode(g, "a")), undefined);
  assert.equal(pick(removeNode(g, "other")), "evade");
});

test("a Pick by value on an enum has an answer for each of its values, and one with cases already connected stays as it is", () => {
  const cx = { inputs: [{ id: "how", name: "how", type: "gait" }, { id: "sky", name: "sky", type: "weather" }, { id: "n", name: "n", type: "int" }], names: {}, paths: {}, kinds: {}, enums: { gait: ["walk", "run"], weather: ["rain"] }, block: () => undefined, gives: "value" } as unknown as Parameters<typeof connect>[1];
  const made = addNode({ nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }] }, pick("Pick by value"), { x: 0, y: 0 });
  const wire = (g: Graph, port: string, to = 0) => { const r = connect(g, cx, "inputs", port, made.id, to); assert.ok("graph" in r, JSON.stringify(r)); return r.graph; };
  const branch = (g: Graph) => g.nodes.find((n) => n.id === made.id)!, on = wire(made.graph, "how");
  assert.deepEqual([branch(on).cases, branch(on).in.length, shownNode(on, branch(on), cx).inputs.map((i) => i.name)], [["walk", "run"], 4, ["value", "otherwise", "when walk", "when run"]]);
  assert.deepEqual(branch(wire(on, "sky")).cases, ["rain"]);
  assert.deepEqual(branch(wire(made.graph, "n")).cases, [true], "anything else is as it was");
  assert.deepEqual(branch(wire(wire(on, "n", 2), "sky")).cases, ["walk", "run"]);
});

test("an If / else follows the enum connected to its value, on this canvas as on rules", () => {
  const cx = { inputs: [{ id: "how", name: "how", type: "gait" }, { id: "sky", name: "sky", type: "weather" }, { id: "n", name: "n", type: "int" }], names: {}, paths: {}, kinds: {}, enums: { gait: ["walk", "run"], weather: ["rain"] }, block: () => undefined, gives: "yesno" } as unknown as Parameters<typeof connect>[1];
  const made = addNode({ nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "all", kind: "all", x: 0, y: 0, in: [] }] }, pick("If / else"), { x: 0, y: 0 }), id = made.id;
  const join = (g: Graph, from: string, port: string, to: string, i: number) => { const r = connect(g, cx, from, port, to, i); assert.ok("graph" in r, JSON.stringify(r)); return settled(r.graph, cx); };
  const outs = (g: Graph) => shownNode(g, g.nodes.find((n) => n.id === id)!, cx).outputs.map((o) => o.name), fed = (g: Graph) => wiresOf(g).filter((w) => w.source === id).map((w) => w.sourceHandle);
  let g = join(made.graph, "inputs", "how", id, 0);
  assert.deepEqual(outs(g), ["walk", "run", "else"]);
  g = join(join(g, id, "=run", "all", 0), id, "else", "all", 1);
  assert.deepEqual([outs(letGo(g, id, 0)).length, fed(settled(letGo(g, id, 0), cx))], [3, ["=run", "else"]]);
  assert.deepEqual([outs(join(g, "inputs", "sky", id, 0)), fed(join(g, "inputs", "sky", id, 0))], [["rain", "else"], ["else"]]);
  assert.deepEqual([outs(join(g, "inputs", "n", id, 0)), fed(join(g, "inputs", "n", id, 0))], [["then 1", "else"], ["else"]]);
  let h = addCase(addCase(join(made.graph, "inputs", "n", id, 0), id), id);
  h = join(join(h, id, "=0", "all", 0), id, "=2", "all", 1);
  assert.deepEqual([outs(removeCase(h, id, 1)), fed(removeCase(h, id, 1))], [["then 1", "then 2", "else"], ["=0", "=1"]]);
  assert.deepEqual(offers(words, undefined, "branch").flatMap(([, l]) => l.map((o) => o.label)).filter((l) => l === "If / else"), ["If / else"]);
});

test("looking for a map or a key finds Look up", () => {
  for (const q of ["map", "key"]) assert.ok(offers(words, undefined, q).some(([, l]) => l.some((o) => o.label === "Look up")), q);
});

test("Is set and Use a default are both found by set, and Is set has the value and whether there is one", () => {
  const found = (q: string) => offers(words, undefined, q).flatMap(([, l]) => l.map((o) => o.label));
  assert.deepEqual([["Is set", "Use a default"].every((l) => found("set").includes(l)), found("not set"), found("default")], [true, ["Use a default"], ["Use a default"]]);
  const made = addNode({ nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }] }, pick("Is set"), { x: 0, y: 0 });
  assert.deepEqual(shownNode(made.graph, made.graph.nodes[1]!, cx).outputs.map((o) => [o.name, o.type]), [["value", "Any"], ["true", "Yes or no"], ["false", "Yes or no"]]);
});

test("Constant is found by its name, number and value, and gives the kind that's typed", () => {
  for (const q of ["constant", "number", "value"]) assert.ok(offers(words, undefined, q).some(([, l]) => l.some((o) => o.label === "Constant")), q);
  const gives = (more: object) => { const g = { nodes: [{ id: "c", kind: "constant", x: 0, y: 0, in: [], ...more }] } as unknown as Graph; return shownNode(g, g.nodes[0]!, cx).outputs[0]!.type; };
  assert.deepEqual([gives({ value: 0 }), gives({ value: "1d6" }), gives({ value: "1d6", words: true }), gives({ value: true })], ["Number", "Dice formula", "Text", "Yes or no"]);
});

test("the six comparisons are found by what they're called, and Compare is gone; operands come only from wires and are passed on", () => {
  const found = (q: string) => offers(words, undefined, q).flatMap(([, l]) => l.map((o) => o.label)), six = ["Greater than", "Less than", "Equal to", "Not equal to", "In", "Not in"];
  assert.deepEqual([found("compare"), found("equals"), found(">"), found("more than")], [six, ["Equal to", "Not equal to"], ["Greater than"], ["Greater than"]]);
  let g = draftOf().graph as Graph, one: string, two: string, zero: string, yes: string;
  ({ graph: g, id: zero } = addNode(g, pick("Constant"), { x: 0, y: 0 }));
  ({ graph: g, id: yes } = addNode(g, pick("Is down"), { x: 0, y: 0 }));
  ({ graph: g, id: one } = addNode(g, pick("Greater than"), { x: 0, y: 0 }));
  ({ graph: g, id: two } = addNode(g, pick("Equal to"), { x: 0, y: 0 }));
  g = wired(g, zero, "out", one, 1);
  g = wired(g, one, "second", two, 0);
  const shown = (id: string) => shownNode(g, g.nodes.find((n) => n.id === id)!, cx);
  assert.deepEqual(shown(two).inputs.map((i) => i.type), ["Number", "Number"], "the other side takes its type");
  assert.deepEqual(shown(one).outputs.map((o) => [o.id, o.name, o.type]), [["out", "true", "Yes or no"], ["false", "false", "Yes or no"], ["first", "first", "Number"], ["second", "second", "Number"]]);
  assert.match((connect(g, cx, yes, "out", one, 0) as { problem: string }).problem, /Yes or no cannot feed Number/);
  assert.match((connect(g, cx, yes, "out", two, 1) as { problem: string }).problem, /two of the same type/);
  assert.equal(shown(one).detail, "");
  let old = { nodes: g.nodes.map((n) => (n.id === two ? { ...n, neither: true } : n)) } as Graph;
  const said = () => shownNode(old, old.nodes.find((n) => n.id === two)!, cx).detail, before = said();
  old = needsBoth(old, two);
  assert.deepEqual([before, said()], ["also yes when neither is set", ""]);
  g = setInclusive(g, one, true);
  assert.deepEqual([g.nodes.find((n) => n.id === one)!.op, shown(one).detail], [">=", "or equal to"]);
});
