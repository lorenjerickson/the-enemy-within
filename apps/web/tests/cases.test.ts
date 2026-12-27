import { test } from "node:test";
import assert from "node:assert/strict";
import { Diagram } from "@wanderlust/contracts/diagram";
import { addCase, casesOf, enumProblem, enumStep, IF_ELSE, removeCase } from "../lib/cases.ts";
import { type Card, compatible, entity, enumCard, prune, row, step, takenProblem } from "../lib/diagram.ts";
import { removalProblem } from "../lib/field-types.ts";

const to = (s: Card, t: Card, i = 0, o = 0) => ({ id: `${s.id}${o}${t.id}${i}`, source: s.id, sourceHandle: s.rows.filter((r) => r.group === "Outputs")[o].id, target: t.id, targetHandle: t.rows[i].id });

test("a case is added and taken away with its own answer, and the others keep what's connected to them", () => {
  const it = step(IF_ELSE, 0, 0), five = step("Constant", 0, 0), says = [1, 2, 3].map(() => step("Publish event", 0, 0));
  addCase(it); addCase(it);
  assert.deepEqual(it.rows.map((r) => r.name), ["value", "case 1", "case 2", "case 3", "then 1", "then 2", "then 3", "else"]);
  const doc: Diagram = { version: 1, cards: [it, five, ...says], wires: [0, 1, 2, 3].map((i) => to(five, it, i)).concat(says.map((s, i) => to(it, s, 0, i))) };
  prune(doc);
  assert.deepEqual(casesOf(it).cases.map((c) => c.is.type), ["Integer", "Integer", "Integer"]);
  const [first, second, third] = casesOf(it).cases;
  removeCase(it, second.is.id); prune(doc);
  assert.deepEqual(casesOf(it).cases, [first, third]);
  assert.deepEqual(it.rows.map((r) => r.name), ["value", "case 1", "case 2", "then 1", "then 2", "else"]);
  assert.deepEqual(doc.wires.filter((w) => w.source === it.id).map((w) => [w.sourceHandle, w.target]), [[first.then.id, says[0].id], [third.then.id, says[2].id]]);
  assert.equal(doc.wires.length, 5);
  assert.deepEqual(Diagram.parse(JSON.parse(JSON.stringify(doc))).cards[0].rows, it.rows, "as it was, saved and read again");
  removeCase(it, first.is.id); removeCase(it, third.is.id);
  assert.equal(casesOf(it).cases.length, 1, "the last one stays");
  assert.equal(Diagram.safeParse({ ...doc, wires: [], cards: [{ ...it, rows: it.rows.slice(0, 1) }] }).success, false);
});

test("the value and its cases are one kind of thing, and a yes or no can say when", () => {
  const it = step(IF_ELSE, 0, 0), five = step("Constant", 0, 0), cat = entity("Cat", 0, 0), tom = { ...entity("Tom", 0, 0), kindOf: cat.id };
  const doc: Diagram = { version: 1, cards: [it, five, cat, tom], wires: [to(five, it, 1)] };
  prune(doc);
  assert.equal(it.rows[0].type, "Integer", "known before the value is connected");
  const out = (type: string) => row("Outputs", "x", type);
  assert.match(takenProblem(doc, out("Text"), it, it.rows[0])!, /Integer and Text differ/);
  assert.match(takenProblem(doc, out("Signal"), it, it.rows[0])!, /Connect a value/);
  assert.equal(takenProblem(doc, out("Text"), it, it.rows[1]), undefined, "the only thing connected can be swapped");
  five.rows[0].type = "Cat";
  assert.equal(takenProblem(doc, out("Tom"), it, it.rows[0]), undefined);
  assert.deepEqual([compatible("Boolean", "Signal"), compatible("Integer", "Signal"), compatible("Signal", "Boolean")], [true, false, false]);
});

test("an enum on a rule goes to a Select, whose value goes when the enum does and follows its new name", () => {
  const list = enumCard("Mood", 0, 0), other = enumCard("Sky", 0, 0), pick = step("Select", 0, 0);
  list.rows = ["calm", "cross"].map((v) => row("Values", v)); other.rows = [row("Values", "clear")];
  const a = enumStep(list, step("Enum", 0, 0)), b = enumStep(other, step("Enum", 0, 0)), it = step(IF_ELSE, 0, 0);
  const doc: Diagram = { version: 1, cards: [list, other, a, b, pick, it], wires: [to(a, pick), to(pick, it, 1)] };
  pick.pick = list.rows[1].id; list.name = "Temper";
  prune(doc);
  assert.deepEqual([a.name, pick.rows[1].type, it.rows[1].type, pick.pick], ["Temper", "Temper", "Temper", list.rows[1].id]);
  assert.equal(Diagram.parse(JSON.parse(JSON.stringify(doc))).cards[4].pick, list.rows[1].id);
  assert.match(removalProblem(doc, list)!, /on a rule/);
  doc.wires[0] = to(b, pick); prune(doc);
  assert.deepEqual([pick.pick, pick.rows[1].type], [undefined, "Sky"]);
  assert.match(enumProblem(a, it)!, /Connect it to a Select/);
  assert.match(enumProblem(it, pick)!, /Connect an enum/);
  assert.equal(enumProblem(a, pick), undefined);
});

test("an enum connected to the value gives an output for each of its values, which follow the enum", () => {
  const list = enumCard("Mood", 0, 0), sky = enumCard("Sky", 0, 0), it = step(IF_ELSE, 0, 0), says = [0, 1].map(() => step("Publish event", 0, 0));
  list.rows = ["calm", "cross"].map((v) => row("Values", v)); sky.rows = [row("Values", "clear")];
  const gives = (type: string) => { const c = step("Position of", 0, 0); c.rows[1].type = type; return c; };
  const mood = gives("Mood"), weather = gives("Sky"), count = gives("Integer");
  const doc: Diagram = { version: 1, cards: [list, sky, mood, weather, count, it, ...says], wires: [to(mood, it)] };
  const outs = () => { prune(doc); assert.equal(Diagram.safeParse(doc).success, true); return it.rows.filter((r) => r.group === "Outputs").map((r) => r.name); };
  assert.deepEqual(outs(), ["calm", "cross", "else"]);
  doc.wires.push(to(it, says[0], 0, 1), to(it, says[1], 0, 2));
  const went = () => doc.wires.filter((w) => w.source === it.id).map((w) => it.rows.find((r) => r.id === w.sourceHandle)!.name);
  list.rows[1].name = "furious"; list.rows.unshift(row("Values", "sad"));
  assert.deepEqual([outs(), went()], [["sad", "calm", "furious", "else"], ["furious", "else"]]);
  const wire = doc.wires.shift()!;
  assert.deepEqual([outs().length, went()], [4, ["furious", "else"]], "kept while nothing is connected");
  doc.wires.unshift({ ...wire, source: weather.id, sourceHandle: weather.rows[1].id });
  assert.deepEqual([outs(), went()], [["clear", "else"], ["else"]]);
  doc.wires[0] = to(count, it);
  assert.deepEqual([outs(), went(), it.rows[1].name, it.rows[1].type], [["then 1", "else"], ["else"], "case 1", "Integer"]);

  // Cases connected by hand stay as they are.
  const pick = step("Select", 0, 0), all = enumStep(list, step("Enum", 0, 0));
  pick.pick = list.rows[0].id; doc.cards.push(pick, all);
  doc.wires = [to(all, pick), to(pick, it, 1), to(mood, it), to(it, says[0])];
  assert.deepEqual([outs(), went()], [["then 1", "else"], ["then 1"]]);
});
