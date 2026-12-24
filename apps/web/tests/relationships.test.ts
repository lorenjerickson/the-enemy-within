import assert from "node:assert/strict";
import { test } from "node:test";
import { Diagram, SaveDiagram } from "@wanderlust/contracts";
import { entity, example, fromSystem, prune, row, step } from "../lib/diagram.ts";
import { editableDiagram, propertyChoices } from "../lib/properties.ts";
import { isMany, relationshipLabel, setRelationshipTarget } from "../lib/relationships.ts";

test("a named collection survives version 1 save and reload with stable identities", () => {
  const link = row("Relationships", "attributes");
  const blank = row("Fields", "attributes", "");
  const creature = entity("Creature", 0, 0, [blank, link]);
  const attribute = entity("Attribute", 500, 0, [row("Fields", "name", "Text")]);
  setRelationshipTarget(link, attribute);
  assert.equal(relationshipLabel(link), "attributes · 1:1");
  setRelationshipTarget(link, attribute, true);
  const diagram = editableDiagram({ version: 1, cards: [creature, attribute], wires: [] });
  prune(diagram);
  const saved = SaveDiagram.parse({ diagram, revision: 3 });
  const loaded = Diagram.parse(JSON.parse(JSON.stringify(saved.diagram)));
  assert.deepEqual(loaded.cards[0].rows[0], blank);
  const restored = loaded.cards[0].rows[1];
  assert.deepEqual(restored, { ...link, type: "Attribute[]", ref: attribute.id });
  assert.equal(relationshipLabel(restored), "attributes · 1:N");
  assert.equal(loaded.cards[1].rows[0].name, "name");
  assert.deepEqual(loaded.wires, []);
});

test("existing scalar and collection links keep cardinality through rename and retarget", () => {
  const doc = Diagram.parse(example());
  const [encounter, , trap, , , creature] = doc.cards;
  const many = encounter.rows[1], single = trap.rows[2];
  assert.equal(isMany(single), false);
  assert.equal(isMany(many), true);
  creature.name = "Beast";
  setRelationshipTarget(many, creature);
  assert.equal(many.type, "Beast[]");
  const next = entity("Actor", 0, 0);
  setRelationshipTarget(many, next);
  assert.equal(many.ref, next.id);
  assert.equal(many.type, "Actor[]");
  assert.equal(many.name, "participants");
  setRelationshipTarget(many, next, false);
  assert.equal(many.type, "Actor");
  setRelationshipTarget(single, next);
  assert.equal(single.type, "Actor");
});

test("system links resolve kind IDs with or without a collection suffix", () => {
  const common = { mine: true, platform: false, events: [], fields: [] };
  const kinds = [
    { ...common, id: "c", name: "Creature", fields: [
      { name: "attributes", type: "a[]", link: true }, { name: "primary", type: "a", link: true },
      { name: "unknown", type: "absent[]", link: true },
    ] },
    { ...common, id: "a", name: "Attribute" },
  ];
  const [many, one, missing] = fromSystem({ kinds, attributes: [] }).cards[0].rows;
  assert.deepEqual([many.ref, one.ref, missing.ref], ["a", "a", undefined]);
  assert.deepEqual([many.type, one.type], ["a[]", "a"]);
});

test("Read property traverses a single target but never treats a collection as one entity", () => {
  const doc = example();
  const [,, trap, cloud] = doc.cards;
  const ctx = doc.cards.find((c) => c.rule)!;
  const read = step("Read property", 0, 0);
  doc.cards.push(read);
  doc.wires.push({ id: "self", source: ctx.id, sourceHandle: ctx.rows[2].id,
    target: read.id, targetHandle: read.rows[0].id });
  const link = trap.rows[2];
  const related = () => propertyChoices(doc, read).some((choice) => choice.path.via === link.id);
  assert.ok(related());
  setRelationshipTarget(link, cloud, true);
  assert.equal(related(), false);
  setRelationshipTarget(link, cloud, false);
  assert.ok(related());
});
