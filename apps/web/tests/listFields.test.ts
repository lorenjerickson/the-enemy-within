import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { entity, partsOf, prune, renameCard, row, setParts } from "../lib/diagram";
import { listWords, removalProblem, setFieldType, typeLines } from "../lib/field-types";

test("a list says what it's of, points to it, follows its name, and keeps it from being removed", () => {
  const key = entity("Key", 0, 0), door = entity("Door", 0, 0), ring = entity("Ring", 0, 0, [row("Fields", "keys", "Integer"), row("Fields", "opens", "Integer")]), doc = { version: 1, cards: [key, door, ring], wires: [] } as Diagram, [keys, opens] = ring.rows;
  setFieldType(doc, keys, { kind: "list", of: { kind: "entity", id: key.id } });
  setFieldType(doc, opens, { kind: "list", of: { kind: "oneOf", of: [key.id, door.id] } });
  assert.deepEqual([keys.type, opens.type], ["List of Key", "List of One of Key, Door"]);
  assert.deepEqual(typeLines([ring]).map((l) => l.target), [key.id, key.id, door.id]);
  renameCard(doc, key, "Passkey");
  prune(doc);
  assert.deepEqual([keys.type, opens.type], ["List of Passkey", "List of One of Passkey, Door"]);
  assert.match(removalProblem(doc, key)!, /Passkey is the type of Ring\.keys, Ring\.opens/);
});

test("an event carries a list under the same words, follows its name, and keeps it from being removed", () => {
  const key = entity("Key", 0, 0), bell = entity("Bell", 0, 0, [row("Publishes", "rung", "bell:Bell")]), doc = { version: 1, cards: [key, bell], wires: [] } as Diagram, rung = bell.rows[0];
  setParts(doc, rung, [...partsOf(rung), { name: "heard", type: "Key[]" }]);
  assert.equal(listWords(rung.type), "bell:Bell, heard:List of Key");
  renameCard(doc, key, "Passkey");
  assert.equal(listWords(rung.type), "bell:Bell, heard:List of Passkey");
  assert.match(removalProblem(doc, key)!, /Passkey is the type of Bell\.rung/);
  assert.equal(removalProblem(doc, bell), undefined, "its own events don't hold it back");
});
