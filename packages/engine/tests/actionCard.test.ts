// Ported from the frozen app (legacy/apps/web/tests/engine/actionSentence.test.ts) for F2b; effects are found by name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { actionSentence, usableOf } from "../src/actionCard.ts";
import type { UsableAction } from "../src/roundPlan.ts";

const base: UsableAction = { id: 1, name: "x", seconds: 2, range: 1, attack: null, damage: null, roll: "normal" };
const status = (s: object) => ({ source: "x", boosts: [], grants: [], ...s }) as never;
const cond = (name: string) => ({ name, effects: [] }) as never;

test("an attack reads as a strike, with what a hit leaves", () => {
  const g = { ...base, name: "Aimed shot", range: 12, attack: "2", damage: "1d8", damageType: "piercing",
    targeting: { who: "enemy" as const, count: "one" as const, n: 1 }, statuses: { minutes: 1, target: status({ effects: [cond("Bleeding")] }) } };
  assert.equal(actionSentence(g), "On a successful attack roll (+2), strikes one enemy within 60 feet for 1d8 piercing damage. A hit also applies Bleeding to the target. Takes 2 seconds.");
});

test("an area reads as who it hits, the save and the damage", () => {
  const g = { ...base, name: "Fireball", range: 30, damage: "8d6", damageType: "fire", area: { shape: "circle" as const, ft: 20, dc: 15, save: "agility" as const, half: true } };
  assert.equal(actionSentence(g), "Fills a 20-foot radius up to 150 feet away. Everyone in it makes an Agility save (DC 15) or takes 8d6 fire damage, half on a success. Takes 2 seconds.");
});

test("an effect with no damage says there's no roll", () => {
  const g = { ...base, name: "Mesmerize", range: 6, statuses: { minutes: 1, target: status({ effects: [cond("Mesmerized")] }) } };
  assert.equal(actionSentence(g), "Applies Mesmerized to one creature within 30 feet, no roll needed. Takes 2 seconds.");
});

test("healing on yourself or others", () => {
  const g = { ...base, name: "Healing Draught", targets: "anyone" as const, statuses: { minutes: 0, target: status({ boosts: [{ target: "health", value: "+2d4" }] }) } };
  assert.equal(actionSentence(g), "Heals one target creature within 5 feet for 2d4, no roll needed. Takes 2 seconds.");
});

test("a plain melee attack reads in one sentence", () => {
  const g = { ...base, name: "Club", damage: "1d8", damageType: "bludgeoning" };
  assert.equal(actionSentence(g), "On a successful attack roll, strikes one creature within 5 feet for 1d8 bludgeoning damage. Takes 2 seconds.");
});

test("a named effect is said in plain words, once", () => {
  const mesmerized = { name: "Mesmerized", id: 5, duration: { n: 10, unit: "rounds" }, modifiers: [{ kind: "boost", target: "attribute:intellect", value: "-2" }, { kind: "roll", roll: "attack", mode: "disadvantage" }] };
  const g = { ...base, name: "Mesmerize", range: 6, statuses: { minutes: 1, target: status({ effects: [mesmerized] }) } };
  assert.equal(actionSentence(g), "Applies Mesmerized to one creature within 30 feet: -2 Intellect and disadvantage on attack rolls for 10 rounds. No roll needed. Takes 2 seconds.");
});

test("a reaction on yourself", () => {
  const g = { ...base, name: "Shield", self: true, kind: "reaction" as const, statuses: { minutes: 0.1, self: status({ effects: [cond("Shielded")] }) } };
  assert.equal(actionSentence(g), "As a reaction: applies Shielded to you. Takes 2 seconds.");
});

const touch = () => ({
  name: "Touch", description: "", roll: "normal" as const, attack: null, damage: null, damageType: "" as const, boosts: [], rollGrants: [],
  durationAmount: 1, durationUnit: "minute" as const, seconds: 2, rangeFt: 5, areaShape: "" as const, areaFt: 0, saveDc: 99,
  saveAttr: "agility" as const, saveHalf: true, areaLasts: false, areaAt: "" as const, areaFires: "", targetWho: "" as const,
  targetCount: "one" as const, targetN: 1, kind: "action" as const, targets: "others" as const, effects: [] as { name: string; on: "self" | "target" }[],
});

