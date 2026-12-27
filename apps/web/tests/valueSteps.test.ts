import { test } from "node:test";
import assert from "node:assert/strict";
import { KINDS as GRAPH_KINDS } from "@wanderlust/engine/system/condition-graph";
import { vocabularyOf } from "@wanderlust/engine/system/conditions";
import { offers } from "../lib/condition-graph.ts";
import { cardPresentation, entity, enumCard, prune, row, shapes, step, takenProblem, type Card } from "../lib/diagram.ts";
import { RULE_ONLY, VALUE_NODES } from "../lib/value-nodes.ts";
import { addPick, ownCases, removePick } from "../lib/value-steps.ts";
import type { Diagram } from "@wanderlust/contracts";
import { ruleOffers } from "../lib/rule-offers.ts";

const bare = { formulas: {}, lists: {}, kinds: {}, events: {}, rules: [], system: {} } as never;
const none = { conditions: [], filters: [], formulas: [] } as never;
const wire = (d: Diagram, s: Card, out: number, t: Card, input: number) => { const outs = s.rows.filter((r) => r.group === "Outputs"), ins = t.rows.filter((r) => r.group === "Inputs"); d.wires.push({ id: crypto.randomUUID(), source: s.id, sourceHandle: outs[out].id, target: t.id, targetHandle: ins[input].id }); prune(d); };
const gives = (type: string): Card => ({ ...entity("From", 0, 0, [row("Outputs", "it", type)]), kind: "step", operation: "Handler" });

test("Look up is in a rule's list, by what it's called or what it's for", () => {
  for (const q of ["look", "map", "key"]) assert.ok(ruleOffers(none, [], q).some(([, l]) => l.some((o) => o.label === "Look up")), q);
});
test("Look up shows the map connected to it, the keys it looks for and what it gives, and takes nothing else", () => {
  const color = { ...enumCard("Color", 0, 0), rows: [row("Values", "red", "")] }, map = gives("Map of Color to Integer"), it = step("Look up", 0, 0), list = gives("Color"), num = gives("Integer"), d: Diagram = { version: 1, cards: [color, map, it, list, num], wires: [] };
  const [a, b] = it.rows;
  assert.equal(takenProblem(d, num.rows[0], it, a), "Look up takes a map, not Integer.");
  assert.equal(takenProblem(d, map.rows[0], it, a), undefined);
  wire(d, map, 0, it, 0);
  assert.deepEqual(it.rows.map((r) => r.type), ["Map of Color to Integer", "Color", "Integer"]);
  assert.match(takenProblem(d, num.rows[0], it, b)!, /not Integer/);
  assert.equal(takenProblem(d, list.rows[0], it, b), undefined);
  d.wires = []; prune(d);
  assert.deepEqual(it.rows.map((r) => r.type), ["Any", "Any", "Any"]);
});

test("every value block is offered on all four canvases by one name, or says why it isn't", () => {
  const words = vocabularyOf(bare) as never, graph = offers(words).flatMap(([, l]) => l), rule = ruleOffers(none, [], "").flatMap(([, l]) => l);
  for (const v of VALUE_NODES) {
    const both = graph.some((o) => o.label === v.title) && rule.some((o) => o.label === v.title);
    assert.ok(both !== !!v.why, `${v.title}: ${v.why ? "it's on all four, so it needs no reason" : "it's missing from a canvas, with no reason why"}`);
  }
  // Nothing either side can draw is missing from the list.
  const kinds = new Set(VALUE_NODES.flatMap((v) => (v.graph && !("block" in v.graph) ? [v.graph.kind] : [])));
  assert.deepEqual(GRAPH_KINDS.filter((k) => !kinds.has(k)), ["inputs", "result", "equals", "enum", "call"], "the ends of a graph, an older Equal to, an enum by its own name, and a block by its own");
  assert.deepEqual(graph.filter((o) => !VALUE_NODES.some((v) => v.title === o.label)), []);
  const steps = new Set([...VALUE_NODES.flatMap((v) => v.rule?.step ?? []), ...Object.keys(RULE_ONLY)]);
  assert.deepEqual(Object.keys(shapes).filter((op) => !steps.has(op)), ["Condition", "Effect", "Enum"], "what stands for one of the system's own");
  assert.deepEqual([...steps].filter((op) => !Object.hasOwn(shapes, op)), []);
});
test("each block has the same name in every list and on its canvas, and is found by the name it had", () => {
  const words = vocabularyOf(bare) as never, found = (q: string) => [offers(words, undefined, q), ruleOffers(none, [], q)].map((all) => all.flatMap(([, l]) => l.map((o) => o.label as string)));
  for (const q of ["look", "map", "key"]) for (const list of found(q)) assert.ok(list.includes("Look up"), q);
  for (const [q, is] of [["calculate", "Subtract"], ["join lists", "Combine lists"], ["filter", "First match"], ["not", "None of"]]) for (const list of found(q)) if (q !== "filter") assert.ok(list.includes(is), q);
  for (const o of ruleOffers(none, []).flatMap(([, l]) => l)) if (o.step && !["Mutation", "Filter one, inside a For each"].includes(o.label)) assert.equal(cardPresentation({ ...step(o.step, 0, 0), ...(o.math ? { math: o.math } : {}) }).title, o.label);
});

