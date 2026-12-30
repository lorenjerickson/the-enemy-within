import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import { boardOf } from "../lib/level-board";
import { effectWords, lightAt, lightIn, lightWords, partsOf } from "../lib/level-lights";
import { piecesOf, startsAs, stopsOf } from "../lib/map-editor";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", from: [], of: [], choices: [], many: false, keys: null, starts: null, ...more });
const lamp = [blank("name", "text"), blank("on", "yes-no", { light: "on", starts: true }), blank("area", "area", { stoppedBy: ["blocking/light"] }), blank("color", "color", { light: "color" }), blank("effects", "pick", { of: ["effect", "flicker"], many: true })];
const can: HeldList["can"] = [{ id: "level", name: "Level", onMap: false, blanks: [blank("lights", "pick", { of: ["lamp"], many: true, place: "placed" }), blank("hazards", "pick", { of: ["gas"], many: true, place: "placed" }), blank("dark", "number", { light: "without" })] },
  { id: "lamp", name: "Light", onMap: false, blanks: lamp }, { id: "gas", name: "Hazard", onMap: false, blanks: [blank("area", "area")] }, { id: "effect", name: "Light Effect", onMap: false, general: true, blanks: [] }, { id: "flicker", name: "Flicker", onMap: false, does: "dims", blanks: [blank("strength", "number", { effect: "amount" })] }];
const t = (id: string, is: string, values = {}, more = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [], ...more }) as HeldList["things"][number];
const area = { shape: "circle", radius: 30, x: 5, y: 6, facing: 0 }, level = t("inn", "level", { lights: ["hearth", "out"], hazards: ["fog"], dark: 0.2 });
const lists: HeldList[] = [{ key: "*", label: "", can, things: [level, t("hearth", "lamp", { area, name: "Hearth", effects: ["b", "a"] }), t("out", "lamp", { area, on: false }), t("fog", "gas", { area }), t("a", "flicker", { strength: 0.2 }), t("b", "flicker"), t("Torch", "flicker", {}, { in: "s", template: true })] }];

test("a level's lights and the effects they have are changed in the map editor, and what's a danger there isn't yet", () => {
  const { kinds, effects, pieces } = piecesOf(lists, can, level);
  assert.deepEqual(kinds.map((k) => [k.is, k.layer, k.line, k.effects, stopsOf(k, { values: {} })]), [["lamp", "Lighting", "area", "effects", ["blocking/light"]]]);
  assert.deepEqual([effects.map((k) => [k.is, k.does, k.copies.map((c) => c.name)]), pieces.map((p) => [p.key, p.in])], [[["flicker", "dims", ["Torch"]]], [["hearth", undefined], ["b", "hearth"], ["a", "hearth"], ["out", undefined]]]);
  const fresh = { key: "new", is: "flicker", in: "hearth", thing: null, values: {} };
  assert.deepEqual([partsOf(pieces[0]!, [fresh, ...pieces].reverse(), "effects").map((p) => p.key), partsOf(pieces[3]!, pieces, "effects")], [["b", "a", "new"], []], "in the order it has them, and what isn't saved yet last");
});
test("the level's page leaves lights and how dark it is to the map, and still has what else goes there", () => {
  const b = boardOf(lists, can, level);
  assert.deepEqual([b.drawn, b.tools.map((x) => x.is), b.without], [["lights", "dark"], ["gas"], 0.2]);
  assert.deepEqual(b.placed.map((x) => x.light), [{ effects: [{ does: "dims" }, { does: "dims", amount: 0.2 }] }, { off: true }, undefined]);
});
test("a light is on until it says it isn't, and one from before that could be said is on", () => {
  assert.deepEqual([{}, { on: true }, { on: null }, { on: false }].map((values) => lightIn(lamp, values as HeldList["things"][number]["values"], [])?.off), [undefined, undefined, undefined, true]);
  assert.deepEqual([lightIn(lamp.filter((b) => b.key !== "on"), {}, []), lightIn([blank("area", "area")], {}, [])], [{}, undefined]);
});
test("a light that's clicked down is as big as the last of its shape, or as the original's were", () => {
  assert.deepEqual(lightAt("circle", { x: 1, y: 2 }, 5), { shape: "circle", radius: 20, x: 1, y: 2, facing: 0 });
  const cone = { shape: "cone" as const, length: 40, width: 12, x: 9, y: 9, facing: 90 };
  assert.deepEqual([lightAt("cone", { x: 1, y: 2 }, 5, cone), lightAt("line", { x: 1, y: 2 }, 5, cone)], [{ ...cone, x: 1, y: 2 }, { shape: "line", length: 30, x: 1, y: 2, facing: 0 }]);
  const k = piecesOf(lists, can, level).kinds[0]!;
  assert.deepEqual(startsAs(k, "inn", lightAt("circle", { x: 1, y: 2 }, 5)), { name: null, on: true, area: { shape: "circle", radius: 20, x: 1, y: 2, facing: 0 }, color: null, effects: null });
});
test("a light and what an effect does to it are told in words", () => {
  const far = (n: number) => `${n} ft`, circle = area as never;
  assert.deepEqual([lightWords(circle, { effects: [{ does: "dims" }] }, far), lightWords(circle, { effects: [{ does: "dims" }, { does: "off" }] }, far), lightWords(circle, { off: true, effects: [{ does: "dims" }] }, far), lightWords(null, {}, far)], ["Circle, 30 ft, flickers", "Circle, 30 ft, 2 effects", "Circle, 30 ft, off", "not placed"]);
  assert.deepEqual([effectWords("dims", "amount", null).words, effectWords("dims", "rate", undefined).words, effectWords("color", "rate", 0.25).words, effectWords("off", "amount", 0.5).words, effectWords("color", "takes", 1).words], ["dims by up to 45%", "8 a second", "every 4 seconds", "off 50% of the time", "1 second"]);
});
