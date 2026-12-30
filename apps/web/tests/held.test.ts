import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldAsks, HeldBlank, HeldList } from "@wanderlust/contracts";
import { downOf, far, roundLength } from "../lib/level-scale";
import { cornersOf, dragged, gripsOf, pulled } from "../lib/level-areas";
import { bent, cornersAndMiddles, halfway, joined, shifted, snapped } from "../lib/level-lines";
import { boardOf, startOn, within } from "../lib/level-board";
import { savedAs, givesFor, goesToo, nameIn, wayTo, pickedBy, picksFor, shown, typedFrom, valuesFrom } from "../lib/held.ts";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", choices: [], many: false, keys: null, starts: null, from: [], of: [], ...more });
const blanks = [blank("name", "text"), blank("strength", "number", { starts: 10 }), blank("inspired", "yes-no"), blank("scores", "number", { keys: ["STR", "DEX"], starts: { STR: 10 } }), blank("tongues", "text", { many: true }), blank("skills", null)];

test("a new one's form shows what its entity starts as", () => {
  assert.deepEqual(typedFrom(blanks, {}), { name: "", strength: "10", inspired: "", scores: { STR: "10", DEX: "" }, tongues: [] });
});

test("everything on the form is saved: cleared is nothing, no and 0 are values, an empty place in a list isn't there", () => {
  const values = valuesFrom(blanks, { name: "Annika", strength: "", inspired: "no", scores: { STR: "0", DEX: "" }, tongues: ["Elvish", ""] });
  assert.deepEqual(values, { name: "Annika", strength: null, inspired: false, scores: { STR: 0, DEX: null }, tongues: ["Elvish"] });
  assert.deepEqual(typedFrom(blanks, values), { name: "Annika", strength: "", inspired: "no", scores: { STR: "0", DEX: "" }, tongues: ["Elvish"] }, "what was cleared stays cleared");
});

test("a field that picks offers what World's lists have of it, and a thing knows what has it picked", () => {
  const skills = blank("skills", "pick", { many: true, from: [{ key: "skills", label: "Skills" }], of: ["skill"] }), rival = blank("rival", "pick", { from: [{ key: "pcs", label: "Characters" }], of: ["pc"] });
  const thing = (id: string, is: string, name: string, values = {}) => ({ id, in: is === "pc" ? "pcs" : "skills", is, name, what: is, revision: 1, values, onMaps: [] });
  const lists: HeldList[] = [
    { key: "pcs", label: "Characters", can: [{ id: "pc", name: "Character", onMap: true, blanks: [skills, rival] }], things: [thing("a", "pc", "Annika", { skills: ["s1"], rival: null }), thing("b", "pc", "Bram", { skills: [], rival: "a" })] },
    { key: "skills", label: "Skills", can: [{ id: "skill", name: "Skill", onMap: false, blanks: [] }], things: [thing("s1", "skill", "Arcana"), thing("x", "other", "Other")] }];
  assert.deepEqual(picksFor(lists, [skills, rival]), { skills: [{ id: "s1", name: "Arcana" }], rival: [{ id: "a", name: "Annika" }, { id: "b", name: "Bram" }] });
  assert.deepEqual([pickedBy(lists, "s1"), pickedBy(lists, "a"), pickedBy(lists, "b")], [["Annika (skills)"], ["Bram (rival)"], []]);
  assert.deepEqual(valuesFrom([skills, rival], { skills: ["s1", ""], rival: "" }), { skills: ["s1"], rival: null });
});

test("a Media field keeps the ids of what's chosen; one with nothing chosen isn't in its list", () => {
  const one = blank("portrait", "media"), several = blank("gallery", "media", { many: true });
  assert.deepEqual(typedFrom([one, several], { portrait: "m1", gallery: ["m2", "m1"] }), { portrait: "m1", gallery: ["m2", "m1"] });
  assert.deepEqual(valuesFrom([one, several], { portrait: "", gallery: ["m2", ""] }), { portrait: null, gallery: ["m2"] });
});

