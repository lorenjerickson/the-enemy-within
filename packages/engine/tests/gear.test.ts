import { test } from "node:test";
import assert from "node:assert/strict";
import { fromEquipment, gearProblems, move, put, stacks, take, targets, whyNot, worn, type Gear, type GearItem } from "../src/gear.ts";

const item = (id: string, name: string, more: Partial<GearItem> = {}): GearItem => ({ id, name, slots: [], hands: 0, maxStack: null, capacity: null, ...more });
const items = [
  item("pack", "Backpack", { slots: ["back"], capacity: 2, size: "large" }),
  item("pouch", "Pouch", { slots: ["waist"], capacity: 1 }),
  item("sack", "Sack", { slots: ["back"], capacity: 4, size: "large" }),
  item("box", "Tinderbox", { capacity: 1, size: "small" }),
  item("arrow", "Arrow", { maxStack: 20 }),
  item("club", "Club", { slots: ["main hand", "off hand"], hands: 1 }),
  item("bow", "Longbow", { slots: ["main hand"], hands: 2 }),
  item("lamp", "Lantern", { slots: ["off hand", "waist"], hands: 1 }),
];
const S = ["back", "waist", "main hand", "off hand"] as ("back" | "waist" | "main hand" | "off hand")[];
const one = (id: string) => ({ item: id, count: 1, contents: [] });

test("a creature's equipment is gear with one of each, and gear wears each slot's item", () => {
  const g = fromEquipment({ back: "pack", "main hand": null });
  assert.deepEqual(g, { back: one("pack"), "main hand": null });
  assert.deepEqual(worn(g), { back: "pack", "main hand": null });
});

test("a slot takes what goes there, once; hands: a two-handed item needs both", () => {
  const g: Gear = { "off hand": one("lamp") };
  assert.equal(whyNot(g, S, items, "lamp", 1, { slot: "back" }), "The Lantern doesn't go on the back.");
  assert.equal(whyNot(g, S, items, "club", 1, { slot: "off hand" }), "The off hand has the Lantern.");
  assert.equal(whyNot(g, S, items, "bow", 1, { slot: "main hand" }), "Both hands are full.");
  assert.equal(whyNot({ "main hand": one("bow") }, S, items, "lamp", 1, { slot: "off hand" }), "The Longbow takes both hands.");
  assert.equal(whyNot(g, S, items, "club", 1, { slot: "main hand" }), null);
  assert.equal(whyNot(g, ["back"], items, "club", 1, { slot: "main hand" }), "It has no main hand.");
});

test("a container holds as many stacks as its capacity; stacks fill to their most first", () => {
  let g: Gear = { back: one("pack") };
  g = put(g, items, { item: "arrow", count: 25, contents: [] }, { slot: "back", into: [] });
  assert.deepEqual(g.back!.contents.map((s) => s.count), [20, 5]);
  assert.equal(whyNot(g, S, items, "arrow", 15, { slot: "back", into: [] }), null, "the second stack has room for 15");
  assert.equal(whyNot(g, S, items, "arrow", 16, { slot: "back", into: [] }), "The Backpack is full.");
  assert.equal(whyNot(g, S, items, "club", 1, { slot: "back", into: [0] }), "The Arrow isn't a container.");
});

test("a container holds only smaller containers, and nothing goes inside itself", () => {
  let g: Gear = { back: one("pack") };
  g = put(g, items, one("pouch"), { slot: "back", into: [] });
  assert.equal(whyNot(g, S, items, "box", 1, { slot: "back", into: [0] }), null, "a third container");
  assert.equal(whyNot(g, S, items, "sack", 1, { slot: "back", into: [] }), "Only smaller containers go in the Backpack.");
  const deep = put(g, items, one("box"), { slot: "back", into: [0] });
  assert.equal(whyNot(deep, S, items, "box", 1, { slot: "back", into: [0, 0] }), "Only smaller containers go in the Tinderbox.");
  assert.equal(whyNot(g, S, items, "pouch", 1, { slot: "back", into: [0] }, { slot: "back", path: [0] }), "The Pouch can't go inside itself.");
  assert.equal(whyNot(g, S, items, "arrow", 1, { slot: "back", into: [0] }), null);
  assert.deepEqual(targets(g, ["back"], items).map((t) => t.name), ["the back", "the Backpack on the back", "the Pouch in the Backpack"]);
});

test("moving: taken from where it was, put where it goes; taking out leaves the slot empty", () => {
  let g: Gear = { back: { item: "pack", count: 1, contents: [{ item: "arrow", count: 3, contents: [] }, one("pouch")] }, waist: null };
  assert.equal(whyNot(g, S, items, "pouch", 1, { slot: "waist" }, { slot: "back", path: [1] }), null);
  g = move(g, items, { slot: "back", path: [1] }, { slot: "waist" });
  g = move(g, items, { slot: "back", path: [0] }, { slot: "waist", into: [] });
  assert.deepEqual(stacks(g).map((s) => `${s.at.slot}/${s.at.path.join(".")} ${s.stack.item}×${s.stack.count}`), ["back/ pack×1", "waist/ pouch×1", "waist/0 arrow×3"]);
  assert.equal(take(g, { slot: "waist", path: [] }).gear.waist, null);
});

test("a whole gear is checked as if put in, naming each problem", () => {
  const bad: Gear = { back: { item: "pack", count: 1, contents: [one("club"), one("lamp"), one("arrow")] }, "main hand": one("bow"), "off hand": one("club") };
  assert.deepEqual(gearProblems(bad, S, items), ["The Backpack is full.", "The Longbow takes both hands."]);
  assert.deepEqual(gearProblems({ back: one("pack") }, S, items), []);
  assert.deepEqual(gearProblems({ back: { item: "pack", count: 1, contents: [{ item: "arrow", count: 21, contents: [] }] } }, S, items), ["A stack of Arrow holds at most 20."]);
});
