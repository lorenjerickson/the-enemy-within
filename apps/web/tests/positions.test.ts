import assert from "node:assert/strict";
import test from "node:test";
import type { Diagram } from "@wanderlust/contracts";
import { bind, entity, isaChoices, prune, row, step } from "../lib/diagram.ts";
import { setFieldType, typeWords } from "../lib/field-types.ts";

test("a position is one of what an event or a field can be, and Is a gives it as one", () => {
  const cat = entity("Cat", 0, 0, [row("Fields", "goal", "Text"), row("Publishes", "sent", "to:One of Cat, Position")]), is = step("Is a", 0, 0);
  const doc = { version: 1, cards: [cat, is], wires: [] } as unknown as Diagram, on = bind(doc, cat, cat.rows[1], cat), to = on.rows.find((r) => r.name === "to")!;
  doc.wires.push({ id: "w", source: on.id, sourceHandle: to.id, target: is.id, targetHandle: is.rows[0].id });
  assert.deepEqual(isaChoices(doc, is).map((c) => c.name).sort(), ["Cat", "Position"]);
  is.isa = "position";
  prune(doc);
  assert.deepEqual([is.isa, is.rows[2].type], ["position", "Position"]);
  setFieldType(doc, cat.rows[0], { kind: "oneOf", of: [cat.id, "position"] });
  assert.equal(cat.rows[0].type, "One of Cat, Position");
  assert.equal(typeWords(doc, { kind: "list", of: { kind: "primitive", name: "Position" } }), "List of Position");
});
