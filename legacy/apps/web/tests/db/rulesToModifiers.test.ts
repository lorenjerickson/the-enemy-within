import { test } from "node:test";
import assert from "node:assert/strict";
import { getEffectDef, listEffectDefs } from "@/lib/db/effectCatalog";
import { rulesToModifiers } from "@/lib/effectRules";
import { MADE_EFFECT, readRule } from "@/lib/effectGrammar";
import type { Trigger } from "@tew/engine/effects";

const rule = (text: string) => {
  const r = readRule(text, listEffectDefs({ worldId: 1 }).map((e) => e.name));
  if (!r.complete) throw new Error(`didn't read: ${r.error}`);
  return r.filled;
};

test("a rule that makes its own stacking effect saves it and points the trigger at it (the effect page's save)", () => {
  const [m] = rulesToModifiers([rule("When you take damage, your defense increases by 1 for 3 rounds.")]) as Trigger[];
  assert.notEqual(m.effect, MADE_EFFECT, "the placeholder is replaced");
  assert.equal("condition" in m, false, "no field from before E4b");
  const made = getEffectDef(m.effect)!;
  assert.deepEqual([made.duration, made.reapply, made.modifiers], [{ n: 3, unit: "rounds" }, "stack", [{ kind: "boost", target: "defense", value: "+1" }]]);
  const [again] = rulesToModifiers([rule("When you take damage, your defense increases by 1 for 3 rounds.")]) as Trigger[];
  assert.equal(again.effect, m.effect, "a second rule like it reuses the effect of that name");
});

test("an unfinished rule is refused", () => {
  assert.throws(() => rulesToModifiers([{ rule: "when" }]), /isn't finished/);
});
