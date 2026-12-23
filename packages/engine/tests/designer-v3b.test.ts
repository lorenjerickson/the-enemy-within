import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import {
  attributesOf, copyBundle, happen, listsOf, listValues, modifierTargetsOf, runExample, sentenceWords, thingsFrom, valuesInScope, withAttributes,
  withExample, withListValues, withRule, worldListsOf, type Example, type Sentence,
} from "../src/system/designer.ts";
import { MODIFIER_TARGET_GROUPS } from "../src/modifiers.ts";
import { DAMAGE_TYPES, DURATION_UNITS } from "../src/actions.ts";
import { validateBundle } from "../src/system/validate.ts";

const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => { assert.ok(r.ok, JSON.stringify(r)); return r as Extract<T, { ok: true }>; };
const base = () => ok(withAttributes(copyBundle(turnOfTheCentury, "s1", "Saltwater"), [...attributesOf(turnOfTheCentury), "resolve"])).bundle;
const brine = () => ok(withListValues(base(), "damageType", [...listValues(base(), "damageType"), "brine"])).bundle;
const stings: Sentence = {
  name: "Brine stings", when: "DamageDealt", who: "target",
  if: { left: { event: "damageType" }, is: "is", right: { choice: "brine" } },
  change: { value: "resolve", way: "lose", amount: { number: 1 } },
};
const ex = (type: string, resolve: number): Example => ({
  name: `${type} damage`, rule: "mine.brine-stings", given: [{ character: "Ada", values: { resolve: 4 } }],
  when: { event: "DamageDealt", with: { target: "Ada", amount: 3, damageType: type } }, then: [{ value: "resolve", of: "Ada", is: resolve }],
});

test("V3b: Turn of the Century's lists are the code's: damage types, its own durations, what modifiers change", () => {
  assert.deepEqual(listValues(turnOfTheCentury, "damageType"), [...DAMAGE_TYPES]);
  assert.deepEqual(["minute", "hour", "day", ...listValues(turnOfTheCentury, "durationUnit")], DURATION_UNITS.filter(Boolean));
  assert.deepEqual(modifierTargetsOf(turnOfTheCentury).map((g) => [g.group, g.targets.map((t) => [t.value, t.label])]),
    MODIFIER_TARGET_GROUPS.map(([g, opts]) => [g, opts.map(([v, l]) => [v, l])]));
});

test("V3b: add brine, use it in a rule and two examples, and it can't be removed while they use it", () => {
  let b = brine();
  assert.deepEqual(validateBundle(b as never), []);
  const scope = valuesInScope(b, "DamageDealt", "target")!;
  assert.ok(scope.fields.find((f) => f.name === "damageType")!.choices!.includes("brine"));
  b = ok(withRule(b, stings)).bundle;
  assert.deepEqual(sentenceWords(stings, "damage is dealt"), ["When damage is dealt (about the target),", "if the damage type is brine,", "they lose 1 resolve"]);
  b = ok(withExample(b, ex("brine", 3))).bundle;
  b = ok(withExample(b, ex("fire", 4))).bundle;
  assert.deepEqual([runExample(b, ex("brine", 3)).passes, runExample(b, ex("fire", 4)).passes], [true, true]);
  const failing = runExample(b, ex("fire", 3));
  assert.equal(failing.reads, `the rule reads "if the damage type is brine", and here that's fire and brine`);
  const lists = listsOf(b);
  assert.deepEqual(lists.find((l) => l.id === "damageType")!.values.find((v) => v.value === "brine")!.users, ["the rule Brine stings", `the example "brine damage"`]);
  assert.deepEqual(lists.find((l) => l.id === "durationUnit")!.platform, ["minute", "hour", "day"]);
  const gone = withListValues(b, "damageType", listValues(b, "damageType").filter((v) => v !== "brine"));
  assert.deepEqual(gone, { ok: false, problems: ["Brine is used by the rule Brine stings and the example \"brine damage\", so it can't be removed or renamed. To free it, change them to another damage type."] });
  const ada = thingsFrom(b, [{ character: "Ada", values: { resolve: 4 } }]);
  const { log } = happen(b, ada, { event: "DamageDealt", with: { target: "Ada", amount: 3, damageType: "brine" } });
  assert.ok(log.some((l) => /Resolve 4 → 3/i.test(l.words) && l.ruleName === "Brine stings"), JSON.stringify(log));
});

test("V3b: refusals in words: a locked list, twice, a value that isn't the list's, a list value with a number comparison", () => {
  assert.deepEqual(withListValues(base(), "durationUnit", ["turn"]), { ok: false, problems: ["You can't change durations yet."] });
  assert.deepEqual((withListValues(base(), "damageType", [...listValues(base(), "damageType"), "fire"]) as { problems: string[] }).problems, ["Fire is there twice."]);
  assert.deepEqual((withRule(base(), stings) as { problems: string[] }).problems, ["Brine isn't one of the system's damage types."]);
  assert.deepEqual((withRule(brine(), { ...stings, if: { ...stings.if!, is: "atLeast" } }) as { problems: string[] }).problems,
    [`A value from a list is compared with "is" or "is not".`, "Damage dealt carries no number called damage type."]);
  assert.deepEqual((withExample(base(), ex("brine", 3)) as { problems: string[] }).problems, ["Brine isn't one of the system's damage types."]);
  const old = structuredClone(base()) as unknown as { lists: Record<string, unknown> };
  delete old.lists.durationUnit; delete old.lists.modifierTarget;
  assert.deepEqual(listValues(old as never, "durationUnit"), ["turn", "round", "short rest", "long rest"], "a system made before V3b reads Turn of the Century's");
  const saved = ok(withListValues(old as never, "damageType", [...listValues(old as never, "damageType"), "brine"])).bundle as unknown as { lists: Record<string, unknown> };
  assert.ok(saved.lists.durationUnit && saved.lists.modifierTarget, "and writes them on its next save");
});

test("V3b: a world's GM chooses from its system's lists: Turn of the Century's are the code's, and a system with brine offers brine", () => {
  const tew = worldListsOf(turnOfTheCentury);
  assert.deepEqual([tew.damageTypes, tew.durations], [[...DAMAGE_TYPES], DURATION_UNITS.filter(Boolean)]);
  assert.deepEqual(tew.modifierTargets, MODIFIER_TARGET_GROUPS.map(([g, opts]) => [g, opts.map(([v, l]) => [v, l])]));
  assert.ok(worldListsOf(brine()).damageTypes.includes("brine"));
  assert.ok(worldListsOf(base()).modifierTargets.find(([g]) => g === "Attributes")![1].some(([v]) => v === "attribute:resolve"), "an attribute of my own can be modified");
});
