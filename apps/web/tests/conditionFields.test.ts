import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { entity, prune, row } from "../lib/diagram";
import { setFieldType, typeLines } from "../lib/field-types";

test("a field that holds a condition says only that, and points to nothing", () => {
  const door = entity("Door", 0, 0, [row("Fields", "opens when", "Integer")]), doc = { version: 1, cards: [door], wires: [] } as Diagram, field = door.rows[0];
  setFieldType(doc, field, { kind: "condition" });
  prune(doc);
  assert.deepEqual([field.type, field.fieldType], ["Condition", { kind: "condition" }]);
  assert.deepEqual(typeLines([door]), []);
});
