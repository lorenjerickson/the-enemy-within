import assert from "node:assert/strict";
import { test } from "node:test";
import { ChangeEffect, CreateEffect, Duration, EffectFields } from "../src/f2a.ts";
import { Kind } from "../src/g3.ts";

export const PRONE: EffectFields = {
  name: "Prone", description: "On the ground.", rules: [{ rule: "cant", what: "movement" }], duration: { n: 1, unit: "rounds" },
  applySaveAttr: "", applySaveDc: 0, applySaveOutcome: "negates", saveAttr: "agility", saveDc: 12, saveWhen: "end",
  saveAction: true, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false,
  reapply: "refresh", stackLimit: 0,
};

test("effects are an authored kind", () => {
  assert.equal(Kind.parse("effect"), "effect");
});

test("an effect's fields: a name, its rules as filled sentences, its lifecycle", () => {
  assert.deepEqual(EffectFields.parse(PRONE), PRONE);
  assert.equal(EffectFields.safeParse({ ...PRONE, name: "  " }).success, false);
  assert.equal(EffectFields.safeParse({ ...PRONE, saveAttr: "luck" }).success, false);
  assert.equal(EffectFields.safeParse({ ...PRONE, rules: [{ rule: ["nested"] }] }).success, false);
  assert.equal(CreateEffect.safeParse({ fields: PRONE }).success, true);
});

test("how long it lasts: instant, permanent, or so many of a unit", () => {
  assert.equal(Duration.parse("instant"), "instant");
  assert.deepEqual(Duration.parse({ n: 10, unit: "minutes" }), { n: 10, unit: "minutes" });
  assert.equal(Duration.safeParse({ n: 0, unit: "rounds" }).success, false);
  assert.equal(Duration.safeParse({ n: 1, unit: "years" }).success, false);
});

test("a change names only the fields it changes", () => {
  assert.deepEqual(ChangeEffect.parse({ fields: { saveDc: 14 } }), { fields: { saveDc: 14 } });
  assert.equal(ChangeEffect.safeParse({ fields: { stackLimit: -1 } }).success, false);
});
