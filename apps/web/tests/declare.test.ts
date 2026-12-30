import assert from "node:assert/strict";
import test from "node:test";
import type { Declarable, Diagram } from "@wanderlust/contracts";
import { askWords, nextAsk, typedValue } from "../lib/declare";
import { canOpen, canStopArea, lightFor, prune, startFields, onMapFrom, putOnMap, setTemplate, templateFrom } from "../lib/diagram";

const ask = (name: string, more: Partial<Declarable["asks"][number]> = {}) => ({ name, label: name, token: false, spot: false, options: [], type: null, ...more });

test("what's asked for next, and how it's given", () => {
  const can: Declarable = { event: "e", words: "A song", problem: null, asks: [ask("to", { token: true, spot: true }), ask("tone", { options: [{ id: "low", name: "Low" }] }), ask("verses", { type: "int" })] };
  assert.equal(nextAsk(can, { event: "e", given: {} })?.name, "to");
  assert.equal(nextAsk(can, { event: "e", given: { to: { spot: { x: 0, y: 0 } } } })?.name, "tone");
  assert.equal(nextAsk(can, { event: "e", given: { to: { token: "a" }, tone: { option: "low" }, verses: 0 } }), undefined, "0 is given");
  assert.deepEqual(can.asks.map(askWords), ["to: click someone or a spot on the map.", "tone: choose one below.", "verses: type a number."]);
  assert.equal(askWords(ask("on", { token: true, options: [{ id: "1", name: "Lamp" }] })), "on: click someone, or choose one below.");
  assert.deepEqual(["3", "-2", "1.5", ".5", "1.5.2", ""].map((t) => typedValue(can.asks[2]!, t)), [3, -2, 1.5, 0.5, undefined, undefined]);
  assert.deepEqual(["Home ", " "].map((t) => typedValue(ask("title", { type: "text" }), t)), ["Home", undefined]);
});

test("any entity can be said to be able to be on a map, which its kinds get; what one was in a run before comes back with it", () => {
  const card = (id: string, more: object = {}) => ({ id, name: id, kind: "entity" as const, position: { x: 0, y: 0 }, rows: [], ...more });
  const doc: Diagram = { version: 1, cards: [card("item"), card("armor", { kindOf: "item" }), card("hero", { stands: "characters" })], wires: [] }, [item, armor, hero] = doc.cards as [typeof doc.cards[number], typeof doc.cards[number], typeof doc.cards[number]];
  putOnMap(item, true);
  assert.deepEqual([item.onMap, onMapFrom(doc, armor)?.name, onMapFrom(doc, item)], [true, "item", undefined]);
  putOnMap(item, false);
  assert.deepEqual(["onMap" in item, onMapFrom(doc, armor)], [false, undefined]);
  putOnMap(hero, false);
  assert.deepEqual([hero.onMap, hero.stands], [false, "characters"]);
  putOnMap(hero, true);
  assert.deepEqual(["onMap" in hero, hero.stands], [false, "characters"]);
});

test("a kind of a template is one until it says it isn't, and only what differs is kept", () => {
  const card = (id: string, more = {}) => ({ id, name: id, kind: "entity", position: { x: 0, y: 0 }, rows: [], ...more }) as never as Diagram["cards"][number];
  const beast = card("Creature"), pc = card("Character", { kindOf: "Creature" }), rogue = card("Rogue", { kindOf: "Character" }), doc = { cards: [beast, pc, rogue], edges: [] } as never as Diagram;
  setTemplate(doc, beast, true);
  assert.deepEqual([templateFrom(doc, pc)?.name, templateFrom(doc, rogue)?.name], ["Creature", "Creature"]);
  setTemplate(doc, pc, false);
  assert.deepEqual([pc.template, templateFrom(doc, rogue)], [false, undefined]);
  setTemplate(doc, pc, true);
  assert.equal("template" in pc, false);
  setTemplate(doc, beast, false);
  assert.equal("template" in beast, false);
});

