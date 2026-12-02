import { test } from "node:test";
import assert from "node:assert/strict";
import { copyOf, isTuned, tune, tunablesOf } from "@/lib/effectCopy";
import type { Modifier } from "@tew/engine/effects";
import { forRounds } from "@tew/engine/effects";

const poisoned = {
  name: "Poisoned", modifiers: [{ kind: "periodic", value: "1d4", heal: false, damageType: "poison" }, { kind: "boost", target: "attack", value: "-2" }] as Modifier[],
  ...forRounds(3), applySaveAttr: "fortitude" as const, applySaveDc: 12, saveAttr: "fortitude" as const, saveDc: 12,
};

test("what a copy may change: name, rounds, its save DCs, and the numbers in its rules (labelled by their rule)", () => {
  const t = tunablesOf(poisoned);
  assert.deepEqual(t.map((x) => x.path), ["name", "duration.n", "applySaveDc", "saveDc", "modifiers.0.value", "modifiers.1.value"]);
  assert.match(t[4].label, /each round/);
  assert.ok(!tunablesOf({ ...poisoned, duration: "permanent" }).some((x) => x.path === "duration.n"), "permanent: no rounds");
  assert.ok(!tunablesOf({ ...poisoned, applySaveAttr: "" }).some((x) => x.path === "applySaveDc"), "no save as it lands: no DC");
});

test("mild, severe and fatal Poisoned from one catalog effect; the catalog's own is untouched", () => {
  const mild = tune(poisoned, { name: "Mild poison", "duration.n": 2, "modifiers.0.value": "1" });
  const severe = tune(poisoned, { name: "Severe poison", "duration.n": 6, applySaveDc: 15, saveDc: 15, "modifiers.0.value": "2d6", "modifiers.1.value": "-4" });
  const fatal = tune(poisoned, { name: "Deathcap venom", "duration.n": 10, saveDc: 18, "modifiers.0.value": "4d6" });
  assert.deepEqual([mild.duration, (mild.modifiers[0] as { value: string }).value], [{ n: 2, unit: "rounds" }, "1"]);
  assert.deepEqual([severe.applySaveDc, severe.saveDc, (severe.modifiers[1] as { value: string }).value], [15, 15, "-4"]);
  assert.equal(fatal.name, "Deathcap venom");
  assert.deepEqual(poisoned.duration, { n: 3, unit: "rounds" });
  assert.equal((poisoned.modifiers[0] as { value: string }).value, "1d4", "nothing shared with the catalog's");
  assert.ok(isTuned(severe, poisoned) && !isTuned(copyOf(poisoned), poisoned));
});

test("locked parts can't change: which save, damage types, what kind of rule; bad values are refused", () => {
  assert.throws(() => tune(poisoned, { applySaveAttr: "agility" }), /can't be changed/);
  assert.throws(() => tune(poisoned, { "modifiers.0.damage_type": "fire" }), /can't be changed/);
  assert.throws(() => tune(poisoned, { "modifiers.1.target": "defense" }), /can't be changed/);
  assert.throws(() => tune(poisoned, { description: "x" }), /can't be changed/);
  assert.throws(() => tune(poisoned, { "modifiers.0.value": "lots" }), /dice/);
  assert.throws(() => tune(poisoned, { saveDc: 99 }), /from 1 to 40/);
  assert.throws(() => tune(poisoned, { name: "  " }), /blank/);
});

test("retune: the server keeps only the tunable parts of a copy a form sent", async () => {
  const { retune } = await import("@/lib/effectCopy");
  const posted = { ...poisoned, name: "Severe poison", ...forRounds(6), applySaveAttr: "agility" as const, modifiers: [{ ...poisoned.modifiers[0], value: "2d6", damageType: "fire" }, poisoned.modifiers[1]] as Modifier[] };
  const kept = retune(poisoned, posted);
  assert.deepEqual([kept.name, kept.duration, kept.applySaveAttr], ["Severe poison", { n: 6, unit: "rounds" }, "fortitude"], "the save's ability stays");
  assert.deepEqual([(kept.modifiers[0] as { value: string }).value, (kept.modifiers[0] as { damageType: string }).damageType], ["2d6", "poison"], "the damage type stays");
});

test("an effect as a hazard keeps it (put on) tunes the same as the catalog's", async () => {
  const { tunableCopy } = await import("@/lib/effectCopy");
  const { withLifecycleDefaults } = await import("@tew/engine/effects");
  const e = { id: 4, description: "", ...poisoned } as never;
  const back = tunableCopy(withLifecycleDefaults(e));
  assert.deepEqual(tunablesOf(back).map((t) => [t.path, t.value]), tunablesOf(poisoned).map((t) => [t.path, t.value]));
  assert.deepEqual(withLifecycleDefaults(tune(back, { "duration.n": 7 }) as never).duration, { n: 7, unit: "rounds" });
});
