import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import { boardOf } from "../lib/level-board";
import { lookOf, terrainWords } from "../lib/level-terrain";
import { piecesOf, stateOf } from "../lib/map-editor";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", from: [], of: [], choices: [], many: false, keys: null, starts: null, ...more });
const blocks = blank("blocks", "yes-no", { keys: ["movement", "vision"], keyed: "blocking", ground: true }), soil = [blank("type", "choice", { choices: ["water", "mud"] }), blank("area", "area"), blocks];
const can: HeldList["can"] = [{ id: "level", name: "Level", onMap: false, blanks: [blank("terrain", "pick", { of: ["soil"], many: true, place: "placed" }), blank("hazards", "pick", { of: ["gas"], many: true, place: "placed" })] }, { id: "soil", name: "Terrain", onMap: true, blanks: soil }, { id: "gas", name: "Hazard", onMap: true, danger: "hazard", blanks: [blank("area", "area"), blocks] }];
const t = (id: string, is: string, values = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [] }) as HeldList["things"][number];
const area = { shape: "circle", radius: 30, x: 5, y: 6, facing: 0 }, level = t("inn", "level", { terrain: ["pond"], hazards: ["smoke"] });
const lists: HeldList[] = [{ key: "*", label: "", can, things: [level, t("pond", "soil", { area, type: "water", blocks: { vision: true } }), t("smoke", "gas", { area, blocks: { vision: true } })] }];

test("a level's terrain is changed in the map editor, in a layer of its own, and a hazard, whatever it has, is still a hazard: what it blocks is its effects’", () => {
  const { kinds, pieces } = piecesOf(lists, can, level), of = (is: string) => kinds.find((k) => k.is === is)!;
  assert.deepEqual([kinds.map((k) => [k.is, k.layer, k.parts]), pieces.map((p) => [p.key, stateOf(of(p.is), p).blocks])], [[["soil", "Terrain", undefined], ["gas", "Hazards", undefined]], [["pond", ["blocking/vision"]], ["smoke", ["blocking/vision"]]]]);
  const b = boardOf(lists, can, level);
  assert.deepEqual([b.drawn, b.tools, b.placed.map((x) => [x.thing.id, x.ground, x.blocks])], [["terrain", "hazards"], [], [["pond", true, ["blocking/vision"]], ["smoke", undefined, []]]]);
});
test("each sort of ground has a look of its own, and terrain is told in words", () => {
  assert.deepEqual(["Water", "Mud", "Undergrowth", "Rubble"].map((s) => lookOf(s).marks), ["waves", "dots", "tufts", "stones"]);
  assert.deepEqual([lookOf("Aether"), new Set(["Water", "Mud", "Undergrowth", "Rubble", "Ice", "Lava"].map((s) => lookOf(s).color)).size], [lookOf("aether"), 6]);
  assert.deepEqual([terrainWords("Undergrowth", area as never, ["b/vision"]), terrainWords("Water", null, []), terrainWords(null, area as never, ["b/vision", "b/light"])], ["Undergrowth, blocks vision", "Water, not placed", "Blocks 2 things"]);
});