test("what can be picked from several of World's lists is one list by name", () => {
  const thing = (id: string, name: string) => ({ id, in: "a", is: "pc", name, what: "pc", revision: 1, values: {}, onMaps: [] }), list = (key: string, ...things: ReturnType<typeof thing>[]): HeldList => ({ key, label: key, can: [], things });
  const friend = blank("friend", "pick", { from: [{ key: "a", label: "A" }, { key: "b", label: "B" }], of: ["pc"] });
  assert.deepEqual(picksFor([list("a", thing("1", "Cora"), thing("2", "Tomas")), list("b", thing("3", "annika"), thing("4", "Mira"))], [friend]).friend!.map((x) => x.name), ["annika", "Cora", "Mira", "Tomas"]);
});

test("a condition keeps what each of its inputs is given: the system's or one drawn here, without what the app gives or what it no longer takes", () => {
  const ways = [blank("success", "condition"), blank("failure", "condition")], drawn = { name: "Too late", inputs: [{ id: "most", name: "most", type: "int" }, { id: "run", name: "run", type: "run" }, { id: "all", name: "all", type: "item[]" }], graph: { nodes: [] }, examples: [] };
  const asks: HeldAsks = { conditions: [{ id: "found", name: "Found", inputs: [{ id: "item", name: "item", type: "item" }] }], types: { item: blank("", "pick", { from: [{ key: "items", label: "Items" }], of: ["item"] }), int: blank("", "number"), run: blank("", null, { app: "run" }), "item[]": blank("", null) } };
  const values = { success: { condition: "found", with: { item: "ring" } }, failure: { drawn, with: { most: 3, all: null } } }, typed = typedFrom(ways, values);
  assert.deepEqual([typed.success, (typed.failure as { with: object }).with], [{ asks: { condition: "found" }, with: { item: "ring" } }, { most: "3", all: "" }]);
  assert.deepEqual(valuesFrom(ways, typed, asks), values);
  assert.deepEqual(valuesFrom(ways, { success: null, failure: { asks: { drawn }, with: { most: "0", gone: "x" } } }, asks), { success: null, failure: { drawn, with: { most: 0, all: null } } });
  const goal = { id: "g", in: "goals", is: "goal", name: "Goal", what: "Goal", revision: 1, values, onMaps: [] }, ring = { ...goal, id: "ring", in: "items", is: "item", name: "Ring", values: {} };
  const lists: HeldList[] = [{ key: "goals", label: "Goals", can: [{ id: "goal", name: "Goal", onMap: false, blanks: ways }], things: [goal] }, { key: "items", label: "Items", can: [{ id: "item", name: "Item", onMap: false, blanks: [] }], things: [ring] }];
  assert.deepEqual([pickedBy(lists, "ring"), givesFor(lists, asks).item], [["Goal (success)"], [{ id: "ring", name: "Ring" }]]);
});

test("what lives in another thing is found from it, called by it when it has no name, and goes with it", () => {
  const to = (key: string, of: string, many = false) => blank(key, "pick", { of: [of], holds: of, many }), can = [{ id: "place", name: "Location", onMap: false, blanks: [to("places", "place", true), to("map", "map")] }, { id: "map", name: "Map", onMap: false, blanks: [to("levels", "level", true)] }, { id: "level", name: "Level", onMap: false, blanks: [] }];
  const t = (id: string, is: string, what: string, name: string, values = {}) => ({ id, in: "*", is, what, name, revision: 1, values, onMaps: [] });
  const lists: HeldList[] = [{ key: "", label: "", can: [{ id: "world", name: "World", onMap: false, blanks: [to("location", "place")] }], things: [t("w", "world", "World", "World", { location: "r" })] },
    { key: "*", label: "", can, things: [t("m", "map", "Map", "Map", { levels: ["a"] }), t("n", "map", "Map", "Map"), t("r", "place", "Location", "Faerun", { places: ["s"], map: "m" }), t("s", "place", "Location", "Town", { places: [], map: null }), t("a", "level", "Level", "Street")] }];
  const all = lists[1]!.things;
  assert.deepEqual([wayTo(lists, "a").map((x) => x.id), nameIn(lists, all[0]!), nameIn(lists, all[1]!), nameIn(lists, all[4]!)], [["w", "r", "m"], "Map (Faerun)", "Map", "Street"]);
  assert.deepEqual([goesToo(lists, "r").map((x) => x.id), goesToo(lists, "s")], [["m", "s", "a"], []]);
  assert.deepEqual(picksFor(lists, can[0]!.blanks).map!.map((x) => x.name), ["Map", "Map (Faerun)"]);
});

