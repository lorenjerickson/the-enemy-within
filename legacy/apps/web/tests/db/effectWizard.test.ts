import { test } from "node:test";
import assert from "node:assert/strict";
import { listEffectDefs, saveEffectDef, getEffectDef } from "@/lib/db/effectCatalog";
import { compileLifecycle } from "@/lib/effectGrammar";
import { NEW_EFFECT_LIFECYCLE, forRounds } from "@tew/engine/effects";
import { answerLine, answersFromEffect, lifecycleFromAnswers, lifecyclePosted, questions } from "@/lib/effectWizard";

const timing = (e: Record<string, unknown>) => Object.fromEntries([...Object.keys(NEW_EFFECT_LIFECYCLE), "duration"].map((k) => [k, e[k] ?? (NEW_EFFECT_LIFECYCLE as Record<string, unknown>)[k]]));

test("every effect in the catalog opens with its timing as answers and saves back unchanged (lasting rounds)", () => {
  saveEffectDef(null, { name: "Webbed", description: "", modifiers: [], ...forRounds(3), applySaveAttr: "might", applySaveDc: 15, saveAttr: "might", saveDc: 15, saveWhen: "start", saveAction: true, endsOnDamage: true, reapply: "stack", stackLimit: 3 });
  const all = listEffectDefs({ worldId: 1 }).filter((e) => e.duration !== "permanent");
  assert.ok(all.length > 5, "the built-ins are there");
  for (const e of all) {
    const a = answersFromEffect(e);
    assert.deepEqual(timing(lifecycleFromAnswers(a)), timing(e as never), e.name);
    assert.deepEqual(compileLifecycle(lifecyclePosted(a)).lifecycle, lifecycleFromAnswers(a), `${e.name}: what the server reads`);
  }
});

test("anything but an instant effect is asked about saves, endings and stacking; an instant one drops them (E6-6)", () => {
  const id = saveEffectDef(null, { name: "Jolt", description: "", modifiers: [], duration: "instant", applySaveAttr: "agility" });
  const a = answersFromEffect(getEffectDef(id)!);
  assert.deepEqual(questions(a), ["name", "duration", "rules"]);
  assert.equal(lifecycleFromAnswers({ ...a, resist: true }).applySaveAttr, "", "no save on an instant effect");
  for (const duration of ["for", "permanent"] as const) assert.deepEqual(questions({ ...a, duration }), ["name", "duration", "rules", "resist", "shake", "ends", "again"]);
  assert.deepEqual(lifecycleFromAnswers({ ...a, duration: "for", n: 3, unit: "minutes" }).duration, { n: 3, unit: "minutes" });
});

test("each answer has a short line", () => {
  const a = { ...answersFromEffect({ name: "Enervated", ...forRounds(3) }), resist: true, resistAttr: "fortitude" as const, resistDc: 12, shake: true, shakeAttr: "fortitude" as const, shakeDc: 12, shakeAction: true, endsOn: ["damage" as const], again: "stack" as const, stackLimit: 2 };
  assert.deepEqual(questions(a).map((q) => answerLine(q, a, () => "your speed is halved")), [
    ["Name", "Enervated"], ["Lasts", "3 rounds"], ["What it does", "—"], ["Resisted as it lands", "Fortitude DC 12: avoids it"],
    ["Shaken off", "Fortitude DC 12 at the end of each round, or with their action"], ["Also ends when", "they take damage"], ["Put on again", "Stacks (up to 2)"],
  ]);
});

test("the card speaks to whoever it's put on", async () => {
  const { effectCard } = await import("@/lib/effectWizard");
  const a = { ...answersFromEffect({ name: "Enervated", ...forRounds(3) }), resist: true, resistAttr: "fortitude" as const, resistDc: 12, shake: true, shakeAttr: "fortitude" as const, shakeDc: 12 };
  assert.deepEqual(effectCard(a, ["Your speed is halved."]), [
    "Your speed is halved for 3 rounds, unless you make a successful Fortitude saving throw against a DC 12.",
    "At the end of each round you can end the effect with a Fortitude saving throw against a DC 12.",
  ]);
  assert.deepEqual(effectCard({ ...a, resist: false, shake: false, endsOn: ["damage", "attack"], again: "stack", stackLimit: 3 }, ["Your speed is halved.", "When you make an attack roll, subtract 2 from the roll."]), [
    "Your speed is halved; when you make an attack roll, subtract 2 from the roll.",
    "It lasts for 3 rounds.",
    "It ends early if you take damage or you attack.",
    "If it's put on you again, another one runs alongside (up to 3).",
  ]);
  assert.deepEqual(effectCard({ ...a, duration: "permanent", resist: false, shake: false }, ["Your defense increases by 1."]), ["Your defense increases by 1."]);
  assert.deepEqual(effectCard({ ...a, n: 3, unit: "minutes", resist: false, shake: false }, ["Your defense increases by 1."]), ["Your defense increases by 1 for 3 minutes."]);
});
