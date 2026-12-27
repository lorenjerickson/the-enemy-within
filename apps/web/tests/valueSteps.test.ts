import { test } from "node:test";
import assert from "node:assert/strict";
import { entity, enumCard, prune, row, step, takenProblem, type Card } from "../lib/diagram.ts";
import type { Diagram } from "@wanderlust/contracts";
import { ruleOffers } from "../lib/rule-offers.ts";

const none = { conditions: [], filters: [], formulas: [] } as never;
export const wire = (d: Diagram, s: Card, out: number, t: Card, input: number) => { const outs = s.rows.filter((r) => r.group === "Outputs"), ins = t.rows.filter((r) => r.group === "Inputs"); d.wires.push({ id: crypto.randomUUID(), source: s.id, sourceHandle: outs[out].id, target: t.id, targetHandle: ins[input].id }); prune(d); };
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