test("a location is offered its own levels and those at no other", () => {
  const levels = blank("levels", "pick", { of: ["level"], holds: "Level", many: true, place: "levels" }), t = (id: string, is: string, values = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [] });
  const lists: HeldList[] = [{ key: "*", label: "", can: [{ id: "place", name: "Location", onMap: false, blanks: [levels] }], things: [t("town", "place", { levels: ["street"] }), t("fort", "place", { levels: ["yard"] }), t("street", "level"), t("yard", "level"), t("spare", "level")] }];
  assert.deepEqual([picksFor(lists, [levels], "town").levels!.map((x) => x.id), picksFor(lists, [levels]).levels!.map((x) => x.id)], [["spare", "street"], ["spare"]]);
});

test("a level's picture measures by how far across it is", () => {
  assert.deepEqual([downOf(120, { width: 3000, height: 2000 }), [0.7, 1, 9.9, 23, 140, 5000].map(roundLength), far(80, "ft"), far(1234.56, "m")], [80, [0.5, 1, 5, 20, 100, 5000], "80 ft", "1,234.6 m"]);
});

test("of a template there's what to copy and the thing's own, and once it's saved the copy is where it was picked", () => {
  const gear = blank("gear", "pick", { of: ["item"], holds: "Item", many: true }), t = (id: string, where: string, is: string, more = {}) => ({ id, in: where, is, what: is, name: id, revision: 1, values: {}, onMaps: [], ...more });
  const lists: HeldList[] = [{ key: "*", label: "", can: [{ id: "pc", name: "Character", onMap: false, blanks: [gear] }, { id: "item", name: "Item", onMap: false, blanks: [] }], things: [t("Ann", "*", "pc", { values: { gear: ["Own"] } }), t("Bo", "*", "pc", { values: { gear: ["Bos"] } }),
    t("Sword", "items", "item", { template: true }), t("Own", "*", "item", { template: true, source: { id: "Sword", name: "Sword" } }), t("Bos", "*", "item", { template: true, source: { id: "Sword", name: "Sword" } })] }];
  assert.deepEqual(picksFor(lists, [gear], "Ann").gear, [{ id: "Sword", name: "A copy of Sword", copy: true }, { id: "Own", name: "Own", own: true }]);
  assert.deepEqual([savedAs("Sword", { gear: ["Own", "Sword"] }, { gear: ["Own", "New"] }), savedAs("Sword", { one: "Sword" }, { one: "New" }), savedAs("Own", { gear: ["Own"] }, { gear: ["Own"] })], ["New", "New", "Own"]);
});

test("a spot is filled in as two numbers, and is nowhere until both are", () => {
  const at = [blank("at", "position")];
  assert.deepEqual([typedFrom(at, { at: { x: 4, y: 0 } }), typedFrom(at, {})], [{ at: { x: "4", y: "0" } }, { at: { x: "", y: "" } }]);
  assert.deepEqual([{ x: "4", y: "0" }, { x: "4", y: "" }].map((v) => valuesFrom(at, { at: v })), [{ at: { x: 4, y: 0 } }, { at: null }]);
});

