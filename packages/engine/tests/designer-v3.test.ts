import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import {
  attributesOf, copyBundle, domainOf, eventNameFrom, happen, phraseOf, runExample, sentenceWords, thingsFrom, withAttributes, withEvent, withExample,
  withFields, withKind, withPhrase, withRule, writtenRules, type Example,
} from "../src/system/designer.ts";
import { validateBundle } from "../src/system/validate.ts";
import type { Bundle } from "../src/system/interpreter.ts";

const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => { assert.ok(r.ok, JSON.stringify(r)); return r as Extract<T, { ok: true }>; };
const base = () => ok(withAttributes(copyBundle(turnOfTheCentury, "s1", "Saltwater"), [...attributesOf(turnOfTheCentury), "nerve", "resolve"])).bundle;
const omen = () => {
  let b = ok(withKind(base(), "Omen")).bundle;
  b = ok(withFields(b, "omen", [{ name: "strength", type: "int" }, { name: "foretells", type: "text" }, { name: "clarity", type: "enum", values: ["faint", "clear", "dire"] }, { name: "belongs to", type: "character" }])).bundle;
  return ok(withEvent(b, { phrase: "an omen is revealed", owner: { role: "omen", kind: "omen" }, others: [{ role: "character", kind: "character" }], fields: [{ name: "how clearly", type: "int" }] })).bundle;
};

test("V3: a kind of my own, its data and its event, checked whole and shown under it", () => {
  const b = omen();
  assert.deepEqual(validateBundle(b as never), []);
  const d = domainOf(b);
  const k = d.kinds.find((x) => x.id === "omen")!;
  assert.deepEqual([k.name, k.mine, k.platform], ["Omen", true, false]);
  assert.deepEqual(k.fields.map((f) => [f.name, f.type]), [["strength", "int"], ["foretells", "text"], ["clarity", "enum"], ["belongsTo", "character"]]);
  assert.deepEqual(k.events.map((e) => [e.name, e.phrase, e.owner]), [["OmenRevealed", "an omen is revealed", "omen"]]);
  assert.deepEqual(k.events[0]!.roles, [{ role: "omen", kind: "omen", optional: false }, { role: "character", kind: "character", optional: false }]);
  assert.ok(!d.kinds.find((x) => x.id === "character")!.events.some((e) => e.name === "OmenRevealed"), "it sits under its owner, not its first role's kind only");
});

test("V3: refusals in words: a taken kind, a platform kind's data, a link to nothing, an owner that isn't a role", () => {
  assert.deepEqual(withKind(omen(), "omen"), { ok: false, problems: ["There's already a kind called Omen."] });
  assert.match((withFields(omen(), "character", []) as { problems: string[] }).problems[0]!, /came with the system you started from/);
  assert.deepEqual((withFields(omen(), "omen", [{ name: "x", type: "relic" }]) as { problems: string[] }).problems, ["X: there's no kind relic to link to."]);
  assert.deepEqual((withFields(omen(), "omen", [{ name: "clarity", type: "enum", values: [] }]) as { problems: string[] }).problems.at(-1), "Clarity: say the choices it's one of.");
  const raw = structuredClone(omen()) as unknown as { events: Record<string, { owner: string }> };
  raw.events.OmenRevealed!.owner = "nobody";
  assert.match(validateBundle(raw as never).join("\n"), /event OmenRevealed: its owner "nobody" isn't one of its roles/);
});

test("V3: phrases: guessed for the copy's events, kept when written, read by the rule's sentence", () => {
  const b = omen();
  assert.equal(phraseOf(b, "DamageDealt"), "damage is dealt");
  assert.equal(phraseOf(b, "Downed"), "a character is downed");
  assert.equal(eventNameFrom("an omen is revealed"), "OmenRevealed");
  const p = ok(withPhrase(b, "DamageDealt", "a character takes harm")).bundle;
  assert.equal(phraseOf(p, "DamageDealt"), "a character takes harm");
  assert.equal(sentenceWords({ name: "x", when: "DamageDealt", who: "target", change: { value: "resolve", way: "lose", amount: { number: 1 } } }, phraseOf(p, "DamageDealt"))[0], "When a character takes harm,");
});

test("V3: a rule on my kind's event, proved and tried with a sample omen; a field it uses can't go", () => {
  let b = omen();
  const r = ok(withRule(b, { name: "Omen weighs on Resolve", when: "OmenRevealed", who: "character", if: { left: { event: "howClearly" }, is: "atLeast", right: { number: 2 } }, change: { value: "resolve", way: "lose", amount: { number: 1 } }, told: "The omen weighs on you." }));
  b = r.bundle;
  b = ok(withExample(b, { name: "A clear omen", rule: r.id, given: [{ character: "Ada", values: { resolve: 4 } }, { character: "Omen 1", kind: "omen", values: { strength: 2 } }], when: { event: "OmenRevealed", with: { omen: "Omen 1", character: "Ada", howClearly: 2 } }, then: [{ value: "resolve", of: "Ada", is: 3 }, { told: "Ada" }] })).bundle;
  assert.ok(runExample(b, writtenRules(b).length ? (b as unknown as { specs: never[] }).specs.at(-1)! : (null as never)).passes);
  const things = thingsFrom(b, [{ character: "Ada" }, { character: "Omen 1", kind: "omen" }]);
  assert.deepEqual([things[1]!.strength, things[1]!.clarity, things[1]!.foretells], [0, "faint", ""]);
  const out = happen(b, things, { event: "OmenRevealed", with: { omen: "Omen 1", character: "Ada", howClearly: 3 } });
  assert.equal(out.log[0]!.words, "An omen is revealed.");
  assert.equal(things[0]!.attributes.resolve, 9);
  // The rule reads "how clearly" from the event, so the event can't lose it; the example's "strength" keeps the field.
  assert.match((withFields(b, "omen", [{ name: "foretells", type: "text" }]) as { problems: string[] }).problems[0]!, /^Strength is used by 1 example/);
});

test("V3: a rule reads the omen's own data: its Strength, in the sentence, the example and the sandbox", () => {
  let b = omen();
  const r = ok(withRule(b, { name: "Omen weighs on Resolve", when: "OmenRevealed", who: "character", if: { left: { thing: "omen", value: "strength" }, is: "atLeast", right: { number: 2 } }, change: { value: "resolve", way: "lose", amount: { number: 1 } } }));
  b = r.bundle;
  assert.equal(sentenceWords(writtenRules(b)[0]!.written as never)[1], "if the omen's strength is at least 2,");
  const ex = (strength: number): Example => ({ name: `Strength ${strength}`, rule: r.id, given: [{ character: "Ada", values: { resolve: 4 } }, { character: "Omen 1", kind: "omen", values: { strength } }], when: { event: "OmenRevealed", with: { omen: "Omen 1", character: "Ada", howClearly: 0 } }, then: [{ value: "resolve", of: "Ada", is: strength >= 2 ? 3 : 4 }] });
  assert.ok(runExample(b, ex(2)).passes);
  assert.ok(runExample(b, ex(1)).passes);
  assert.deepEqual((withRule(omen(), { name: "x", when: "OmenRevealed", who: "character", if: { left: { thing: "omen", value: "foretells" }, is: "more", right: { number: 1 } }, change: { value: "resolve", way: "lose", amount: { number: 1 } } }) as { problems: string[] }).problems, ["Omen holds no number called foretells."]);
  // The rule uses Strength, so Strength can't go.
  assert.match((withFields(b, "omen", [{ name: "foretells", type: "text" }]) as { problems: string[] }).problems[0]!, /^Strength is used by the rule Omen weighs on Resolve/);
});