test("settings that don't apply stay off the card", () => {
  const fields = { ...touch(), name: "Mesmerize", roll: "advantage" as const, attack: "2", damageType: "fire" as const, durationAmount: 3, durationUnit: "hour" as const,
    rangeFt: 30, areaShape: "circle" as const, saveDc: 12, areaLasts: true, areaFires: "end", targetN: 2, targets: "" as const, effects: [{ name: "Mesmerized", on: "target" as const }] };
  const card = actionSentence(usableOf(fields, (name) => ({ name, effects: [] }) as never));
  assert.equal(card, "Applies Mesmerized to one creature within 30 feet, no roll needed. Takes 2 seconds.");
  assert.doesNotMatch(card, /DC|to hit|advantage|fire|hour|Agility/);
});

test("an effect that isn't there is left off the card", () => {
  const fields = { ...touch(), effects: [{ name: "Gone", on: "target" as const }] };
  assert.equal(actionSentence(usableOf(fields, () => undefined)), "Used on one creature within 5 feet. Takes 2 seconds.");
});

test("bonus and free actions say so", () => {
  const g = { ...base, name: "Second wind", self: true, kind: "bonus" as const, statuses: { minutes: 0.1, self: status({ boosts: [{ target: "health", value: "+1d10" }] }) } };
  assert.equal(actionSentence(g), "As a bonus action: heals you for 1d10. Takes 2 seconds.");
  assert.match(actionSentence({ ...g, kind: "free" }), /^As a free action: /);
});

test("an effect's own save reads plainly (a spider's bite)", () => {
  const poisoned = { name: "Poisoned", id: 12, duration: { n: 3, unit: "rounds" }, applySaveAttr: "fortitude", applySaveDc: 12, applySaveOutcome: "negates",
    modifiers: [{ kind: "roll", roll: "attack", mode: "disadvantage" }] };
  const g = { ...base, name: "Bite", damage: "1d4", damageType: "piercing", statuses: { minutes: 0.1, target: status({ effects: [poisoned] }) } };
  assert.match(actionSentence(g), /A hit also applies Poisoned to the target unless it makes a Fortitude save \(DC 12\): disadvantage on attack rolls for 3 rounds\./);
});

test("an area's damage always lands; its effects carry the saves", () => {
  const g = { ...base, name: "Fireball", range: 30, damage: "1d10", damageType: "fire", area: { shape: "circle" as const, ft: 20, dc: 99, save: "agility" as const, half: false },
    statuses: { minutes: 0.1, target: status({ effects: [{ name: "Burning", id: 4, effects: [] }] }) } };
  assert.equal(actionSentence(g), "Fills a 20-foot radius up to 150 feet away. Everyone in it takes 1d10 fire damage. It also applies Burning to them. Takes 2 seconds.");
});

test("a web: an effect with its own save, no attack", () => {
  const webbed = { name: "Webbed", id: 40, duration: { n: 1, unit: "rounds" }, applySaveAttr: "might", applySaveDc: 15, applySaveOutcome: "negates",
    modifiers: [{ kind: "roll", roll: "attack", mode: "disadvantage" }] };
  const g = { ...base, name: "Web", range: 6, statuses: { minutes: 0.1, target: status({ effects: [webbed] }) } };
  assert.match(actionSentence(g), /^Applies Webbed to one creature within 30 feet unless it makes a Might save \(DC 15\)/);
  assert.doesNotMatch(actionSentence(g), /no roll/);
});

test("a reaction leads with what sets it off", () => {
  const shielded = { name: "Shielded", id: 41, duration: { n: 1, unit: "rounds" }, modifiers: [
    { kind: "trigger", on: "would_hit", reach: "any", damage: "1d4", damageType: "force", saveAttr: "", saveDc: 12, saveHalves: true, effect: 0, effectOn: "other", reaction: true }] };
  const g = { ...base, name: "Shield", self: true, kind: "reaction" as const, seconds: 1, statuses: { minutes: 0.1, self: status({ effects: [shielded] }) } };
  assert.match(actionSentence(g), /^As a reaction, when an attack would hit you: .* \(Shielded\)\. Takes 1 second\.$/);
});