test("a level's board has what can be put on it and what's there, called by what it is", () => {
  const t = (id: string, where: string, is: string, more = {}) => ({ id, in: where, is, what: is, name: id, revision: 1, values: {}, onMaps: [], ...more });
  const can = [{ id: "level", name: "Level", onMap: false, blanks: [blank("placements", "pick", { of: ["spot"], many: true, place: "placed" }), blank("lights", "pick", { of: ["light"], many: true, place: "placed" }), blank("notes", "pick", { of: ["note"], many: true })] },
    { id: "spot", name: "Placement", onMap: false, blanks: [blank("thing", "pick", { of: ["item", "clue"] }), blank("position", "position")] }, { id: "light", name: "Light", onMap: false, blanks: [blank("at", "position"), blank("reach", "number")] }, { id: "note", name: "Note", onMap: false, blanks: [] }, { id: "item", name: "Item", onMap: false, blanks: [] }];
  const spot = (id: string, thing: string | null, position: object | null) => t(id, "*", "spot", { name: "spot", values: { thing, position } }), level = t("Street", "*", "level", { values: { placements: ["p1", "p2"], lights: ["l1"], notes: [] } });
  const lists: HeldList[] = [{ key: "*", label: "", can, things: [t("Chest", "items", "item", { template: true }), t("Mine", "*", "item", { template: true, name: "Chest", source: { id: "Chest", name: "Chest" } }), spot("p1", "Mine", { x: 3, y: 4 }), spot("p2", null, null), t("l1", "*", "light", { name: "Torch", values: { at: { x: 0, y: 0 } } }), level] }];
  const b = boardOf(lists, can, level);
  assert.deepEqual(b.tools.map((x) => [x.name, x.field, x.key, x.what?.choices.map((c) => c.name)]), [["Placement", "placements", "position", ["A copy of Chest"]], ["Light", "lights", "at", undefined]]);
  assert.deepEqual(b.placed.map((x) => [x.name, x.at]), [["Chest", { x: 3, y: 4 }], ["spot", null], ["Torch", { x: 0, y: 0 }]]);
  assert.deepEqual([within({ x: -3, y: 81.26 }, 120, 80), within({ x: 40.26, y: 12.04 }, 120, 80)], [{ x: 0, y: 80 }, { x: 40.3, y: 12 }]);
});

test("an area is filled in as a shape and that shape's sizes, somewhere or nowhere", () => {
  const at = [blank("area", "area", { starts: { shape: "circle", radius: 20, x: null, y: null, facing: 0 } })], typed = { shape: "cone", length: "15", width: "", radius: "20", x: "4", y: "", facing: "90" };
  assert.deepEqual(typedFrom(at, {}), { area: { shape: "circle", length: "", width: "", radius: "20", x: "", y: "", facing: "0" } });
  assert.deepEqual([valuesFrom(at, { area: typed }), valuesFrom(at, { area: { ...typed, y: "0" } }), valuesFrom(at, { area: { ...typed, shape: "" } })],
    [{ area: { shape: "cone", length: 15, width: null, x: null, y: null, facing: 90 } }, { area: { shape: "cone", length: 15, width: null, x: 4, y: 0, facing: 90 } }, { area: null }]);
});

test("an area is drawn by dragging, and pulled into another size or another way by its grips", () => {
  const o = { x: 10, y: 10 };
  assert.deepEqual([dragged("rectangle", { x: 30, y: 20 }, o), dragged("circle", o, { x: 13, y: 14 }), dragged("line", o, { x: 10, y: 30 }), dragged("cone", o, { x: 0, y: 10 }), dragged("circle", o, { x: 10.2, y: 10 })],
    [{ shape: "rectangle", length: 20, width: 10, x: 20, y: 15, facing: 0 }, { shape: "circle", radius: 5, x: 10, y: 10, facing: 0 }, { shape: "line", length: 20, x: 10, y: 10, facing: 90 }, { shape: "cone", length: 10, width: 10, x: 10, y: 10, facing: 180 }, null]);
  const round = (p: { x: number; y: number }) => [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100], cone = { shape: "cone" as const, length: 20, width: 10, x: 10, y: 10, facing: 90 };
  assert.deepEqual([cornersOf(cone).map(round), gripsOf(cone, 2).map((g) => [g.grip, ...round(g.at)])], [[[10, 10], [15, 30], [5, 30]], [["end", 10, 30], ["side", 5, 30]]]);
  // Narrow and long, or wide and short: neither size follows the other.
  const wide = pulled(cone, "side", { x: -10, y: 30 });
  assert.deepEqual([wide.length, wide.width, wide.facing], [20, 40, 90]);
  assert.deepEqual(pulled(cone, "end", { x: 50, y: 10 }), { ...cone, length: 40, facing: 0 });
  const box = { shape: "rectangle" as const, length: 20, width: 10, x: 0, y: 0, facing: 0 };
  assert.deepEqual([pulled(box, "turn", { x: 0, y: 9 }), pulled({ ...box, facing: 90 }, "corner", { x: -3, y: 15 })], [{ ...box, facing: 90 }, { ...box, facing: 90, length: 30, width: 6 }]);
  for (const shape of ["rectangle", "circle", "line", "cone"] as const) { const a = dragged(shape, o, { x: 25, y: 31 })!; for (const g of gripsOf(a, 3)) { const b = pulled(a, g.grip, g.at); for (const k of ["length", "width", "radius", "facing"] as const) assert.ok(Math.abs((b[k] ?? 0) - (a[k] ?? 0)) <= 1, `${shape} ${g.grip} ${k}: taking hold of a grip changes nothing`); } }
});

