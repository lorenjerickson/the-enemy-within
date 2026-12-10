import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { Effect, EffectInstance, Modifier } from "../src/index.ts";

const poisoned = { id: u(7), name: "Poisoned", description: "", modifiers: [{ kind: "roll", roll: "attack", mode: "disadvantage" }, { kind: "periodic", value: "1d4", heal: false, damageType: "poison" }], duration: { n: 3, unit: "rounds" }, saveAttr: "fortitude", saveDc: 12 };

test("effects: an effect gives its whole lifecycle (nothing filled in); modifiers by kind; an effect on a creature", () => {
  assert.equal(Effect.safeParse(poisoned).success, false, "a lifecycle field missing: refused, not filled in (deferred 1)");
  const full = { ...poisoned, applySaveAttr: "", applySaveDc: 12, applySaveOutcome: "negates", saveWhen: "end", saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0 };
  const e = Effect.parse(full);
  assert.deepEqual([e.applySaveAttr, e.saveWhen, e.concentration, e.reapply, e.stackLimit], ["", "end", false, "refresh", 0]);
  assert.equal(Modifier.safeParse({ kind: "speed", factor: 0.5 }).success, true);
  assert.equal(Modifier.safeParse({ kind: "speed", value: 0.5 }).success, false, "each kind its own fields");
  assert.equal(Modifier.safeParse({ kind: "teleport" }).success, false);
  assert.equal(Modifier.parse({ kind: "aura", effect: u(7), radius: 10, who: "enemy", self: false, whenEnds: "ends", look: "poison" }).kind, "aura");
  assert.equal(Modifier.parse({ kind: "trigger", on: "hit", reach: "melee", damage: "1d6", damageType: "fire", saveAttr: "", saveDc: 12, saveHalves: true, effect: 0, effectOn: "other" }).kind, "trigger");
  const effect = Effect.parse(full);
  assert.equal(EffectInstance.parse({ effect, roundsLeft: 3, by: null }).roundsLeft, 3);
  assert.equal(EffectInstance.safeParse({ effect, roundsLeft: 3, by: 0 }).success, false, "put on by a token, or no one");
});
