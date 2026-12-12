import { test } from "node:test";
import assert from "node:assert/strict";
import { isTuned, retune, tune, tunablesOf, type TunableEffect } from "../src/effectCopy.ts";
import { render, sentencesOf } from "../src/effectGrammar.ts";
import { itemActionCard, itemLine } from "../src/itemCard.ts";

const burning: TunableEffect & { description: string } = {
  name: "Burning", description: "", duration: { n: 3, unit: "rounds" }, applySaveAttr: "", applySaveDc: 0, saveAttr: "agility", saveDc: 12,
  rules: sentencesOf([{ kind: "periodic", value: "1d4", heal: false, damageType: "fire" }] as never),
};

test("a copy may change its name, duration, save DCs and the numbers in its rules", () => {
  const paths = tunablesOf(burning).map((t) => t.path);
  assert.deepEqual(paths.slice(0, 3), ["name", "duration.n", "saveDc"]);
  const dice = tunablesOf(burning).find((t) => t.kind === "dice")!;
  assert.equal(dice.value, "1d4");
  const hot = tune(burning, { name: "Searing", "duration.n": 5, saveDc: 15, [dice.path]: "2d4" });
  assert.equal(hot.name, "Searing");
  assert.deepEqual(hot.duration, { n: 5, unit: "rounds" });
  assert.match(render(hot.rules[0]!), /2d4 fire damage/);
  assert.equal(burning.rules[0]![dice.path.split(".")[2]!], "1d4", "the library's is untouched");
  assert.ok(isTuned(hot, burning));
  assert.ok(!isTuned(tune(burning, {}), burning));
});

test("anything else is refused, saying which and why", () => {
  assert.throws(() => tune(burning, { saveAttr: "might" }), /"saveAttr" can't be changed in a copy/);
  assert.throws(() => tune(burning, { name: "  " }), /A name can't be blank/);
  assert.throws(() => tune(burning, { saveDc: 99 }), /from 1 to 40/);
  const dice = tunablesOf(burning).find((t) => t.kind === "dice")!;
  assert.throws(() => tune(burning, { [dice.path]: "lots" }), /dice \(like 1d6\) or a number/);
});

test("a posted copy keeps only what a copy may change", () => {
  const posted = { ...burning, name: "Searing", saveAttr: "might", rules: [] };
  const kept = retune(burning, posted);
  assert.equal(kept.name, "Searing");
  assert.equal(kept.saveAttr, "agility");
  assert.equal(kept.rules.length, 1);
});

test("an item's line says what it does", () => {
  assert.equal(itemLine({ type: "utility" }), "");
  assert.equal(itemLine({ type: "weapon", damage: "1d8", attack: "1", rangeFt: 5, effects: [{ effect: { name: "Searing" } }], actions: [{ action: { name: "Slash" } }] }),
    "Deals 1d8 damage (+1 to hit) within reach. While equipped: Searing. Actions: Slash.");
  assert.equal(itemLine({ type: "weapon", damage: "1d6", rangeFt: 80 }), "Deals 1d6 damage up to 80 feet away.");
  assert.equal(itemLine({ type: "armor", defense: "1d4" }), "Defense 1d4.");
});

test("an item action reads its own effect copies and reaches as far as the item", () => {
  const action = { name: "Flaming slash", description: "", kind: "action", seconds: 2, roll: "normal", attack: "+2", damage: "1d8", damageType: "slashing",
    boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "minute", rangeFt: 0, areaShape: "", areaFt: 0, saveDc: 99, saveAttr: "agility", saveHalf: true,
    areaLasts: false, areaAt: "", areaFires: "", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", effects: [{ name: "Searing", on: "target" }] };
  const effect = { ...tune(burning, { name: "Searing" }), applySaveOutcome: "negates", saveWhen: "end", saveAction: false, endsOnDamage: false,
    endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0 };
  const card = itemActionCard({ action: action as never, effects: [{ effect: effect as never }] }, 10);
  assert.match(card, /within 10 feet/);
  assert.match(card, /applies Searing to the target/);
});
