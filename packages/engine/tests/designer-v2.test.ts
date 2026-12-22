import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import {
  attributesOf, copyBundle, examplesOf, happen, runExample, sentenceWords, thingsFrom, withAttributes, withExample, withRule, writtenRules,
  type Example, type Sentence,
} from "../src/system/designer.ts";
import { validateBundle } from "../src/system/validate.ts";
import type { Bundle } from "../src/system/interpreter.ts";

const ok = <T extends { ok: boolean }>(r: T): Bundle => { assert.ok(r.ok, JSON.stringify(r)); return (r as unknown as { bundle: Bundle }).bundle; };

// V2: frame 4's rule, on a copy of Turn of the Century with V1's Nerve and Resolve.
const base = () => {
  const c = copyBundle(turnOfTheCentury, "s1", "Saltwater");
  const r = withAttributes(c, [...attributesOf(c), "nerve", "resolve"]);
  assert.ok(r.ok);
  return r.bundle;
};
const harm: Sentence = {
  name: "Harm past Nerve", when: "DamageDealt", who: "target",
  if: { left: { event: "amount" }, is: "more", right: { character: "nerve" } },
  change: { value: "resolve", way: "lose", amount: { number: 1 } },
  told: "You lose 1 Resolve: the harm was more than your Nerve.",
};
const ex = (name: string, nerve: number, amount: number, resolve: number, told = true): Example => ({
  name, rule: "mine.harm-past-nerve", given: [{ character: "Ada", values: { resolve: 4, nerve } }],
  when: { event: "DamageDealt", with: { target: "Ada", amount } }, then: [{ value: "resolve", of: "Ada", is: resolve }, ...(told ? [{ told: "Ada" }] : [])],
});

test("V2: a rule from a sentence reads back in the same words and passes the system's checks", () => {
  const r = withRule(base(), harm);
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual(validateBundle(r.bundle as never), []);
  const written = writtenRules(r.bundle);
  assert.equal(written.length, 1);
  assert.deepEqual(sentenceWords(written[0]!.written!), [
    "When a character is dealt damage,", "if the amount is more than their nerve,", "they lose 1 resolve",
    'and are told: "You lose 1 Resolve: the harm was more than your Nerve."',
  ]);
});

test("V2: a change of a value the character doesn't hold is refused, in words and by the load checks", () => {
  const r = withRule(base(), { ...harm, change: { ...harm.change, value: "luck" } });
  assert.ok(!r.ok);
  assert.deepEqual(r.problems, ["A character holds no number called luck."]);
  const raw = structuredClone(base()) as unknown as { rules: unknown[] };
  raw.rules.push({ id: "x", when: "DamageDealt", inputs: { character: { kind: "creature", from: "target" } }, then: [{ change: "character.luck", by: "1" }] });
  assert.match(validateBundle(raw as never).join("\n"), /x: change character.luck: a creature holds no number "luck"/);
});

test("V2: a new rule never replaces one with the same name", () => {
  const b = ok(withRule(base(), harm));
  const again = withRule(b, { ...harm, if: undefined });
  assert.ok(!again.ok);
  assert.deepEqual(again.problems, ["There's already a rule called Harm past Nerve. Give this one another name."]);
  assert.ok(withRule(b, { ...harm, if: undefined }, "mine.harm-past-nerve").ok, "changing it is fine");
});

test("V2: examples pass and fail, and a failure says what came out", () => {
  let b = ok(withRule(base(), harm));
  for (const e of [ex("Harm 3 past Nerve 2", 2, 3, 3), ex("Harm 2 equals Nerve 2", 2, 2, 3), ex("Harm 3 equals Nerve 3", 3, 3, 4, false)]) b = ok(withExample(b, e));
  const results = examplesOf(b, "mine.harm-past-nerve").map((e) => runExample(b, e));
  assert.deepEqual(results.map((r) => r.passes), [true, false, true]);
  assert.deepEqual(results[1]!.got, ["Ada's Resolve is 4", "Ada isn't told anything"]);
  assert.deepEqual(results[1]!.expected, ["Ada's Resolve becomes 3", "Ada is told why"]);
  assert.equal(results[1]!.reads, 'the rule reads "if the amount is more than their Nerve", and here that\'s 2 and 2');
});

test("V2: the sandbox: damage made to happen, the rule resolving in the log, the character's values changed", () => {
  const b = ok(withRule(base(), harm));
  const things = thingsFrom(b, [{ character: "Ada", values: { resolve: 4, nerve: 2 } }, { character: "Wren" }]);
  const r = happen(b, things, { event: "DamageDealt", with: { target: "Ada", amount: 3 } });
  assert.equal(things[0]!.attributes.resolve, 3);
  assert.equal(things[0]!.health.current, 17, "the system's own damage rule ran too");
  const told = r.log.find((l) => l.told);
  assert.deepEqual(told?.told, { who: "Ada", words: "You lose 1 Resolve: the harm was more than your Nerve." });
  assert.ok(r.log.some((l) => l.words === "Ada: Resolve 4 → 3."));
  assert.ok(r.log[0]!.words.startsWith("It deals Ada 3"), r.log[0]!.words);
});

test("V2: the copy's own examples on the generic runner: the ones it supports pass; the rest are listed, not hidden", () => {
  const all = examplesOf(turnOfTheCentury);
  const results = all.map((e) => runExample(turnOfTheCentury, e));
  const health = results.filter((_, i) => (all[i] as { health?: boolean }).health);
  assert.ok(health.length >= 5);
  for (const r of health) assert.ok(r.passes || !r.ran, `${r.name}: expected ${r.expected} got ${r.got} ${r.why ?? ""}`);
  const passing = results.filter((r) => r.passes).length;
  console.log(`generic runner: ${passing} of ${results.length} of the copy's examples pass; not run here: ${results.filter((r) => !r.passes).map((r) => r.name).join("; ")}`);
  assert.ok(passing >= 3, `only ${passing} pass`);
});