test("something with an area is put on a level by drawing it, in the shape it starts as if it has one", () => {
  const t = (id: string, is: string, values: object) => ({ id, in: "*", is, what: is, name: is, revision: 1, values, onMaps: [] }) as never as HeldList["things"][number], area = (starts: object | null) => blank("area", "area", { starts: starts as never });
  const can = [{ id: "level", name: "Level", onMap: false, blanks: [blank("terrain", "pick", { of: ["Terrain", "Mud"], many: true, place: "placed" })] }, { id: "Terrain", name: "Terrain", onMap: false, blanks: [area(null), blank("leads", "pick", { of: ["level"] })] }, { id: "Mud", name: "Mud", onMap: false, blanks: [area({ shape: "circle", radius: 5, x: null, y: null, facing: 0 })] }];
  const level = { ...t("street", "level", { terrain: ["a", "b", "c"] }), name: "Street" }, here = { shape: "line", length: 5, x: 1, y: 2, facing: 0 };
  const b = boardOf([{ key: "*", label: "", can, things: [level, t("a", "Terrain", { area: here }), t("b", "Terrain", { area: { ...here, x: null, y: null } }), t("c", "Mud", { area: { ...here, length: null } })] }], can, level);
  assert.deepEqual(b.tools.map((x) => [x.name, x.key, x.area, x.what]), [["Terrain", "area", "", null], ["Mud", "area", "circle", null]]);
  assert.deepEqual(b.placed.map((x) => [x.name, x.at, x.area]), [["Terrain", { x: 1, y: 2 }, here], ["Terrain", null, undefined], ["Mud", null, undefined]]);
});

test("a line is filled in as its points, and is one from two of them", () => {
  const at = [blank("run", "line")], points = [{ x: 1, y: 2 }, { x: 3, y: 0 }];
  assert.deepEqual([typedFrom(at, { run: { points } }), typedFrom(at, {})], [{ run: ["1", "2", "3", "0"] }, { run: [] }]);
  assert.deepEqual([["1", "2", "3", "0"], ["1", "2", "3", ""], ["1", "2", "", "", "3", "0"], []].map((t) => valuesFrom(at, { run: t }).run), [{ points }, null, { points }, null]);
});

test("a wall meets another at its corner or along it, turns corners, and stays on the picture", () => {
  const wall = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }];
  assert.deepEqual([snapped({ x: 19, y: 1 }, [wall], 2), snapped({ x: 8, y: 1.5 }, [wall], 2), snapped({ x: 8, y: 3 }, [wall], 2), snapped({ x: 1.26, y: 3 }, [], 2)], [{ x: 20, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 3 }, { x: 1.3, y: 3 }]);
  assert.deepEqual(cornersAndMiddles(wall).map((g) => [g.grip, g.at.x, g.at.y]), [["between 0", 10, 0], ["between 1", 20, 5], ["corner 0", 0, 0], ["corner 1", 20, 0], ["corner 2", 20, 10]]);
  assert.deepEqual([bent(wall, "between 0", { x: 10, y: 5 }), bent(wall, "corner 2", { x: 30, y: 9 }), bent(wall, "corner 1", wall[2]!)], [[wall[0], { x: 10, y: 5 }, wall[1], wall[2]], [wall[0], wall[1], { x: 30, y: 9 }], [wall[0], wall[2]]]);
  assert.deepEqual(bent(wall.slice(0, 2), "corner 1", wall[0]!), wall.slice(0, 2), "two points stay two");
  assert.deepEqual([joined([wall[0]!, wall[0]!, wall[1]!]).length, halfway(wall), shifted(wall, { x: -5, y: 95 }, 100, 80)], [2, { x: 15, y: 0 }, [{ x: 0, y: 70 }, { x: 20, y: 70 }, { x: 20, y: 80 }]]);
});

