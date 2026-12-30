import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import { boardOf } from "../lib/level-board";
import { areaWords, broughtTo, colorOf, hazardWords, sortOf, typeIn } from "../lib/level-hazards";
import { partsOf } from "../lib/level-lights";
import { piecesOf, stateOf, stopsOf } from "../lib/map-editor";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", from: [], of: [], choices: [], many: false, keys: null, starts: null, ...more });
const gas = [blank("name", "text"), blank("visualEffect", "choice"), blank("type", "choice"), blank("area", "area"), blank("blockedBy", "yes-no", { keys: ["movement", "vision"], keyed: "blocking", stopsArea: true }), blank("blocks", "yes-no", { keys: ["movement", "vision"], keyed: "blocking", ground: true }), blank("trigger", "pick", { of: ["wire"], many: true })];
const wire = [blank("name", "text"), blank("triggerType", "choice"), blank("area", "area")];
const can: HeldList["can"] = [{ id: "level", name: "Level", onMap: false, blanks: [blank("hazards", "pick", { of: ["gas"], many: true, place: "placed" }), blank("triggers", "pick", { of: ["wire"], many: true, place: "placed" }), blank("zones", "pick", { of: ["zone"], many: true, place: "placed" })] },
  { id: "gas", name: "Hazard", onMap: true, danger: "hazard", blanks: gas }, { id: "wire", name: "Trigger", onMap: true, danger: "trigger", blanks: wire }, { id: "zone", name: "Zone", onMap: true, blanks: [blank("area", "area")] }];
const t = (id: string, is: string, values = {}, more = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [], ...more }) as HeldList["things"][number];
const area = { shape: "circle", radius: 30, x: 5, y: 6, facing: 0 }, level = t("inn", "level", { hazards: ["vent", "fire"], triggers: ["alone"], zones: ["z"] });
const lists: HeldList[] = [{ key: "*", label: "", can, things: [level, t("vent", "gas", { area, type: "poison", blockedBy: { movement: true, vision: false }, trigger: ["b", "a"], blocks: { vision: true } }), t("fire", "gas", { area, trigger: ["a"] }), t("a", "wire", { area }), t("b", "wire"), t("alone", "wire", { area }), t("z", "zone", { area }), t("Fog", "gas", {}, { in: "hazards", template: true })] }];

test("a level's hazards and what sets each off are changed in the map editor, a trigger under the first that has it", () => {
  const { kinds, parts, pieces } = piecesOf(lists, can, level);
  assert.deepEqual([kinds.map((k) => [k.is, k.layer, k.line, k.parts, k.copies.map((c) => c.name)]), parts.map((k) => [k.is, k.layer, k.line])], [[["gas", "Hazards", "area", "trigger", ["Fog"]]], [["wire", "Hazards", "area"]]]);
  assert.deepEqual([pieces.map((p) => [p.key, p.in]), partsOf(pieces[0]!, pieces, "trigger").map((p) => p.key)], [[["vent", undefined], ["b", "vent"], ["a", "vent"], ["fire", undefined]], ["b", "a"]]);
  assert.deepEqual(pieces.filter((p) => p.is === "gas").map((p) => stopsOf(kinds[0]!, p)), [["blocking/movement"], []]);
  assert.deepEqual(pieces.filter((p) => p.is === "gas").map((p) => stateOf(kinds[0]!, p).blocks), [["blocking/vision"], []], "and what each blocks itself");
});
test("the level's page leaves its hazards to the map, and still has a trigger that's there by itself", () => {
  const b = boardOf(lists, can, level);
  assert.deepEqual([b.drawn, b.tools.map((x) => x.is), b.placed.map((x) => x.danger)], [["hazards"], ["wire", "zone"], ["hazard", "hazard", "trigger", undefined]]);
  assert.deepEqual(b.placed.slice(0, 2).map((x) => [x.blocks, x.ground]), [[["blocking/vision"], undefined], [[], undefined]]);
});
test("a hazard is told by its type, in a color of its own", () => {
  const k = piecesOf(lists, can, level).kinds[0]!;
  assert.deepEqual([typeIn(gas)?.key, typeIn(gas.filter((b) => b.key !== "type"))?.key, sortOf(k, { values: { type: "poison" } }), sortOf(k, { values: {} })], ["type", "visualEffect", "Poison", null]);
  const words = ["Poison", "Electricity", "Acid", "Smoke", "Necrotic", "Heat", "Cold", "Movement"].map(colorOf);
  assert.deepEqual([new Set(words).size, colorOf("Movement") === colorOf("movement"), colorOf(null)], [8, true, "#ffc857"]);
});
test("a hazard and a trigger are told in words", () => {
  const far = (n: number) => `${n} ft`, circle = area as never;
  assert.deepEqual([hazardWords("Poison", circle, 2), hazardWords("Poison", circle, 1), hazardWords(null, null, 0), areaWords(circle, far), areaWords(null, far)], ["Poison, 2 triggers", "Poison, 1 trigger", "not placed", "Circle, 30 ft", "no area yet"]);
});
test("a trigger that's copied with its hazard is as far from it as it was", () => {
  const vent = { shape: "circle" as const, radius: 5, x: 10, y: 10, facing: 0 }, line = { shape: "line" as const, length: 6, x: 20, y: 10, facing: 90 };
  assert.deepEqual([broughtTo(line, vent, { ...vent, x: 40, y: 5 }), broughtTo(line, vent, { shape: "line", length: 10, x: 0, y: 0, facing: 0 })], [{ ...line, x: 50, y: 5 }, { ...line, x: 15, y: 0 }]);
});
