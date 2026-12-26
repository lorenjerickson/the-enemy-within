import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { conditionsOf, vocabularyOf } from "@wanderlust/engine/system/conditions";
import { filtersOf } from "@wanderlust/engine/system/filters";
import type { SystemView } from "@wanderlust/contracts";
import type { Diagram } from "@wanderlust/contracts/diagram";
import { CanvasSearch } from "../components/CanvasSearch.tsx";
import { find, findable } from "../lib/find.ts";

const row = (id: string, group: string, name: string, type = "", more: object = {}) => ({ id, group, name, type, ...more });
const card = (id: string, kind: string, name: string, rows: object[] = [], more: object = {}) => ({ id, kind, name, position: { x: 0, y: 0 }, rows, ...more });
const doc = (cards: object[], wires: object[] = []) => ({ version: 1, cards, wires }) as unknown as Diagram;
type Parts = Pick<SystemView, "conditions" | "filters" | "formulas" | "vocabulary">;
const none = { conditions: [], filters: [], formulas: [], vocabulary: { types: [], blocks: [], enums: [], names: {}, paths: {} } } as unknown as Parts;
const says = (d: Diagram, q: string, system = none) => find(findable(d, system), q).map((f) => `${f.name} | ${f.what}`);

const fight = doc([
  card("cr", "entity", "Creature", [row("f1", "Fields", "armor", "Armor"), row("e1", "Publishes", "attack declared", "attacker:Creature, action:Action"), row("h1", "Handles", "Creature · attack declared", "", { ref: "cr", event: "e1" })]),
  card("ar", "entity", "Armor", [row("f2", "Fields", "protection", "Dice formula")]), card("at", "entity", "Attributes", [row("f3", "Fields", "agility", "Integer")]),
  card("dt", "enum", "Damage type", [row("v1", "Values", "slashing")]),
  card("on", "step", "Resolve attack", [row("on.t", "Outputs", "triggered", "Signal"), row("on.a", "Outputs", "attacker", "Creature")], { operation: "Handler", rule: "h1" }),
  card("ro", "step", "Roll dice", [row("ro.f", "Inputs", "formula", "Dice formula")], { operation: "Roll dice" }), card("lo", "step", "Total", [], { operation: "Total" }),
], [{ id: "w", source: "on", sourceHandle: "on.a", target: "ro", targetHandle: "ro.f" }]);

test("any part of a name finds it, whatever the case, with names that start with it first and what holds it last", () => {
  assert.deepEqual(says(fight, "ARMOR"), ["Armor | entity", "Creature | entity, has armor"]);
  assert.deepEqual(says(fight, "att"), ["Attributes | entity", "attack declared | event, in Creature", "Resolve attack | rule"]);
  assert.deepEqual(says(fight, "agil"), ["Attributes | entity, has agility"]);
  assert.deepEqual(says(fight, "slash"), ["Damage type | enum, has slashing"]);
  assert.deepEqual(says(fight, "action"), ["attack declared | event, in Creature, has action"]);
  assert.deepEqual([says(fight, "  "), says(fight, "zebra")], [[], []]);
});
test("a step says which rule it's in, and one that no rule reaches says only that it's a step", () => {
  assert.deepEqual([says(fight, "roll"), says(fight, "total")], [["Roll dice | step, in Resolve attack"], ["Total | step"]]);
  assert.deepEqual(find(findable(fight, none), "roll")[0]!.place, { card: "ro" });
});
test("another model works the same way", () => {
  const library = doc([card("sh", "entity", "Bookshelf", [row("f", "Fields", "books", "Integer")]), card("bo", "entity", "Book", [row("g", "Fields", "shelf", "Bookshelf")]), card("ge", "enum", "Genre", [row("v", "Values", "travel")])]);
  assert.deepEqual(says(library, "book"), ["Bookshelf | entity", "Book | entity"]);
  assert.deepEqual(says(library, "shelf"), ["Bookshelf | entity", "Book | entity, has shelf"]);
});
test("conditions, filters and the nodes drawn inside them are found, each with where it is", () => {
  const system = { conditions: conditionsOf(turnOfTheCentury), filters: filtersOf(turnOfTheCentury), formulas: [], vocabulary: vocabularyOf(turnOfTheCentury) } as unknown as Parts;
  const all = find(findable(doc([]), system), "is down");
  assert.deepEqual([all[0]!.name, all[0]!.what, all[0]!.place], ["Is down", "condition", { piece: "condition", id: "isDown" }]);
  const inner = all.find((f) => "node" in f.place && f.place.id === "enemyWatching")!;
  assert.equal(inner.what, "node, in the filter Enemy who can see someone hiding");
});
test("the box is named, says its shortcut, and lists nothing until something is typed", () => {
  const html = renderToStaticMarkup(createElement(CanvasSearch, { doc: fight, system: none as SystemView, go: () => {} }));
  assert.match(html, /role="combobox" aria-label="Find a node" aria-expanded="false"/);
  assert.doesNotMatch(html, /listbox/);
});
