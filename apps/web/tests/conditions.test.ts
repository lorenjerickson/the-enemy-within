import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConditionDraft, Diagram, SaveDiagram, type ConditionView } from "@wanderlust/contracts";
import { PieceList } from "../components/PieceList.tsx";
import { draftOf, inputId } from "../lib/condition-graph.ts";
import { conditionConnection } from "../lib/conditions.ts";
import { cardPresentation, conditionCard, prune, row, step } from "../lib/diagram.ts";
import { editableDiagram } from "../lib/properties.ts";

const view = (id: string, name: string, inputs: [string, string, string][], usedBy: string[] = []): ConditionView => ({ id, name, inputs: inputs.map(([id, type, canvas]) => ({ id, name: id, type, canvas })),
  graph: null, rows: [{ depth: 0, text: "a long test" }], platform: false, usedBy, examples: [] });
const sees = view("canSee", "Can see", [["viewer", "creature", "Creature"], ["target", "creature", "Creature"]]);

test("a condition is one block: its inputs and a result, whatever its test holds, through a save and an edit", () => {
  const card = conditionCard(sees, 10, 20), doc = { version: 1 as const, cards: [card], wires: [] };
  assert.deepEqual(card.rows.map((r) => [r.group, r.name, r.type]), [["Inputs", "viewer", "Creature"], ["Inputs", "target", "Creature"], ["Outputs", "result", "Boolean"], ["Outputs", "false", "Boolean"]]);
  assert.deepEqual(cardPresentation(card).slots, { Inputs: 2, Outputs: 2 });
  const saved = JSON.parse(JSON.stringify(SaveDiagram.parse({ diagram: doc, revision: 1 }).diagram));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(doc)));
  const edited = editableDiagram(Diagram.parse(saved));
  prune(edited);
  assert.deepEqual(JSON.parse(JSON.stringify(edited)), saved);
  card.rows[2].type = "Number";
  assert.equal(Diagram.safeParse(doc).success, false);
});

test("a condition's result feeds a Filter's test, and only a matching type feeds its inputs", () => {
  const card = conditionCard(sees, 0, 0), [viewer, target, result] = card.rows;
  const each = step("For each", 0, 0), other = step("For each", 0, 0);
  const current = row("Outputs", "current", "Creature");
  assert.equal(conditionConnection(each, current, card, viewer), true);
  assert.equal(conditionConnection(other, { ...current, type: "Number" }, card, target), false);
  const filter = { ...step("Filter", 0, 0), filterBy: "item" as const, rows: [row("Inputs", "item", "Creature"), row("Inputs", "condition", "Boolean"), row("Outputs", "passed", "Creature")] };
  assert.equal(conditionConnection(card, result, filter, filter.rows[1]), true);
  assert.equal(conditionConnection(card, result, filter, filter.rows[0]), false);
});

test("under the rules, every condition is listed by name with what uses it, and one search covers all three kinds", () => {
  const system = { conditions: [view("b", "Zebra", []), { ...sees, usedBy: ["the rule search"] }], filters: [], formulas: [] };
  const list = (query: string) => renderToStaticMarkup(createElement(PieceList, { doc: { version: 1, cards: [], wires: [] }, system, query, open: () => {} })), html = list("");
  assert.ok(html.indexOf("Can see") < html.indexOf("Zebra"));
  assert.match(html, /New condition.*Used by the rule search.*Not used yet.*New filter.*New formula/s);
  assert.match(list("zeb"), /Zebra/);
  assert.doesNotMatch(list("zeb"), /Can see|New|Filters/);
});

test("a new condition starts as a graph the form can send", () => {
  assert.ok(ConditionDraft.safeParse(draftOf()).success);
  assert.equal(inputId("The 2nd area", []), "the2ndArea");
  assert.equal(inputId("creature", ["creature"]), "creature2");
});
