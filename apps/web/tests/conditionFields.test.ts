import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { entity, prune, renameCard, row } from "../lib/diagram";
import { newInput, removalProblem, setFieldType, typeLines } from "../lib/field-types";

test("a field in the shape of a condition says what it's given, points to what that uses, and follows every name", () => {
  const key = entity("Key", 0, 0), door = entity("Door", 0, 0, [row("Fields", "opens when", "Integer")]), doc = { version: 1, cards: [key, door], wires: [] } as Diagram, field = door.rows[0];
  setFieldType(doc, field, { kind: "condition", inputs: [] });
  assert.equal(field.type, "Condition");
  const first = newInput([]), second = newInput([{ ...first, name: "tried" }]);
  assert.deepEqual([first.name, second.id, second.name], ["input", "input2", "input"]);
  setFieldType(doc, field, { kind: "condition", inputs: [{ ...first, name: "tried", type: { kind: "entity", id: key.id }, many: true }, { ...second, name: "turns" }] });
  assert.equal(field.type, "Condition, given tried (Many Key) and turns (Integer)");
  assert.deepEqual(typeLines([door]).map((l) => l.target), [key.id]);
  assert.match(removalProblem(doc, key)!, /Key is the type of Door\.opens when/);
  renameCard(doc, key, "Passkey");
  prune(doc);
  assert.equal(field.type, "Condition, given tried (Many Passkey) and turns (Integer)");
});
