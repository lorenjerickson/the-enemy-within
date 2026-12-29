import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { conditionsOf } from "@wanderlust/engine/system/conditions";
import { filtersOf } from "@wanderlust/engine/system/filters";
import type { SystemView } from "@wanderlust/contracts";
import type { Card } from "../lib/diagram.ts";
import { ruleOffers } from "../lib/rule-offers.ts";

const formula = { id: "reach", name: "Reach", inputs: [{ id: "who", name: "who", type: "creature" }], output: { name: "value", type: "Number" } };
const system = { conditions: conditionsOf(turnOfTheCentury), filters: filtersOf(turnOfTheCentury), formulas: [formula] } as unknown as Pick<SystemView, "conditions" | "filters" | "formulas">;
const cards = [{ id: "w", kind: "enum", name: "Weather", position: { x: 0, y: 0 }, rows: [{ id: "r", group: "Values", name: "rain", type: "" }] }] as unknown as Card[];
const found = (q: string) => ruleOffers(system, cards, q).flatMap(([g, l]) => l.map((o) => `${g}: ${o.label}`));

test("a rule's list has every condition, filter and formula, the enums and the steps, and one search finds any of them", () => {
  const all = ruleOffers(system, cards);
  assert.deepEqual(all.map(([g]) => g), ["Enums", "Conditions", "Filters", "Formulae", "Commands", "Steps", "Combine", "Compare", "Branch", "Math", "Values", "Collections", "From the map"]);
  for (const [group, list] of [["Conditions", system.conditions], ["Filters", system.filters]] as const) assert.deepEqual(all.find(([g]) => g === group)![1].map((o) => o.label).sort(), list.map((p) => p.name).sort());
  assert.deepEqual([found("is DOWN"), found("reach"), found("weather"), found("mutation"), found("change value"), found("more than"), found("no such thing")],
    [["Conditions: Is down"], ["Formulae: Reach"], ["Enums: Weather"], ["Commands: Change Value"], ["Commands: Change Value"], ["Compare: Greater than"], []]);
  assert.ok(!found("").some((x) => /Steps: (Condition|Effect|Enum)$/.test(x)), "what stands for one of the others isn't offered twice");
});

test("each group of a rule's list is by name", () => {
  for (const [group, list] of ruleOffers(system, cards)) assert.deepEqual(list.map((o) => o.label), list.map((o) => o.label).sort((a, b) => a.localeCompare(b)), group);
});
