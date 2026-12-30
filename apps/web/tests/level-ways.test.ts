import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { startsAs, structuresOf } from "../lib/map-editor";
import { boardOf } from "../lib/level-board";
import { fitted, waysOf } from "../lib/level-ways";

type Thing = HeldList["things"][number];
const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", choices: [], many: false, keys: null, starts: null, of: [], from: [], ...more });
const t = (id: string, is: string, values: object, name = id) => ({ id, in: "*", is, what: is, name, revision: 1, values, onMaps: [] }) as never as Thing;
const level: HeldBlank = blank("from", "pick", { of: ["Level"], leads: "from" });
const can: HeldList["can"] = [{ id: "Level", name: "Level", onMap: false, blanks: [blank("picture", "media", { place: "picture" }), blank("scale", "number", { place: "scale" }), blank("structures", "pick", { of: ["Wall", "Stairs"], many: true, place: "placed" })] }, { id: "Wall", name: "Wall", onMap: false, blanks: [blank("line", "line")] },
  { id: "Stairs", name: "Stairs", onMap: false, blanks: [blank("line", "line"), level, { ...level, key: "to", leads: "to" }, blank("both", "yes-no", { leads: "both", starts: true })] }];
const line = (x: number) => ({ points: [{ x, y: 5 }, { x: x + 4, y: 5 }] });
const world = (street: Thing[], cellar: Thing[]) => { const on = (id: string, of: Thing[]) => t(id, "Level", { picture: id + ".png", scale: 100, structures: of.map((x) => x.id) }), levels = [on("Street", street), on("Cellar", cellar)] as const; return { lists: [{ key: "*", label: "", can, things: [...levels, ...street, ...cellar] }] as HeldList[], street: levels[0], cellar: levels[1] }; };

test("each way off a level says where it leads and what it comes out at, and nothing's said on the other level of one that has a way back", () => {
  const w = world([t("down", "Stairs", { line: line(10), to: "Cellar" }), t("wall", "Wall", { line: line(0) })], [t("up", "Stairs", { line: line(12), to: "Street" }), t("far", "Stairs", { line: line(90), to: "Street" })]);
  assert.deepEqual(waysOf(w.lists, can, w.street), { ways: [{ id: "down", name: "down", to: { id: "Cellar", name: "Cellar" }, both: true, out: { at: { x: 14, y: 5 }, by: "up" }, by: { id: "up", name: "up" } }], coming: [] });
});

test("a missing way back is said on both levels, with what would lead back from the same position", () => {
  const w = world([t("down", "Stairs", { line: line(98), to: "Cellar", from: "Cellar" }, "Stairs")], []), url = (x: string) => "/" + x;
  const back = { in: { thing: "Cellar", field: "structures", under: null }, is: "Stairs", at: "line", values: { line: line(98), from: "Cellar", to: "Street", both: true }, url: "/Cellar.png", across: 100 };
  const [here, there] = [waysOf(w.lists, can, w.street, url), waysOf(w.lists, can, w.cellar, url)];
  assert.deepEqual([here.ways[0]!.name, here.ways[0]!.out, here.ways[0]!.back, there.coming], ["Stairs", "missing", back, [{ id: "down", name: "Stairs", from: { id: "Street", name: "Street" }, at: { x: 100, y: 5 }, back }]]);
  assert.deepEqual(fitted(back, 60, 3), { ...back.values, line: { points: [{ x: 56, y: 3 }, { x: 60, y: 3 }] } });
});

test("one way lands at the same position on the other level, and is on its picture; one that leads nowhere says so", () => {
  const w = world([t("chute", "Stairs", { line: line(10), to: "Cellar", both: false }), t("new", "Stairs", { line: line(20) })], []);
  assert.deepEqual(waysOf(w.lists, can, w.street).ways.map((x) => [x.id, x.to?.id, x.out, x.back]), [["chute", "Cellar", { at: { x: 12, y: 5 } }, undefined], ["new", undefined, null, undefined]]);
  assert.deepEqual(waysOf(w.lists, can, w.cellar).coming, [{ id: "chute", name: "chute", from: { id: "Street", name: "Street" }, at: { x: 12, y: 5 } }]);
});

test("what's put on a level to lead off it is on that level from the start, and is told by where it leads", () => {
  const w = world([t("down", "Stairs", { line: line(10), to: "Cellar" }), t("new", "Stairs", { line: line(20) }), t("wall", "Wall", { line: line(0) })], []), b = boardOf(w.lists, can, w.street), { kinds } = structuresOf(w.lists, can, w.street), points = [{ x: 1, y: 1 }, { x: 2, y: 1 }];
  assert.deepEqual([kinds.map((k) => [k.name, startsAs(k, "Street", points).from]), b.placed.map((x) => x.leads)], [[["Wall", undefined], ["Stairs", "Street"]], ["Cellar", null, undefined]]);
});
