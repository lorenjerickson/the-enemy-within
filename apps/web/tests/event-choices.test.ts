import assert from "node:assert/strict";
import test from "node:test";
import type { Diagram } from "@wanderlust/contracts";
import { bind, compatible, entity, isaChoices, partsOf, renameCard, row, setParts, step } from "../lib/diagram.ts";
import { removalProblem } from "../lib/field-types.ts";

test("an event carries one of several entities, and everything that hears it follows", () => {
  const cat = entity("Cat", 0, 0), door = entity("Door", 0, 0), house = entity("House", 0, 0, [row("Publishes", "knocked", "by:One of Cat, Door, times:Integer")]);
  const doc = { version: 1, cards: [cat, door, house], wires: [] } as unknown as Diagram, event = house.rows[0];
  assert.deepEqual(partsOf(event), [{ name: "by", type: "One of Cat, Door" }, { name: "times", type: "Integer" }]);
  const on = bind(doc, house, event, house), by = on.rows.find((r) => r.name === "by")!;
  assert.deepEqual(on.rows.filter((r) => r.group === "Outputs").map((r) => r.type), ["House", "House", "One of Cat, Door", "Integer", "Signal"]);
  assert.deepEqual([compatible("Cat", by.type, doc.cards), compatible("House", by.type, doc.cards), compatible(by.type, "Cat", doc.cards)], [true, false, false]);

  const is = step("Is a", 0, 0);
  doc.cards.push(is);
  doc.wires.push({ id: "w", source: on.id, sourceHandle: by.id, target: is.id, targetHandle: is.rows[0].id });
  assert.deepEqual(isaChoices(doc, is).map((c) => c.name), ["Cat", "Door"]);

  renameCard(doc, door, "Gate");
  assert.equal(event.type, "by:One of Cat, Gate, times:Integer");
  assert.equal(on.rows.find((r) => r.name === "by")!.type, "One of Cat, Gate");
  assert.match(removalProblem(doc, door)!, /House\.knocked/);
  setParts(doc, event, [{ name: "by", type: "One of" }, { name: "times", type: "Integer" }]);
  assert.deepEqual(partsOf(event), [{ name: "by", type: "One of" }, { name: "times", type: "Integer" }], "while they choose");
  assert.equal(on.rows.find((r) => r.name === "by")!.id, by.id, "still connected");
});
