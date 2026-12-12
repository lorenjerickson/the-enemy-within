import { test } from "node:test";
import assert from "node:assert/strict";
import { CreateItem, NO_GEAR } from "../src/index.ts";

const basics = { name: "Rusty sword", type: "weapon", description: "", image: null, value: 5, rarity: "mundane", quality: "crude" } as const;
const burning = { name: "Burning", description: "", rules: [], duration: { n: 3, unit: "rounds" }, applySaveAttr: "", applySaveDc: 0, applySaveOutcome: "negates",
  saveAttr: "", saveDc: 0, saveWhen: "end", saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0 } as const;

test("an item saved before F2c still reads; one with gear and copies does too", () => {
  assert.ok(CreateItem.safeParse({ fields: basics }).success);
  const gear = { ...NO_GEAR, damage: "1d8", attack: "+1", hands: 1, slots: ["main hand"], effects: [{ from: "Burning", effect: { ...burning, name: "Hot blade" }, whenUnequipped: "ends" }] };
  const r = CreateItem.safeParse({ fields: { ...basics, ...gear } });
  assert.ok(r.success, r.success ? "" : r.error.message);
  assert.equal(r.data!.fields.effects![0]!.effect.name, "Hot blade");
});

test("gear out of range is refused", () => {
  assert.ok(!CreateItem.safeParse({ fields: { ...basics, durability: 0 } }).success);
  assert.ok(!CreateItem.safeParse({ fields: { ...basics, hands: 3 } }).success);
  assert.ok(!CreateItem.safeParse({ fields: { ...basics, slots: ["tail"] } }).success);
  assert.ok(!CreateItem.safeParse({ fields: { ...basics, effects: [{ from: "", effect: burning, whenUnequipped: "later" }] } }).success);
});
