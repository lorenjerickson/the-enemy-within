import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { Action, Boost, Creature, Item, RollGrant } from "../src/index.ts";

const sword = { id: u(1), name: "Sabre", description: "", image: null, type: "weapon", weight: 1.2, value: 30, rarity: "common", durability: 90, defense: null, damage: "1d8", attack: "+1", maxStack: 1, capacity: null, slots: ["main hand"], rangeFt: 5, hands: 1 };
const walk = { value: 30, dist: "ft", per: "round" }, still = { value: 0, dist: "ft", per: "round" };

test("catalogue: an item, a creature and an action parse; a wrong slot, hand count or grantor doesn't", () => {
  assert.equal(Item.parse(sword).name, "Sabre");
  assert.equal(Item.safeParse({ ...sword, slots: ["tail"] }).success, false);
  assert.equal(Item.safeParse({ ...sword, hands: 3 }).success, false);
  const rat = { id: u(2), name: "Rat", description: "", image: null, tokenOverhead: null, tokenSide: null, height: 0.3, type: "beast",
    attributes: { might: 3, intellect: 2, wisdom: 10, charisma: 4, fortitude: 9, sanity: 10, agility: 15 }, equipment: { "main hand": null },
    health: "1d4", movement: { walking: walk, running: walk, swimming: still, climbing: still, crawling: still, jumping: still, flying: still } };
  assert.equal(Creature.parse(rat).equipment["main hand"], null);
  const bite = { id: u(3), grantedBy: { kind: "creature", id: u(2) }, name: "Bite", description: "", roll: "normal", attack: "+4", damage: "1d4", damageType: "piercing", radius: 0, split: false,
    boosts: [{ target: "skill:stealth", value: "+2" }], rollGrants: [{ roll: "save:agility", mode: "advantage" }], durationAmount: 0, durationUnit: "", seconds: 2, rangeFt: 5,
    areaShape: "", areaFt: 0, saveDc: 12, saveAttr: "agility", saveHalf: true, areaLasts: false, areaFires: "end", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "", effects: [{ id: u(4), on: "target" }] };
  assert.equal(Action.parse(bite).grantedBy.kind, "creature");
  assert.equal(Action.safeParse({ ...bite, grantedBy: { kind: "spell", id: u(1) } }).success, false);
  assert.equal(Boost.safeParse({ target: "movement:teleport", value: "+1" }).success, false, "only real targets");
  assert.equal(RollGrant.safeParse({ roll: "save:luck", mode: "advantage" }).success, false);
});
