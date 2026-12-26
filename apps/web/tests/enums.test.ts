import assert from "node:assert/strict";
import { test } from "node:test";
import { Diagram, SaveDiagram } from "@wanderlust/contracts";
import { entity, enumCard, example, fromSystem, prune, row, rulesView } from "../lib/diagram.ts";
import { removalProblem, setFieldType, typeLines, typeUsers, valueProblem } from "../lib/field-types.ts";
import { editableDiagram } from "../lib/properties.ts";
import { restoreView } from "../lib/studio-view.ts";

const list = (id: string, name: string, values: string[], editable = true) =>
  ({ id, name, mine: false, editable, values: values.map((value) => ({ value, users: [] })) });

function typed(): Diagram {
  const weapon = entity("Weapon", 0, 0, [row("Fields", "damageType", "damageType"), row("Fields", "area", "Area")]);
  const damage = enumCard("", 400, 0, list("damageType", "Damage types", ["acid", "fire"]));
  const doc: Diagram = { version: 1, cards: [weapon, damage], wires: [] };
  setFieldType(doc, weapon.rows[0], { kind: "enum", id: damage.id });
  return doc;
}

test("a draft from before typed fields opens and saves unchanged", () => {
  const old = JSON.parse(JSON.stringify(example()));
  old.cards[2].rows.push(row("Fields", "odd", "Map<Something, else>"), row("Fields", "blank", ""));
  const edited = editableDiagram(Diagram.parse(old));
  prune(edited);
  assert.deepEqual(JSON.parse(JSON.stringify(edited)), old);
  assert.deepEqual(JSON.parse(JSON.stringify(SaveDiagram.parse({ diagram: old, revision: 1 }).diagram)), old);
});

test("a field typed by an enum survives a save, and follows a rename and a reorder", () => {
  const doc = Diagram.parse(JSON.parse(JSON.stringify(SaveDiagram.parse({ diagram: typed(), revision: 1 }).diagram)));
  const [weapon, damage] = doc.cards;
  assert.deepEqual(weapon.rows[0].fieldType, { kind: "enum", id: damage.id });
  assert.deepEqual(typeLines(doc.cards).map((w) => [w.source, w.sourceHandle, w.target]), [[weapon.id, weapon.rows[0].id, damage.id]]);
  const ids = damage.rows.map((r) => r.id);
  damage.name = "Harm";
  damage.rows.reverse();
  prune(doc);
  assert.equal(weapon.rows[0].type, "Harm");
  assert.equal(weapon.rows[1].type, "Area");
  assert.deepEqual(damage.rows.map((r) => r.id), ids.reverse());
  assert.ok(Diagram.safeParse(doc).success);
});

test("a card a field uses can't be removed, and the refusal names the field", () => {
  const doc = typed(), [weapon, damage] = doc.cards;
  assert.deepEqual(typeUsers(doc, damage.id), ["Weapon.damageType"]);
  assert.match(removalProblem(doc, damage)!, /^Damage types is the type of Weapon\.damageType/);
  assert.equal(removalProblem(doc, weapon), undefined);
  setFieldType(doc, weapon.rows[0], { kind: "primitive", name: "Text" });
  assert.equal(weapon.rows[0].type, "Text");
  assert.equal(removalProblem(doc, damage), undefined);
});

test("blank and repeated values are named before saving", () => {
  const c = enumCard("Tide", 0, 0);
  assert.equal(valueProblem(c), undefined);
  c.rows.push(row("Values", "high"), row("Values", "high"));
  assert.equal(valueProblem(c), "high is there twice.");
  c.rows[1].name = "";
  assert.equal(valueProblem(c), "A value needs a name.");
});

test("invalid enum references are refused", () => {
  const bad = (change: (d: Diagram) => void) => { const d = typed(); change(d); assert.equal(Diagram.safeParse(d).success, false); };
  bad((d) => { d.cards.pop(); });
  bad((d) => { d.cards[0].rows[0].fieldType = { kind: "entity", id: d.cards[1].id }; });
  bad((d) => { d.cards[0].rows.push(row("Values", "x")); });
  bad((d) => { d.cards[1].rows.push(row("Fields", "x")); });
  bad((d) => { d.cards[0].rows.push({ ...row("Relationships", "x"), ref: d.cards[1].id }); });
  bad((d) => { d.cards.push({ ...d.cards[1], id: "again" }); });
});

test("a new canvas draws the lists its fields use, and Rules leaves them out", () => {
  const doc = fromSystem({ attributes: [], enums: [list("damageType", "Damage types", ["fire"]), list("rarity", "Rarity", ["epic"], false)],
    kinds: [{ id: "weapon", name: "Weapon", mine: false, platform: false, events: [],
      fields: [{ name: "damageType", type: "damageType?" }, { name: "rangeFt", type: "int" }, { name: "damage", type: "diceFormula" }] }] });
  assert.deepEqual(doc.cards.map((c) => [c.kind, c.name]), [["entity", "Weapon"], ["enum", "Damage types"]]);
  assert.deepEqual(doc.cards[0].rows.map((r) => r.type), ["Damage types", "Integer", "Dice formula"]);
  assert.ok(Diagram.safeParse(doc).success);
  assert.ok(rulesView(doc, "", true).cards.every((c) => c.kind !== "enum"));
  const id = doc.cards[1].id;
  const view = restoreView(JSON.stringify({ revision: 1, rules: false, selected: id, tab: 0, collapsed: ["Values:" + id] }), doc, 1);
  assert.deepEqual([view.selected, view.collapsed], [id, ["Values:" + id]]);
});