test("each kind of line on a level is told apart, and a field for any kind of structure offers each that's drawn", () => {
  const t = (id: string, is: string, values: object) => ({ id, in: "*", is, what: is, name: is, revision: 1, values, onMaps: [] }) as never as HeldList["things"][number], run = blank("run", "line"), kind = (id: string, ...blanks: HeldBlank[]) => ({ id, name: id, onMap: false, blanks });
  const can = [kind("level", blank("structures", "pick", { of: ["Structure", "Wall", "Door"], many: true, place: "placed" })), kind("Structure", blank("name", "text")), kind("Wall", run), kind("Door", run)], points = [{ x: 1, y: 2 }, { x: 3, y: 2 }], level = t("street", "level", { structures: ["d", "w"] });
  const b = boardOf([{ key: "*", label: "", can, things: [level, t("d", "Door", { run: { points } }), t("w", "Wall", { run: null })] }], can, level);
  assert.deepEqual([b.tools.map((x) => [x.name, x.line, x.tone]), b.placed.map((x) => [x.name, x.at, x.line, x.tone])], [[["Wall", true, 0], ["Door", true, 1]], [["Door", points[0], points, 1], ["Wall", null, undefined, undefined]]]);
});

test("something can be drawn as a copy of the world's templates of it, at their size if they have one; a door is open while its field says so", () => {
  const t = (id: string, where: string, is: string, more = {}) => ({ id, in: where, is, what: is, name: id, revision: 1, values: {}, onMaps: [], ...more }) as HeldList["things"][number], kind = (id: string, ...blanks: HeldBlank[]) => ({ id, name: id, onMap: false, blanks });
  const can = [kind("level", blank("structures", "pick", { of: ["Door", "Blast"], many: true, place: "placed" })), kind("Door", blank("run", "line"), blank("locked", "yes-no"), blank("open", "yes-no", { opens: true })), kind("Blast", blank("area", "area"))], points = [{ x: 1, y: 2 }, { x: 3, y: 2 }], run = { points };
  const level = t("Street", "*", "level", { values: { structures: ["a", "b"] } }), big = { shape: "circle", radius: 20, x: null, y: null, facing: 0 };
  const b = boardOf([{ key: "*", label: "", can, things: [level, t("Oak", "s", "Door", { template: true }), t("Iron", "s", "Door", { template: true }), t("a", "*", "Door", { template: true, values: { run, open: true, locked: false } }), t("b", "*", "Door", { template: true, values: { run, open: false, locked: true } }), t("Fire", "s", "Blast", { template: true, values: { area: big } }), t("Cone", "s", "Blast", { template: true, values: { area: { ...big, shape: "cone", radius: undefined, length: 5 } } })] }], can, level);
  assert.deepEqual([b.tools.map((x) => x.copies), b.placed.map((x) => x.open)], [[[{ id: "Iron", name: "Iron", stoppedBy: [] }, { id: "Oak", name: "Oak", stoppedBy: [] }], [{ id: "Cone", name: "Cone", area: "cone", stoppedBy: [] }, { id: "Fire", name: "Fire", area: "circle", stamp: big, stoppedBy: [] }]], [true, undefined]]);
});

test("a line on a level stops what it says yes to, or what it starts with, and nothing while it's open; an area is stopped by what its own field says yes to", () => {
  const t = (id: string, is: string, values: object, more = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [], ...more }) as never as HeldList["things"][number], points = [{ x: 1, y: 2 }, { x: 3, y: 2 }], keys = ["light", "movement"], area = { shape: "circle", radius: 5, x: 1, y: 1, facing: 0 };
  const can = [{ id: "level", name: "level", onMap: false, blanks: [blank("has", "pick", { of: ["Door", "Gas"], many: true, place: "placed" })] }, { id: "Door", name: "Door", onMap: false, blanks: [blank("run", "line"), blank("open", "yes-no", { opens: true }), blank("blocks", "yes-no", { keys, keyed: "blocking", starts: { light: true } })] }, { id: "Gas", name: "Gas", onMap: false, blanks: [blank("area", "area"), blank("blockedBy", "yes-no", { keys, keyed: "blocking", stopsArea: true, starts: { movement: true } }), blank("other", "yes-no", { keys, keyed: "blocking", starts: { light: true } })] }];
  const level = t("street", "level", { has: ["a", "b", "c", "d", "e"] }), b = boardOf([{ key: "*", label: "", can, things: [level, t("a", "Door", { run: { points } }), t("b", "Door", { run: { points }, blocks: { light: false, movement: true } }), t("c", "Door", { run: { points }, open: true }), t("d", "Gas", { area }), t("e", "Gas", { area, blockedBy: { light: true, movement: true } }), t("Smoke", "Gas", { blockedBy: { light: true } }, { in: "s", template: true })] }], can, level);
  assert.deepEqual([b.placed.map((x) => x.blocks ?? x.stoppedBy), b.tools.map((x) => [x.stoppedBy, x.copies.map((c) => c.stoppedBy)])], [[["blocking/light"], ["blocking/movement"], undefined, ["blocking/movement"], ["blocking/light", "blocking/movement"]], [[undefined, []], [["blocking/movement"], [["blocking/light"]]]]]);
});

