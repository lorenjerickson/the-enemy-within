// SYS2b: equipment from the bundle: the gear.place rule against today's whyNot and gearProblems, across random gear.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gearProblems, possession, put, stacks, targets, whyNot, type Gear, type GearItem, type Target } from "../src/gear.ts";
import type { EquipSlot } from "../src/itemTypes.ts";
import { turnOfTheCentury as bundle } from "../src/system/bundles.ts";
import { equipmentRules } from "../src/system/equipment.ts";
import { loadSystem } from "../src/system/interpreter.ts";

const rules = equipmentRules(loadSystem(bundle, { modifiers: () => [], worn: () => [], sees: () => true, ...possession }));
const SLOTS: EquipSlot[] = ["head", "back", "chest", "main hand", "off hand", "waist", "feet"];
const ITEMS: GearItem[] = [
  { id: "sword", name: "Sword", slots: ["main hand", "off hand"], hands: 1, maxStack: null, capacity: null },
  { id: "greatsword", name: "Greatsword", slots: ["main hand", "off hand"], hands: 2, maxStack: null, capacity: null },
  { id: "shield", name: "Shield", slots: ["off hand"], hands: 1, maxStack: null, capacity: null },
  { id: "helm", name: "Helm", slots: ["head"], hands: 0, maxStack: null, capacity: null },
  { id: "arrow", name: "Arrow", slots: [], hands: 0, maxStack: 20, capacity: null, size: "small" },
  { id: "coin", name: "Coin", slots: ["waist"], hands: 0, maxStack: 50, capacity: null, size: "small" },
  { id: "backpack", name: "Backpack", slots: ["back"], hands: 0, maxStack: null, capacity: 4, size: "large" },
  { id: "belt", name: "Belt pouch", slots: ["waist"], hands: 0, maxStack: null, capacity: 3, size: "medium" },
  { id: "pouch", name: "Pouch", slots: ["waist"], hands: 0, maxStack: null, capacity: 2, size: "small" },
  { id: "boots", name: "Boots", slots: ["feet"], hands: 0, maxStack: null, capacity: null },
];
/** A seeded random number, so a failure can be run again. */
let seed = 1;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T,>(xs: T[]) => xs[Math.floor(random() * xs.length)]!;
const count = () => pick([1, 1, 1, 2, 5, 19, 20, 21, 40, 60]);

/** Gear built at random the way a character's is: only what today's rules let in. */
function randomGear(): Gear {
  let g: Gear = {};
  for (let i = 0; i < 12; i++) {
    const item = pick(ITEMS), n = count(), t = pick(targets(g, SLOTS, ITEMS)).target;
    if (!whyNot(g, SLOTS, ITEMS, item.id, n, t)) g = put(g, ITEMS, { item: item.id, count: n, contents: [] }, t);
  }
  return g;
}

test("5,000 random placements: the bundle's refusal is today's, word for word", () => {
  let refused = 0;
  seed = 11;
  {
    for (let i = 0; i < 5000; i++) {
      const g = randomGear(), all = stacks(g);
      const places: Target[] = [...targets(g, SLOTS, ITEMS).map((x) => x.target), { slot: "neck" }, { slot: "back", into: [7] }, { slot: "head", into: [] }];
      const item = random() < 0.03 ? "nothing" : pick(ITEMS).id, n = count();
      const from = all.length && random() < 0.4 ? pick(all).at : undefined;
      // Half the time a place today's rules allow, if there is one, so placements are tested as much as refusals.
      const open = places.filter((p) => !whyNot(g, SLOTS, ITEMS, item, n, p, from));
      const t = open.length && random() < 0.5 ? pick(open) : pick(places);
      const want = whyNot(g, SLOTS, ITEMS, item, n, t, from), got = rules.whyNot(g, SLOTS, ITEMS, item, n, t, from);
      assert.equal(got, want, JSON.stringify({ g, item, n, t, from }));
      if (want) refused++;
    }
  }
  assert.ok(refused > 1000 && 5000 - refused > 500, `a mix of refusals and placements (${refused} refused)`);
});

test("gearProblems with the bundle's rules says what today's does", () => {
  seed = 12;
  {
    for (let i = 0; i < 1000; i++) {
      // Gear put together with no checks at all, so it has problems to find.
      const g: Gear = {};
      for (const slot of SLOTS) if (random() < 0.6) g[slot] = { item: pick(ITEMS).id, count: count(), contents: random() < 0.5 ? [{ item: pick(ITEMS).id, count: count(), contents: [] }] : [] };
      assert.deepEqual(gearProblems(g, SLOTS, ITEMS, rules), gearProblems(g, SLOTS, ITEMS), JSON.stringify(g));
    }
  }
});
