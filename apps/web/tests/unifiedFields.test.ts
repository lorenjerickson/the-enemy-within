import assert from "node:assert/strict";
import { test } from "node:test";
import { Diagram, SaveDiagram, unifyFields } from "@wanderlust/contracts/diagram";
import { example, fromSystem, groups, prune, row } from "../lib/diagram.ts";
import { actionDetail } from "../lib/diagram-actions.ts";
import { choiceFor, editableDiagram, propertyChoices } from "../lib/properties.ts";

function legacy() {
  const doc = example();
  const trap = doc.cards[2], cloud = doc.cards[3];
  trap.rows.push(row("Attributes", "roundsRemaining", "Number"), row("Attributes", "label", ""));
  cloud.rows[0].group = "Attributes";
  return doc;
}

test("loading and saving mixed version 1 cards changes only legacy entity groups", () => {
  const old = legacy();
  const original = structuredClone(old);
  const expected = structuredClone(old);
  for (const c of expected.cards) for (const r of c.rows) if (r.group === "Attributes") r.group = "Fields";
  const opened = unifyFields(Diagram.parse(old));
  assert.deepEqual(opened, expected);
  const edited = editableDiagram(opened);
  prune(edited);
  for (const diagram of [old, edited]) {
    const saved = SaveDiagram.parse({ diagram, revision: 5 });
    const reopened = Diagram.parse(JSON.parse(JSON.stringify(saved.diagram)));
    assert.deepEqual(reopened, expected);
    assert.deepEqual(unifyFields(reopened), expected);
  }
  assert.deepEqual(old, original);
});

test("direct duplicate names, legacy output ambiguity and related reads retain distinct identities", () => {
  const doc = legacy(), trap = doc.cards[2];
  const read = doc.cards.find((c) => c.operation === "Read property")!;
  const choices = propertyChoices(doc, read);
  const matches = choices.filter((c) => c.name === "roundsRemaining");
  assert.deepEqual(matches.map((c) => c.label), ["Trap.roundsRemaining (1 of 2)", "Trap.roundsRemaining (2 of 2)"]);
  assert.deepEqual(matches.map((c) => c.path.field), [trap.rows[1].id, trap.rows.at(-2)!.id]);
  assert.equal(choiceFor(read.rows[1], choices)?.path.via, trap.rows[2].id);
  const ambiguous = row("Outputs", "roundsRemaining", "Number");
  assert.equal(choiceFor(ambiguous, choices), undefined);
  read.rows.push(ambiguous, row("Outputs", "value", "Any"),
    { ...row("Outputs", "roundsRemaining", "Number"), property: matches[1].path });
  const copy = editableDiagram(unifyFields(doc));
  prune(copy);
  const outputs = copy.cards.find((c) => c.id === read.id)!.rows;
  assert.deepEqual(outputs, read.rows);
  assert.equal(choiceFor(outputs.at(-1)!, choices)?.path.field, matches[1].path.field);
  assert.deepEqual(copy.wires, doc.wires);
});

test("Change value accepts old Number and Boolean properties by ID, rejects other types and links", () => {
  const doc = legacy(), trap = doc.cards[2];
  const write = doc.cards.find((c) => c.action === "write")!;
  trap.rows[0].group = "Attributes";
  assert.ok(Diagram.safeParse(doc).success);
  const field = trap.rows.at(-2)!;
  write.mutation = { owner: trap.id, field: field.id, type: "Number", way: "gain", value: 3 };
  prune(doc);
  assert.equal(actionDetail(doc, write), "Trap.roundsRemaining (2 of 2) gain 3");
  const saved = SaveDiagram.parse({ diagram: doc, revision: 1 }).diagram;
  assert.deepEqual(saved.cards.find((c) => c.action === "write")!.mutation, write.mutation);
  for (const invalid of [trap.rows.at(-1)!, trap.rows[2]]) {
    write.mutation.field = invalid.id;
    assert.equal(Diagram.safeParse(doc).success, false);
  }
  prune(doc);
  assert.equal(write.mutation, undefined);
});

test("system imports and examples use a single group without merging same-name rows", () => {
  const doc = fromSystem({ kinds: [{ id: "character", name: "Character", mine: true, platform: false,
    fields: [{ name: "Power", type: "Text" }], events: [] }], attributes: [{ name: "Power", usedBy: [] }] });
  assert.deepEqual(groups, ["Fields", "Relationships", "Grants", "Publishes", "Handles", "Commands"]);
  const [a, b] = doc.cards[0].rows;
  assert.deepEqual([a.group, a.name, a.type, b.group, b.name, b.type], ["Fields", "Power", "Text", "Fields", "Power", "Number"]);
  assert.notEqual(a.id, b.id);
  assert.ok(example().cards.every((c) => c.rows.every((r) => r.group !== "Attributes")));
});