test("a light is stopped by what stops light, and by what it says as well", () => {
  const t = (id: string, is: string, values: object) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [] }) as never as HeldList["things"][number], area = { shape: "circle", radius: 5, x: 1, y: 1, facing: 0 };
  const can = [{ id: "level", name: "level", onMap: false, blanks: [blank("lights", "pick", { of: ["Lamp"], many: true, place: "placed" })] }, { id: "Lamp", name: "Lamp", onMap: false, blanks: [blank("area", "area", { stoppedBy: ["blocking/light"] }), blank("by", "yes-no", { keys: ["light", "smell"], keyed: "blocking", stopsArea: true })] }];
  const level = t("street", "level", { lights: ["a", "b"] }), b = boardOf([{ key: "*", label: "", can, things: [level, t("a", "Lamp", { area }), t("b", "Lamp", { area, by: { light: true, smell: true } })] }], can, level);
  assert.deepEqual([b.placed.map((x) => x.stoppedBy), b.tools[0]!.stoppedBy], [[["blocking/light"], ["blocking/light", "blocking/smell"]], ["blocking/light"]]);
});

test("what lights a level says how it fades and its color, or what it starts with, and the level how light it is without", () => {
  const t = (id: string, is: string, values: object) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [] }) as never as HeldList["things"][number], area = { shape: "cone", length: 5, width: 5, x: 1, y: 1, facing: 0 };
  const can = [{ id: "level", name: "level", onMap: false, blanks: [blank("lights", "pick", { of: ["Lamp", "Gas"], many: true, place: "placed" }), blank("dark", "number", { light: "without" })] }, { id: "Lamp", name: "Lamp", onMap: false, blanks: [blank("area", "area"), blank("fallOff", "number", { light: "fades" }), blank("color", "color", { light: "color", starts: "#ff0000" })] }, { id: "Gas", name: "Gas", onMap: false, blanks: [blank("area", "area"), blank("color", "color")] }];
  const on = (values: object) => { const level = t("street", "level", { lights: ["a", "b", "c"], ...values }); return boardOf([{ key: "*", label: "", can, things: [level, t("a", "Lamp", { area }), t("b", "Lamp", { area, fallOff: 0, color: "#00ff00" }), t("c", "Gas", { area, color: "#00ff00" })] }], can, level); };
  assert.deepEqual([on({ dark: 0 }).placed.map((x) => x.light), on({ dark: 0 }).without, on({}).without], [[{ color: "#ff0000" }, { fades: 0, color: "#00ff00" }, undefined], 0, null]);
});

test("a light's effects are what its things of each kind say, in order, and one of no kind that does something is none", () => {
  const t = (id: string, is: string, values: object) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [] }) as never as HeldList["things"][number], area = { shape: "circle", radius: 5, x: 1, y: 1, facing: 0 };
  const can = [{ id: "level", name: "level", onMap: false, blanks: [blank("lights", "pick", { of: ["Lamp"], many: true, place: "placed" })] }, { id: "Lamp", name: "Lamp", onMap: false, blanks: [blank("area", "area"), blank("color", "color", { light: "color" }), blank("effects", "pick", { of: ["Effect", "Flame", "Party"], many: true })] }, ...([["Flame", "dims"], ["Party", "color"], ["Effect", undefined]] as const).map(([id, does]) => ({ id, name: id, onMap: false, ...(does ? { does } : {}), blanks: [blank("speed", "number", { effect: "rate", starts: 4 }), blank("colors", "color", { many: true, effect: "colors" }), blank("beat", "yes-no", { effect: "steady" })] }))];
  const level = t("street", "level", { lights: ["a", "b"] }), b = boardOf([{ key: "*", label: "", can, things: [level, t("a", "Lamp", { area, effects: ["p", "o", "f"] }), t("b", "Lamp", { area, effects: [] }), t("f", "Flame", {}), t("o", "Effect", {}), t("p", "Party", { speed: 1, colors: ["#00ff00"], beat: true })] }], can, level);
  assert.deepEqual(b.placed.map((x) => x.light), [{ effects: [{ does: "color", rate: 1, colors: ["#00ff00"], steady: true }, { does: "dims", rate: 4 }] }, {}]);
});

