import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import { broken, calledIn, drawnOf, flipped, slid, stateOf, straight, structuresOf, wallAt } from "../lib/map-editor";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", from: [], of: [], choices: [], many: false, keys: null, starts: null, ...more });
const keys = ["movement", "light"], own = [blank("name", "text"), blank("line", "line"), blank("blocks", "yes-no", { keys, keyed: "blocking", starts: { movement: true, light: true } })];
const shuts = [blank("openable", "yes-no", { shuts: "openable", starts: true }), blank("open", "yes-no", { opens: true, starts: false }), blank("locked", "yes-no", { shuts: "locked", starts: false })];
const can: HeldList["can"] = [{ id: "level", name: "Level", onMap: false, blanks: [blank("structures", "pick", { of: ["door", "stairs", "wall", "light"], many: true, place: "placed" })] },
  { id: "door", name: "Door", onMap: false, structure: "door", blanks: [...own, ...shuts] }, { id: "wall", name: "Wall", onMap: false, structure: "wall", blanks: own }, { id: "stairs", name: "Level Transition", onMap: false, structure: "levelTransition", blanks: own }, { id: "light", name: "Light", onMap: false, blanks: [blank("area", "area")] }];
const t = (id: string, is: string, values = {}, more = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [], ...more }) as HeldList["things"][number];
const at = (x: number, y: number) => ({ x, y });

test("what can be drawn on a level is what's a line there, walls first, and each can be a copy of the world's own", () => {
  const level = t("inn", "level", { structures: ["d", "l", "w"] }), { kinds, pieces } = structuresOf([{ key: "*", label: "", can, things: [level, t("d", "door"), t("w", "wall"), t("l", "light"), t("Oak", "door", {}, { in: "s", template: true })] }], can, level);
  assert.deepEqual([kinds.map((k) => [k.is, k.copies.map((c) => c.name)]), pieces.map((p) => p.key)], [[["wall", []], ["door", ["Oak"]], ["stairs", []]], ["d", "w"]]);
});

test("a wall is drawn but for where a door or a window is in it, wherever its corners are", () => {
  const wall = [at(0, 0), at(20, 0), at(20, 10)];
  assert.deepEqual(drawnOf(wall, [[at(5, 0), at(9, 0)]]), [[at(0, 0), at(5, 0)], [at(9, 0), at(20, 0)], [at(20, 0), at(20, 10)]]);
  assert.deepEqual([drawnOf(wall, []), drawnOf(wall, [[at(5, 3), at(9, 3)]]).length], [[wall], 2]);
});

test("a door goes to the nearest wall, slides along it no farther than its end, and stays the way round it was", () => {
  const walls = [[at(0, 0), at(20, 0)], [at(0, 10), at(20, 10)]];
  assert.deepEqual([wallAt(at(5, 1), walls, 2)?.at, wallAt(at(5, 5), walls, 2)], [at(5, 0), undefined]);
  assert.deepEqual([slid([at(8, 0), at(4, 0)], at(100, 1), walls, 200, 50, 50), slid([at(4, 0), at(8, 0)], at(2, 9), walls, 2, 50, 50)], [[at(20, 0), at(16, 0)], [at(6, 10), at(10, 10)]]);
  assert.deepEqual(slid([at(4, 0), at(8, 0)], at(0, 5), walls, 2, 50, 50), [at(4, 5), at(8, 5)]);
});

test("a line is broken where it's clicked, but not at its end; one that's kept straight goes across or down", () => {
  assert.deepEqual([broken([at(0, 0), at(20, 0), at(20, 10)], at(20.4, 4)), broken([at(0, 0), at(20, 0)], at(-1, 0))], [[[at(0, 0), at(20, 0), at(20, 4)], [at(20, 4), at(20, 10)]], null]);
  assert.deepEqual([straight(at(0, 0), at(9, 3)), straight(at(0, 0), at(2, 3))], [at(9, 0), at(0, 3)]);
});

test("an open door blocks nothing and isn't locked, a locked one isn't open, and one that can't be opened is neither", () => {
  const level = t("inn", "level"), k = structuresOf([{ key: "*", label: "", can, things: [level] }], can, level).kinds.find((x) => x.is === "door")!, [openable, open, locked] = shuts as [HeldBlank, HeldBlank, HeldBlank];
  const unlocked = flipped(k, { name: "Front door", locked: true }, open, true), shut = flipped(k, unlocked, locked, true), fixed = flipped(k, shut, openable, false);
  assert.deepEqual([unlocked, shut, fixed].map((values) => [stateOf(k, { values }), calledIn(k, { values })]), [
    [{ open: true, locked: false, blocks: [] }, "Door “Front door”, open"], [{ open: false, locked: true, blocks: ["blocking/movement", "blocking/light"] }, "Door “Front door”, locked"], [{ open: false, locked: false, blocks: ["blocking/movement", "blocking/light"] }, "Door “Front door”"]]);
});
