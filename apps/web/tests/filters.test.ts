import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Diagram, FilterDraft, SaveDiagram, type FilterView } from "@wanderlust/contracts";
import { PieceList } from "../components/PieceList.tsx";
import { callOf, filterDraftOf } from "../lib/condition-test.ts";
import { conditionConnection } from "../lib/conditions.ts";
import { cardPresentation, example, filterCard, prune, row, step, uid } from "../lib/diagram.ts";
import { editableDiagram } from "../lib/properties.ts";

const enemies: FilterView = { id: "enemies", name: "Enemies", inputs: [{ id: "c", name: "creature", type: "creature", canvas: "Creature" }], output: { name: "matches", type: "Creature[]" }, item: "x", first: false, list: null, test: null, rows: [], usedBy: [], examples: [] };

test("a filter is one block whose matches feed For each, through a save and an edit", () => {
  const card = filterCard(enemies, 0, 0), loop = step("For each", 400, 0), each = step("Filter", 800, 0);
  assert.deepEqual(cardPresentation(card), { title: "Filter list", detail: "Enemies", slots: { Inputs: 1, Outputs: 1 } });
  assert.notEqual(cardPresentation(each).title, "Filter list");
  assert.equal(conditionConnection(card, card.rows[1], loop, loop.rows[0]), true);
  assert.equal(conditionConnection(card, card.rows[1], each, each.rows[0]), false);
  assert.equal(conditionConnection(loop, row("Outputs", "current", "Area"), card, card.rows[0]), false);
  const doc: Diagram = { version: 1, cards: [card, loop], wires: [{ id: uid(), source: card.id, sourceHandle: card.rows[1].id, target: loop.id, targetHandle: loop.rows[0].id }] };
  prune(doc);
  assert.equal(loop.rows[1].type, "Creature");
  const saved = JSON.parse(JSON.stringify(SaveDiagram.parse({ diagram: doc, revision: 1 }).diagram)), edited = editableDiagram(Diagram.parse(saved));
  prune(edited);
  assert.deepEqual(JSON.parse(JSON.stringify(edited)), saved);
  card.rows[1].name = "match";
  assert.equal(Diagram.safeParse(doc).success, false);
});

test("a drawing with today's Filter inside a For each is unchanged", () => {
  const old = JSON.parse(JSON.stringify(example())), again = editableDiagram(Diagram.parse(old));
  prune(again);
  assert.deepEqual(JSON.parse(JSON.stringify(again)), old);
});

test("the Filters tab says what a filter does, and a new one starts as something the form can send", () => {
  const html = renderToStaticMarkup(createElement(PieceList<FilterView>, { kind: "filter", pieces: [enemies], open: () => {}, place: () => {} }));
  assert.match(html, /Search filters.*New filter.*Takes a list and gives back what matches.*Enemies/s);
  assert.ok(FilterDraft.safeParse(filterDraftOf()).success);
});

test("a test inside a filter starts out about it, then the inputs", () => {
  const scope = [{ id: "creature", label: "creature", type: "creature" }, { id: "x", label: "it", type: "creature" }];
  assert.deepEqual(callOf("sees", ["creature", "creature"], scope).args, [{ is: "path", root: "x", path: [] }, { is: "path", root: "creature", path: [] }]);
});