test("ground on a level says what it stops, by the field that's for that alone, and is told from what's a danger there", () => {
  const t = (id: string, is: string, values: object) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [] }) as never as HeldList["things"][number], area = { shape: "circle", radius: 5, x: 1, y: 1, facing: 0 }, keys = ["light", "movement"];
  const can = [{ id: "level", name: "level", onMap: false, blanks: [blank("has", "pick", { of: ["Ground", "Gas"], many: true, place: "placed" })] }, { id: "Ground", name: "Ground", onMap: false, blanks: [blank("area", "area"), blank("blocks", "yes-no", { keys, keyed: "blocking", ground: true, starts: { light: false } }), blank("other", "yes-no", { keys, keyed: "blocking", starts: { movement: true } })] }, { id: "Gas", name: "Gas", onMap: false, blanks: [blank("area", "area"), blank("other", "yes-no", { keys, keyed: "blocking", starts: { light: true } })] }];
  const level = t("street", "level", { has: ["mud", "fog", "gas"] }), b = boardOf([{ key: "*", label: "", can, things: [level, t("mud", "Ground", { area }), t("fog", "Ground", { area, blocks: { light: true } }), t("gas", "Gas", { area })] }], can, level);
  assert.deepEqual(b.placed.map((x) => [x.ground, x.blocks]), [[true, []], [true, ["blocking/light"]], [undefined, undefined]]);
});

test("a campaign's characters and the world's it has are shown as one list, by name, that new ones go in as the campaign's; a world's are as they were", () => {
  const list = (key: string, things: string[], characters?: true) => ({ key, label: key, ...(characters ? { characters } : {}), can: [], things: things.map((name) => ({ id: name, name, in: key })) }) as unknown as HeldList;
  const ours = list("campaign:characters", ["Vex"], true), theirs = list("characters", ["Ada", "Winston"], true), dens = list("dens", ["Crypt"]);
  assert.deepEqual(shown([ours, theirs, dens]).map((l) => [l.key, l.things.map((t) => `${t.name} ${t.in}`)]), [["campaign:characters", ["Ada characters", "Vex campaign:characters", "Winston characters"]], ["dens", ["Crypt dens"]]]);
  assert.deepEqual(shown([theirs, dens]), [theirs, dens]);
});

test("the level a campaign's party starts on has one area to draw, which is the campaign's; no other level has it", () => {
  const level = { id: "s", in: "*", is: "level", what: "Level", name: "Street", revision: 1, values: {}, onMaps: [] }, can = [{ id: "level", name: "Level", onMap: false, blanks: [] }], lists: HeldList[] = [{ key: "*", label: "", can, things: [level] }];
  const with_ = (where: object | null) => ({ of: { id: "play", name: "Campaign", blanks: [blank("at", "pick", { of: ["level"], party: "level" }), blank("where", "area", { label: "Starting area", party: "area" })] }, thing: { ...level, id: "c", is: "play", name: "Campaign", values: { at: "s", where } as never } });
  const board = (where: object | null) => boardOf(lists, can, level, undefined, startOn(with_(where), "s"));
  assert.deepEqual([startOn(with_(null), "other"), startOn(null, "s")], [null, null]);
  assert.deepEqual([board(null).tools.map((t) => [t.name, t.key, t.own?.id]), board(null).placed], [[["starting area", "where", "c"]], []]);
  const drawn = board({ shape: "circle", radius: 5, x: 3, y: 4, facing: 0 });
  assert.deepEqual([drawn.tools, drawn.placed.map((p) => [p.name, p.at, p.own, p.thing.id])], [[], [["Starting area", { x: 3, y: 4 }, true, "c"]]]);
});
