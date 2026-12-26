import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { bind, compatible, entity, inherited, parentChoices, prune, row, step } from "../lib/diagram";
import { kindLines, matchChoices, removalProblem } from "../lib/field-types";
import { propertyChoices } from "../lib/properties";

test("a kind shows what it gets, goes where its parent does, and can't be made its own parent", () => {
  const slots = { ...entity("Slot", 0, 0), kind: "enum" as const }, slot = { ...row("Fields", "slot", "Slot"), fieldType: { kind: "enum" as const, id: slots.id } };
  const item = entity("Item", 0, 0, [slot, row("Publishes", "used", "item:Item")]), weapon = { ...entity("Weapon", 0, 0, [row("Fields", "damage", "Integer"), row("Publishes", "swung", "with:Weapon")]), kindOf: item.id };
  const sword = { ...entity("Sword", 0, 0), kindOf: weapon.id };
  const doc = { version: 1, cards: [slots, item, weapon, sword], wires: [] } as unknown as Diagram;
  assert.deepEqual(inherited(doc, sword).map((x) => x.from.name + "." + x.r.name), ["Item.slot", "Item.used", "Weapon.damage", "Weapon.swung"]);
  assert.deepEqual([parentChoices(doc, item), parentChoices(doc, sword)].map((l) => l.map((c) => c.name)), [[], ["Item", "Weapon"]]);
  assert.deepEqual([["Sword", "Item"], ["Item", "Sword"], ["Weapon[]", "Item[]"], ["Weapon", "Item[]"]].map(([a, b]) => compatible(a, b, doc.cards)), [true, false, true, false]);
  assert.deepEqual(kindLines([weapon]).map((l) => l.target), [item.id]);
  assert.match(removalProblem(doc, item)!, /Weapon is a kind of Item, so it can't be removed/);
  assert.deepEqual(matchChoices(doc, slots.id, { kind: "entity", id: sword.id }).map((r) => r.name), ["slot"]);

  // On the rules canvas, a Weapon's own and Item's fields can be read, and the connection stays.
  const handler = bind(doc, weapon, weapon.rows[1], item), read = step("Read property", 0, 0), out = handler.rows.find((r) => r.name === "with")!;
  doc.cards.push(read);
  doc.wires.push({ id: "a", source: handler.id, sourceHandle: out.id, target: read.id, targetHandle: read.rows[0].id });
  prune(doc);
  assert.deepEqual(propertyChoices(doc, read).map((c) => c.name), ["damage", "slot"]);
});
