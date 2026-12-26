import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { copyBundle, listValues, listsOf, scratchBundle, withListValues } from "../src/system/designer.ts";
import { drawEnums, enumsOf } from "../src/system/enums.ts";
import { withDiagram } from "../src/system/drawing.ts";
import type { Bundle } from "../src/system/interpreter.ts";

const base = () => copyBundle(turnOfTheCentury, "mine", "Mine");
const value = (name: string, id = name) => ({ id, group: "Values", name, type: "" });
const card = (id: string, name: string, values: string[], list?: string) => ({ id, name, kind: "enum", ...(list ? { list } : {}), rows: values.map((v) => value(v, `${id}-${v}`)) });
const ok = (r: ReturnType<typeof withDiagram>) => { assert.ok(r.ok, JSON.stringify(r)); return r.bundle; };
const no = (r: ReturnType<typeof withDiagram>) => { assert.equal(r.ok, false); return (r as { problems: string[] }).problems.join("\n"); };
const drawing = (b: Bundle) => (b as unknown as { diagram: { cards: ReturnType<typeof card>[] } }).diagram;

test("the system's lists are its enums; only those a designer may change are editable", () => {
  const all = enumsOf(base());
  const by = (id: string) => all.find((e) => e.id === id)!;
  assert.deepEqual([by("damageType").editable, by("attribute").editable, by("resistLevel").editable, by("durationUnit").editable], [true, false, false, false]);
  assert.deepEqual(by("damageType").values.map((v) => v.value), listValues(base(), "damageType"));
  assert.ok(by("damageType").values.find((v) => v.value === "fire")!.users.length, "fire says which rule uses it");
  assert.deepEqual(by("durationUnit").values.slice(0, 3).map((v) => v.value), ["minute", "hour", "day"]);
  assert.ok(!all.some((e) => e.id === "skill"), "a list without plain values isn't an enum");
  assert.deepEqual(enumsOf(scratchBundle("s", "S", { functions: {}, events: [] })), [], "a system from nothing has none");
});

test("a drawing without enums is kept as it was, its entity becomes the system's, and the rules and lists stay", () => {
  const b = base(), diagram = { cards: [{ id: "a", name: "A", kind: "entity", rows: [{ id: "r", name: "x", type: "damageType", group: "Fields" }] }] };
  const saved = ok(withDiagram(b, diagram));
  const { kinds, ...rest } = saved as unknown as { kinds: Record<string, unknown> }, { kinds: had, ...before } = b as unknown as { kinds: Record<string, unknown> };
  assert.deepEqual(rest, { ...before, diagram });
  assert.deepEqual(Object.keys(kinds), [...Object.keys(had), "a"]);
  assert.equal(drawEnums(saved, diagram), diagram);
});

test("a new enum becomes a list, is renamed by its card, and goes when its card does", () => {
  const made = ok(withDiagram(base(), { cards: [card("m", "Moon phase", ["new", "full"])] }));
  assert.equal(drawing(made).cards[0].list, "moonPhase");
  assert.deepEqual(listsOf(made).find((l) => l.id === "moonPhase")!.values.map((v) => v.value), ["new", "full"]);
  // The open canvas saves again without knowing the list's id.
  const renamed = ok(withDiagram(made, { cards: [card("m", "Moon", ["full", "Waning ", "new"])] }));
  assert.deepEqual(enumsOf(renamed).filter((e) => e.mine).map((e) => [e.id, e.name, e.values.map((v) => v.value)]), [["moonPhase", "Moon", ["full", "waning", "new"]]]);
  assert.deepEqual(drawing(renamed).cards[0].rows.map((r) => r.name), ["full", "waning", "new"]);
  const gone = ok(withDiagram(renamed, { cards: [] }));
  assert.ok(!enumsOf(gone).some((e) => e.mine));
  // Undo after that save brings it back.
  assert.ok(enumsOf(ok(withDiagram(gone, drawing(renamed)))).some((e) => e.mine && e.name === "Moon"));
});

test("a value the Lists page changed shows on the canvas, and the others keep their identity", () => {
  const b = ok(withDiagram(base(), { cards: [card("d", "Damage types", listValues(base(), "damageType"), "damageType")] }));
  const next = withListValues(b, "damageType", ["brine", ...listValues(b, "damageType").filter((v) => v !== "thunder")]);
  assert.ok(next.ok);
  const c = drawEnums(next.bundle, drawing(next.bundle)).cards[0];
  assert.deepEqual(c.rows.map((r) => r.name), listValues(next.bundle, "damageType"));
  assert.deepEqual(c.rows.find((r) => r.name === "fire"), value("fire", "d-fire"));
});

test("what a rule uses can't be renamed or removed, and then nothing is changed", () => {
  const b = base(), before = structuredClone(b), all = listValues(b, "damageType");
  for (const values of [all.filter((v) => v !== "fire"), all.map((v) => (v === "fire" ? "flame" : v))])
    assert.match(no(withDiagram(b, { cards: [card("n", "Tide", ["high"]), card("d", "Damage types", values, "damageType")] })), /^Fire is used by .*can't be removed or renamed/);
  assert.deepEqual(b, before);
});

test("locked lists don't change, and unclear names are refused", () => {
  const kept = ok(withDiagram(base(), { cards: [card("a", "Hacked", ["luck"], "attribute")] }));
  assert.deepEqual(listValues(kept, "attribute"), listValues(base(), "attribute"));
  assert.equal(drawing(kept).cards[0].name, "Attribute");
  const one = (c: ReturnType<typeof card>) => no(withDiagram(base(), { cards: [c] }));
  assert.match(one(card("x", "Integer", [])), /already names something else/);
  assert.match(one(card("x", "Weapon", [])), /already names something else/);
  assert.match(one(card("x", "damage types", [])), /already an enum called/);
  assert.match(one(card("x", " ", [])), /needs a name/);
  assert.match(one(card("x", "Tide", ["high", "high"])), /High is there twice/);
  assert.match(one(card("x", "Tide", [""])), /needs a name/);
  assert.match(no(withDiagram(base(), { cards: [card("x", "Tide", []), card("y", "tide", [])] })), /already an enum called/);
});