test("only a yes or no of something with a line, or with a kind that has one, can say it's open", () => {
  const r = (id: string, name: string) => ({ id, group: "Fields", name: id, type: name, fieldType: { kind: "primitive", name } }), card = (id: string, rows: object[], more = {}) => ({ id, name: id, kind: "entity", position: { x: 0, y: 0 }, rows, ...more }) as never as Diagram["cards"][number];
  const made = card("Structure", [r("shut", "Boolean")]), door = card("Door", [r("run", "Line"), r("open", "Boolean"), r("width", "Number")], { kindOf: "Structure" }), item = card("Item", [r("worn", "Boolean")]), doc = { cards: [made, door, item], edges: [] } as never as Diagram;
  assert.deepEqual([made, door, item].flatMap((c) => c.rows.map((x) => [x.id, canOpen(doc, c, x)])), [["shut", true], ["run", false], ["open", true], ["width", false], ["worn", false]]);
});

test("a field says what stops its area when a structure has a yes or no for each of the same", () => {
  const r = (id: string, name: string, fieldType: object = { kind: "primitive", name }) => ({ id, group: "Fields", name: id, type: name, fieldType }), card = (id: string, kind: string, rows: object[], more = {}) => ({ id, name: id, kind, position: { x: 0, y: 0 }, rows, ...more }), by = (id: string, key: string) => r(id, "", { kind: "map", key, value: { kind: "primitive", name: "Boolean" } });
  const doc = { cards: [card("Blocking", "enum", [], { list: "blocking" }), card("Mood", "enum", [], { list: "mood" }), card("Structure", "entity", [by("blocks", "Blocking")]), card("Wall", "entity", [r("run", "Line")], { kindOf: "Structure" }), card("Stairs", "entity", [r("spot", "Area")], { kindOf: "Structure" }), card("Hazard", "entity", [r("area", "Area"), { ...by("blockedBy", "Blocking"), stopsArea: true }, by("feels", "Mood")]), card("Item", "entity", [by("worn", "Blocking")])], wires: [], edges: [] } as never as Diagram;
  assert.deepEqual(doc.cards.flatMap((c) => c.rows.filter((x) => canStopArea(doc, c, x)).map((x) => x.id)), ["blockedBy"]);
  const field = doc.cards.find((c) => c.id === "Hazard")!.rows[1]!;
  prune(doc); assert.equal(field.stopsArea, true);
  doc.cards.find((c) => c.id === "Hazard")!.rows.shift(); prune(doc);
  assert.equal(field.stopsArea, undefined);
});

test("what a field can say about light goes by its type and what has it, and goes when that does; a color can be what something starts with", () => {
  const r = (id: string, name: string, more = {}) => ({ id, group: "Fields", name: id, type: name, fieldType: { kind: "primitive", name }, ...more }), card = (id: string, rows: object[], more = {}) => ({ id, name: id, kind: "entity", position: { x: 0, y: 0 }, rows, ...more });
  const doc = { cards: [card("Level", [r("scale", "Number", { app: true }), r("illumination", "Number"), r("background", "Color")], { app: "level" }), card("Light", [r("area", "Area"), r("fallOff", "Number", { light: "fades" }), r("color", "Color", { light: "color" }), r("name", "Text")], { values: { color: "#ffd27f", name: 5 } }), card("Item", [r("weight", "Number"), r("dye", "Color")])], wires: [], edges: [] } as never as Diagram;
  const light = doc.cards[1]!;
  assert.deepEqual(doc.cards.flatMap((c) => c.rows.flatMap((x) => { const is = lightFor(doc, c, x); return is ? [[x.id, is]] : []; })), [["illumination", "without"], ["fallOff", "fades"], ["color", "color"]]);
  prune(doc);
  assert.deepEqual([light.rows.map((x) => x.light), light.values, startFields(doc, light).find((f) => f.key === "color")?.typed], [[undefined, "fades", "color", undefined], { color: "#ffd27f" }, "Color"]);
  light.rows.shift(); prune(doc);
  assert.deepEqual(light.rows.map((x) => x.light), [undefined, undefined, undefined]);
});
