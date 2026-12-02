import { test } from "node:test";
import assert from "node:assert/strict";
import { Effect, EffectInstance, Modifier } from "../src/index.ts";

const poisoned = { id: 7, name: "Poisoned", description: "", modifiers: [{ kind: "roll", roll: "attack", mode: "disadvantage" }, { kind: "periodic", value: "1d4", heal: false, damageType: "poison" }], duration: { n: 3, unit: "rounds" }, saveAttr: "fortitude", saveDc: 12 };

test("effects: an effect gets its lifecycle's defaults; modifiers by kind; an effect on a creature", () => {
  const e = Effect.parse(poisoned);
  assert.deepEqual([e.applySaveAttr, e.saveWhen, e.concentration, e.reapply, e.stackLimit], ["", "end", false, "refresh", 0], "defaults filled in");
  assert.equal(Modifier.safeParse({ kind: "speed", factor: 0.5 }).success, true);
  assert.equal(Modifier.safeParse({ kind: "speed", value: 0.5 }).success, false, "each kind its own fields");
  assert.equal(Modifier.safeParse({ kind: "teleport" }).success, false);
  assert.equal(Modifier.parse({ kind: "aura", effect: 7, radius: 10, who: "enemy", self: false, whenEnds: "ends", look: "poison" }).kind, "aura");
  assert.equal(Modifier.parse({ kind: "trigger", on: "hit", reach: "melee", damage: "1d6", damageType: "fire", saveAttr: "", saveDc: 12, saveHalves: true, effect: 0, effectOn: "other" }).kind, "trigger");
  const effect = Effect.parse(poisoned);
  assert.equal(EffectInstance.parse({ effect, roundsLeft: 3, by: null }).roundsLeft, 3);
  assert.equal(EffectInstance.safeParse({ effect, roundsLeft: 3, by: 0 }).success, false, "put on by a token, or no one");
});
