import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_ACTION } from "../src/actionCard.ts";
import { abilitiesOf, characterLine, overlay, ownKeys, ranksHeld, sourcesOf, type SheetLike } from "../src/characterSheet.ts";

const ft = (value: number) => ({ value, dist: "ft" as const, per: "s" as const });
const rat: SheetLike = {
  name: "Cave rat", type: "beast", height: 0.3, health: "1d4",
  attributes: { might: 3, intellect: 2, wisdom: 10, charisma: 2, fortitude: 8, sanity: 10, agility: 14 },
  movement: { walking: ft(5), running: ft(0), swimming: ft(2), climbing: ft(0), crawling: ft(0), jumping: ft(0), flying: ft(0) },
  equipment: { "main hand": "sword" }, effects: [], actions: [{ from: "", action: { ...NEW_ACTION, name: "Bite", damage: "1d2" }, effects: [] }],
};

test("its own values lay over the creature's; null gives a field back; the name is always its own", () => {
  const sheet = overlay(rat, { health: "2d4", height: null }, "Old Whiskers");
  assert.deepEqual([sheet.name, sheet.health, sheet.height], ["Old Whiskers", "2d4", 0.3]);
  assert.deepEqual(ownKeys({ health: "2d4", height: null }), ["health"]);
});

test("a rank held brings every rank before it, first to last", () => {
  const ranks = [{ id: "c", follows: ["b"] }, { id: "a", follows: [] }, { id: "b", follows: ["a"] }];
  assert.deepEqual(ranksHeld("c", ranks).map((r) => r.id), ["a", "b", "c"]);
  assert.deepEqual(ranksHeld(null, ranks), []);
});

test("its card names its rank and creature", () => {
  assert.match(characterLine(rat, "Cave rat", { name: "Detective", profession: "Law Enforcement" }), /^Detective \(Law Enforcement\)\. Cave rat: Beast, 0\.3 m\. Health 1d4\./);
});

test("what it can do comes from its creature, its ranks and what it holds, each saying where from", () => {
  const sword = { id: "sword", fields: { name: "Ember sword", type: "weapon", damage: "1d8", slots: ["main hand"], hands: 1, actions: [{ from: "", action: { ...NEW_ACTION, name: "Sweep" }, effects: [] }] } };
  const ranks = [
    { id: "1", name: "Beat Cop", profession: "Law Enforcement", modifiers: [], actions: [] },
    { id: "2", name: "Detective", profession: "Law Enforcement", modifiers: [{ target: "attribute:intellect", value: "+1" }], actions: [] },
  ];
  const can = abilitiesOf(sourcesOf(rat, ranks, [sword]), "Cave rat");
  const intellect = can.attributes.find((a) => a.name === "Intellect")!;
  assert.deepEqual([intellect.value, intellect.from], ["3", ["+1 from Detective (Law Enforcement)"]]);
  assert.deepEqual(can.actions.map((a) => `${a.name}: ${a.from[0]}`), ["Bite: Cave rat", "Sweep: Ember sword (main hand)", "Improvise: Every actor"]);
  assert.deepEqual(can.speeds.map((s) => s.name), ["Walking", "Swimming"]);
});
