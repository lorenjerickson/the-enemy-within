import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { entity, prune, row } from "../lib/diagram";
import { removalProblem, setFieldType, typeLines } from "../lib/field-types";
import { typeName } from "../lib/condition-graph";

test("a field that's one of several entities says so, follows their names, and draws a line to each", () => {
  const creature = entity("Creature", 0, 0), item = entity("Item", 0, 0), found = entity("Discovery", 0, 0, [row("Fields", "source", "Integer")]);
  const doc = { version: 1, cards: [creature, item, found], wires: [] } as Diagram, field = found.rows[0];
  setFieldType(doc, field, { kind: "oneOf", of: [creature.id, item.id] });
  assert.deepEqual([field.type, typeLines([found]).map((l) => l.target)], ["One of Creature, Item", [creature.id, item.id]]);
  assert.equal(new Set(typeLines([found]).map((l) => l.id)).size, 2);
  assert.match(removalProblem(doc, item)!, /Item is the type of Discovery\.source/);
  creature.name = "Being";
  prune(doc);
  assert.equal(field.type, "One of Being, Item");
  assert.equal(typeName("oneOf<a,b>", { a: "Being", b: "Item" }), "One of Being, Item");
});
