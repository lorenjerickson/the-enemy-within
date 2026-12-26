import { test } from "node:test";
import assert from "node:assert/strict";
import { Diagram } from "@wanderlust/contracts";
import { entity, enumCard, prune, row } from "../lib/diagram";
import { mapType, matchUsers, matchWords, removalProblem, setFieldType, typeLines } from "../lib/field-types";

test("a map field names its key and what it holds, matches the one field it can, and draws a line to both", () => {
  const slots = enumCard("Slot", 0, 0), item = entity("Item", 0, 0, [row("Fields", "slot", "Integer")]), creature = entity("Creature", 0, 0, [row("Fields", "equipment", "Integer")]);
  const doc = { version: 1, cards: [slots, item, creature], wires: [] } as Diagram;
  setFieldType(doc, item.rows[0], { kind: "enum", id: slots.id });
  const field = creature.rows[0], holds = { kind: "entity", id: item.id } as const;
  setFieldType(doc, field, mapType(doc, slots.id, holds));
  assert.deepEqual([field.type, matchWords(doc, field), matchUsers(doc, item.rows[0].id)], ["Map of Slot to Item", "key must match Item's slot", ["Creature.equipment"]]);
  assert.deepEqual(typeLines([creature]).map((l) => [l.target, l.id.endsWith(":type")]), [[slots.id, true], [item.id, true]]);
  assert.match(removalProblem(doc, slots)!, /Creature\.equipment/);
  assert.match(removalProblem(doc, item)!, /Creature\.equipment/);
  slots.name = "Body slot"; item.name = "Gear";
  prune(doc);
  assert.equal(field.type, "Map of Body slot to Gear");
  // Two fields could match: the designer chooses.
  item.rows.push({ ...row("Fields", "other slot", ""), fieldType: { kind: "enum", id: slots.id } });
  assert.equal("match" in mapType(doc, slots.id, holds), false);
});
