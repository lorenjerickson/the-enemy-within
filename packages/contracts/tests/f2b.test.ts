import assert from "node:assert/strict";
import { test } from "node:test";
import { ActionFields, ChangeAction, CreateAction } from "../src/f2b.ts";
import { Kind } from "../src/g3.ts";

export const FIRE_BOLT: ActionFields = {
  name: "Fire bolt", description: "A mote of flame.", kind: "action", seconds: 2, roll: "normal",
  attack: "+4", damage: "1d10", damageType: "fire", boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "minute",
  rangeFt: 120, areaShape: "", areaFt: 0, saveDc: 99, saveAttr: "agility", saveHalf: true, areaLasts: false, areaAt: "",
  areaFires: "", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", effects: [{ name: "Burning", on: "target" }],
};

test("actions are an authored kind", () => {
  assert.equal(Kind.parse("action"), "action");
});

test("an action's fields: the frozen app's action, naming its effects", () => {
  assert.deepEqual(ActionFields.parse(FIRE_BOLT), FIRE_BOLT);
  assert.equal(ActionFields.safeParse({ ...FIRE_BOLT, name: " " }).success, false);
  assert.equal(ActionFields.safeParse({ ...FIRE_BOLT, kind: "lair" }).success, false);
  assert.equal(ActionFields.safeParse({ ...FIRE_BOLT, damageType: "sonic" }).success, false);
  assert.equal(ActionFields.safeParse({ ...FIRE_BOLT, effects: [{ id: 3, on: "target" }] }).success, false);
  assert.equal(CreateAction.safeParse({ fields: FIRE_BOLT }).success, true);
  assert.deepEqual(ChangeAction.parse({ fields: { seconds: 3 } }), { fields: { seconds: 3 } });
});
