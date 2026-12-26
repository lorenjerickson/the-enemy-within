import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { bringsWords, conditionNode, givenWords, newInput, withInputs } from "../lib/domain-conditions";
import { entity, prune, renameCard, row, rulesView } from "../lib/diagram";
import { removalProblem, setFieldType, typeLines } from "../lib/field-types";

test("any entity's field can be a condition: it says what it's given, points to it, and follows every name", () => {
  const key = entity("Key", 0, 0), door = entity("Door", 0, 0, [row("Fields", "opens when", "Integer"), row("Fields", "locks when", "Integer")]);
  const doc = { version: 1, cards: [key, door], wires: [] } as Diagram, node = conditionNode(doc, 0, 0);
  doc.cards.push(node);
  assert.equal(bringsWords(doc, node), "Nothing is drawn inside yet.");
  for (const r of door.rows) setFieldType(doc, r, { kind: "condition", id: node.id });
  assert.equal(givenWords(doc, door.rows[0]), "Condition");
  assert.equal(bringsWords(doc, node), "Each Door brings its own condition.");
  node.rows.push(newInput(node));
  node.rows.push(newInput(node));
  assert.deepEqual(node.rows.map((r) => [r.id, r.name]), [[node.id + ":input", "input"], [node.id + ":input2", "input 2"]]);
  setFieldType(doc, node.rows[0], { kind: "entity", id: key.id });
  node.rows[0].type += "[]";
  node.rows[0].name = "tried";
  assert.equal(givenWords(doc, door.rows[0]), "Condition, given tried (Many Key) and input 2 (Integer)");
  assert.equal(bringsWords(doc, node), "Each Door brings its own condition with these inputs.");
  assert.deepEqual(typeLines(doc.cards).map((l) => l.target), [node.id, node.id, key.id]);
  assert.match(removalProblem(doc, node)!, /is the type of Door\.opens when, Door\.locks when/);
  assert.match(removalProblem(doc, key)!, /Key is the type of New condition\.tried/);
  renameCard(doc, key, "Passkey");
  renameCard(doc, node, "Lock gives");
  prune(doc);
  assert.deepEqual([node.rows[0].type, door.rows[0].type], ["Passkey[]", "Lock gives"]);
  assert.ok(!rulesView(doc, "").cards.includes(node), "it isn't a step of a rule");
});

test("a condition changed where it's drawn changes its node, with the same input known by the same row", () => {
  const key = entity("Key", 0, 0), doc = { version: 1, cards: [key], wires: [] } as Diagram;
  const node = conditionNode(doc, 0, 0, { id: "fits", name: "Fits", inputs: [{ id: "tried", name: "tried", type: key.id, canvas: "Key" }] });
  doc.cards.push(node);
  const next = withInputs(doc, "fits", [{ id: "tried", name: "keys", type: key.id + "[]" }, { id: "turns", name: "turns", type: "int" }]).cards.at(-1)!;
  assert.deepEqual(next.rows.map((r) => [r.id, r.name, r.type]), [[node.id + ":tried", "keys", "Key[]"], [node.id + ":turns", "turns", "Integer"]]);
  assert.equal(withInputs(doc, "other", []), doc);
});