const doc = (...cards: Card[]): Diagram => ({ version: 1, cards, wires: [] });
const ins = (c: Card) => c.rows.filter((r) => r.group === "Inputs").map((r) => r.name + ":" + r.type), outs = (c: Card) => c.rows.filter((r) => r.group === "Outputs").map((r) => r.name + ":" + r.type);

test("All of always has room for one more test, and closes up when one goes", () => {
  const it = step("All of", 0, 0), yes = [gives("Boolean"), gives("Boolean"), gives("Boolean")], d = doc(it, ...yes);
  yes.forEach((y, i) => wire(d, y, 0, it, i));
  const last = it.rows[2].id;
  assert.deepEqual(ins(it), ["test 1:Boolean", "test 2:Boolean", "test 3:Boolean", "test 4:Boolean"]);
  d.wires = d.wires.filter((w) => w.source !== yes[1].id); prune(d);
  assert.deepEqual([ins(it).length, it.rows[1].id, d.wires.length], [3, last, 2]);
  assert.equal(takenProblem(d, gives("Integer").rows[0], it, it.rows[2]), "All of takes a yes or no, not Integer.");
});
test("Pick by value has an answer for each of an enum's values, one for yes, or cases of its own", () => {
  const color = { ...enumCard("Color", 0, 0), rows: ["red", "blue"].map((v) => row("Values", v, "")) }, it = step("Pick by value", 0, 0), c = gives("Color"), n = gives("Integer"), b = gives("Boolean"), text = gives("Text"), d = doc(color, it, c, n, b, text);
  assert.deepEqual(ins(it).map((x) => x.split(":")[0]), ["value", "otherwise", "when yes"]);
  wire(d, c, 0, it, 0); wire(d, n, 0, it, 1); wire(d, n, 0, it, 2);
  assert.deepEqual([ins(it), outs(it)], [["value:Color", "otherwise:Integer", "when red:Integer", "when blue:Integer"], ["value:Integer"]]);
  assert.match(takenProblem(d, text.rows[0], it, it.rows[3])!, /gives one type/);
  color.rows.push(row("Values", "green", "")); prune(d);
  assert.deepEqual([ins(it).length, d.wires.length], [5, 3], "a new value has an answer too, and the rest stay connected");
  d.wires = d.wires.filter((w) => w.source !== c.id); wire(d, n, 0, it, 0);
  assert.deepEqual(ins(it).map((x) => x.split(":")[0]), ["value", "otherwise", "case 1", "when case 1"]);
  addPick(it); prune(d);
  assert.deepEqual([ins(it).at(-1)!.split(":")[0], ownCases(it).length], ["when case 2", 2]);
  removePick(it, ownCases(it)[0]); prune(d);
  assert.equal(ownCases(it).length, 1);
  d.wires = d.wires.filter((w) => w.targetHandle !== it.rows[0].id); wire(d, b, 0, it, 0);
  assert.deepEqual(ins(it).map((x) => x.split(":")[0]), ["value", "otherwise", "when yes"]);
});
test("Use a default gives what either is, and what ends a For each takes only its current", () => {
  const cat = entity("Cat", 0, 0), tom = { ...entity("Tom", 0, 0), kindOf: cat.id }, it = step("Use a default", 0, 0), a = gives("Tom"), b = gives("Cat"), loop = step("For each", 0, 0), list = gives("Cat[]"), first = step("First match", 0, 0), d = doc(cat, tom, it, a, b, loop, list, first);
  wire(d, a, 0, it, 0); wire(d, b, 0, it, 1);
  assert.deepEqual(outs(it), ["value:Cat"]);
  assert.match(takenProblem(d, gives("Integer").rows[0], it, it.rows[0])!, /same type/);
  wire(d, list, 0, loop, 0);
  assert.equal(takenProblem(d, b.rows[0], first, first.rows[0]), "Connect a For each’s current to item.");
  assert.equal(takenProblem(d, loop.rows[1], first, first.rows[0]), undefined);
  wire(d, loop, 0, first, 0);
  assert.deepEqual(outs(first), ["match:Cat"]);
});
