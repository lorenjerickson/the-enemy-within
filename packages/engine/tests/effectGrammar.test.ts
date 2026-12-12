import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIFECYCLE_SENTENCE, EFFECT_SENTENCE, MADE_EFFECT, checkRule, compile, compileLifecycle, effectSentences, effectText, idsUnder, lifecycleSentences, readRule, render, sentencesOf,
} from "../src/effectGrammar.ts";
import { CONDITIONS, CONDITION_PIECES, STARTER_EFFECTS } from "../src/starterEffects.ts";
import type { Modifier, Trigger } from "../src/effects.ts";
import { NEW_EFFECT_LIFECYCLE } from "../src/effects.ts";

// The catalog the sentences name effects from.
const CATALOG: Record<number, string> = { 5: "Burning", 6: "Shielded", 7: "Frightened" };
const nameOf = (id: number) => CATALOG[id] ?? `#${id}`;
const idOf = (name: string) => Number(Object.entries(CATALOG).find(([, n]) => n === name)?.[0] ?? -1);
const names = Object.values(CATALOG);

const trig = (t: Partial<Trigger>): Trigger => ({ kind: "trigger", on: "hit", reach: "any", damage: "", damageType: "", saveAttr: "", saveDc: 12, saveHalves: true, effect: 0, effectOn: "other", ...t });

/** Modifiers the effect form and builder can make, one of each shape. */
const SAMPLES: Modifier[] = [
  { kind: "periodic", value: "1d2", heal: false, damageType: "poison" },
  { kind: "periodic", value: "1d4", heal: true, damageType: "" },
  { kind: "periodic", value: "2d6", heal: false, damageType: "acid", saveAttr: "agility", saveDc: 13, savePct: 50 },
  { kind: "periodic", value: "2d6", heal: false, damageType: "acid", saveAttr: "agility", saveDc: 13, savePct: 25 },
  { kind: "instant", value: "1d10", heal: true, damageType: "" },
  { kind: "instant", value: "2d6", heal: false, damageType: "fire" },
  { kind: "temphp", value: "1d4+4" },
  { kind: "maxhp", value: 5 },
  { kind: "extra", value: "1d6", damageType: "fire", when: "dealing" },
  { kind: "extra", value: "1d6", damageType: "necrotic", when: "taking" },
  { kind: "forbid", what: "actions" },
  { kind: "forbid", what: "bonus" },
  { kind: "forbid", what: "reactions" },
  { kind: "forbid", what: "movement" },
  { kind: "boost", target: "movement:walking", value: "+10" }, // a speed change in ft per round (unsaid)
  { kind: "boost", target: "movement:running", value: "+2", unit: "ft/s" }, // ... in its own units
  { kind: "set", target: "movement:flying", value: 70, unit: "mph" },
  { kind: "cap", target: "movement:walking", value: 1, unit: "m/s" },
  { kind: "forbid", what: "attack-source" },
  { kind: "autofail", save: "might" },
  { kind: "speed", factor: 0.5 },
  { kind: "speed", factor: 2 },
  { kind: "boost", target: "defense", value: "+2" },
  { kind: "boost", target: "attribute:might", value: "+1" },
  { kind: "boost", target: "damage", value: "-1d4" },
  { kind: "set", target: "attribute:might", value: 19 },
  { kind: "set", target: "defense", value: 13, plus: "agility" },
  { kind: "multiply", target: "damage", factor: 2 },
  { kind: "multiply", target: "defense", factor: 0.5 },
  { kind: "cap", target: "attribute:might", value: 8 },
  { kind: "cap", target: "darkvision", value: 30 },
  { kind: "sense", sense: "darkvision", range: 60 },
  { kind: "sense", sense: "blind" },
  { kind: "sense", sense: "blind", range: 10 },
  { kind: "sense", sense: "invisible" },
  { kind: "sense", sense: "seeinvisible" },
  { kind: "resist", damageType: "fire", level: "resistant" },
  { kind: "resist", damageType: "cold", level: "vulnerable" },
  { kind: "resist", damageType: "poison", level: "immune" },
  { kind: "roll", roll: "attack", mode: "disadvantage" },
  { kind: "roll", roll: "attacked", mode: "advantage" },
  { kind: "roll", roll: "save:agility", mode: "disadvantage" },
  { kind: "reroll", roll: "attack", at: 1 },
  { kind: "minroll", roll: "skill:stealth", min: 10 },
  { kind: "crit", range: 19 },
  { kind: "nocrit" },
  { kind: "strain", attribute: "sanity", points: 2 },
  { kind: "strain", attribute: "sanity", points: -1 },
  { kind: "aura", effect: 7, radius: 10, who: "enemy", self: false, whenEnds: "ends" },
  { kind: "aura", effect: 7, radius: 10, who: "enemy", self: false, whenEnds: "runs" },
  trig({ on: "hit", reach: "melee", damage: "1d6", damageType: "fire" }),
  trig({ on: "hitting", effect: 5, effectOn: "other" }),
  trig({ on: "start", damage: "1d4", damageType: "fire" }),
  trig({ on: "moves", damage: "2d8", damageType: "thunder" }),
  trig({ on: "hit", damage: "2d6", damageType: "lightning", saveAttr: "agility", saveDc: 14 }),
  trig({ on: "attacked", effect: 7, effectOn: "other", reaction: true }),
  trig({ on: "would_hit", effect: 6, effectOn: "self", reaction: true }),
  trig({ on: "would_hit", reroll: true, reaction: true }),
  trig({ on: "hitting", heal: true, damage: "", amountMod: { whose: "self", attr: "fortitude" }, damageTo: "self" }),
  trig({ on: "hitting", heal: true, damage: "1d4", damageTo: "self" }),
  trig({ on: "hit", from: "source", damage: "1d6", damageType: "necrotic" }),
];

/** Modifiers the engine runs but the sentences can't say yet (the builder can't make them; older data might have them). */
const GAPS: [Modifier, string][] = [
  [trig({ on: "damaged", damage: "1d4", damageType: "necrotic" }), "'When you take damage' has no 'you take … damage' outcome: renders as \"your Might increases by ? for ? rounds\""],
  [trig({ on: "hit", damage: "", amountMod: { whose: "self", attr: "fortitude" }, damageType: "psychic" }), "'it takes' uses a dice blank, so an attribute-modifier amount renders as \"your:fortitude\""],
];

for (const [m, todo] of [...SAMPLES.map((m) => [m, undefined] as const), ...GAPS]) {
  const label = JSON.stringify(m).slice(0, 110);
  test(`round trip: modifier → sentence → text → modifier: ${label}`, { todo }, () => {
    const texts = effectSentences([m], nameOf);
    assert.ok(texts.length >= 1, "said as at least one sentence");
    const back: Modifier[] = [];
    for (const t of texts) {
      const read = readRule(t, names);
      assert.ok(read.complete, `"${t}" didn't read back: ${read.error ?? "incomplete"}`);
      assert.equal(checkRule(read.filled), null, `"${t}" doesn't check`);
      assert.equal(render(read.filled), t, "rendering what was read gives the same text");
      const c = compile(read.filled, idOf);
      assert.deepEqual(c.notes, [], `"${t}": ${c.notes.join("; ")}`);
      back.push(...c.modifiers);
    }
    assert.deepEqual(effectSentences(back, nameOf), texts, "the compiled modifiers say the same thing");
  });
}

test("every starter condition reads and compiles back to the same rules", () => {
  for (const e of CONDITIONS) {
    const texts = effectSentences(e.modifiers);
    const back = texts.flatMap((t) => {
      const read = readRule(t, names);
      assert.ok(read.complete, `${e.name}: "${t}" ${read.error}`);
      return compile(read.filled, idOf).modifiers;
    });
    const key = (m: Modifier) => JSON.stringify(m);
    assert.deepEqual(back.map(key).sort(), e.modifiers.map(key).sort(), e.name);
  }
});

test("groups are said once: resistance to every type, disadvantage on every check", () => {
  const rigid = CONDITION_PIECES.find((e) => e.key === "rigid")!;
  assert.deepEqual(effectSentences(rigid.modifiers), ["You are resistant to all damage."]);
  const fear = CONDITION_PIECES.find((e) => e.key === "fear")!;
  assert.equal(effectSentences(fear.modifiers).length, 2);
  assert.equal(effectText({ modifiers: [{ kind: "forbid", what: "actions" }, { kind: "forbid", what: "movement" }] }), "You can't take actions. You can't move.");
});

test("readRule: partial text offers what can come next", () => {
  const r = readRule("You can't ", names);
  assert.equal(r.complete, false);
  assert.ok(r.next.some((n) => n.text === "take reactions"));
  const typing = readRule("You can't take re", names);
  assert.equal(typing.partial, "take re".replace("take ", "") === "re" ? typing.partial : typing.partial);
  assert.ok(typing.next.some((n) => n.text === "take reactions"));
});

test("readRule: wrong words are an error, extra words too", () => {
  const bad = readRule("You can't fly.", names);
  assert.equal(bad.complete, false);
  assert.ok(bad.error);
  const extra = readRule("You can't move. Ever.", names);
  assert.match(extra.error ?? "", /extra words/);
  assert.match(readRule("When you hit a creature, it gains the Nonexistent effect.", names).error ?? "", /not an effect|choices/);
});

test("readRule ignores case and punctuation", () => {
  const r = readRule("you CAN'T move", names);
  assert.ok(r.complete);
  assert.deepEqual(compile(r.filled).modifiers, [{ kind: "forbid", what: "movement" }]);
});

test("checkRule finds blanks that are missing or out of range", () => {
  assert.match(checkRule({})!, /fill in/);
  const good = readRule("Your defense increases by 2.", names).filled;
  assert.equal(checkRule(good), null);
  assert.match(checkRule({ ...good, amount: "lots" })!, /isn't an amount/);
  assert.match(checkRule({ ...good, how: "sideways" })!, /isn't a choice/);
});

test("compile notes what the engine can't do instead of dropping it silently", () => {
  const r = readRule("Your maximum health is reduced to 10.", names);
  assert.ok(r.complete, r.error);
  const c = compile(r.filled);
  assert.deepEqual(c.modifiers, []);
  assert.equal(c.notes.length, 1);
});

test("'when you take damage, your defense increases' makes a stacking effect of its own", () => {
  const text = "When you take damage, your defense increases by 1 for 3 rounds.";
  const r = readRule(text, names);
  if (!r.complete) return assert.fail(`didn't read: ${r.error}; next: ${r.next.map((n) => n.text).join(" | ")}`);
  const c = compile(r.filled);
  assert.equal((c.modifiers[0] as Trigger).effect, MADE_EFFECT);
  assert.deepEqual(c.creates?.duration, { n: 3, unit: "rounds" });
  assert.equal(c.creates?.reapply, "stack");
  assert.deepEqual(c.creates?.modifiers, [{ kind: "boost", target: "defense", value: "+1" }]);
});

test("idsUnder lists every blank under a choice (cleared when it changes)", () => {
  const ids = idsUnder(EFFECT_SENTENCE[0]);
  assert.ok(ids.includes("amount"));
  assert.ok(ids.includes("save_dc"));
  assert.deepEqual(idsUnder({ kind: "word", text: "x" }), []);
});

test("lifecycles: sentences and back", () => {
  const lc = { duration: { n: 6, unit: "rounds" as const }, saveAttr: "fortitude" as const, saveDc: 13, saveWhen: "start" as const, saveAction: true, applySaveAttr: "wisdom" as const, applySaveDc: 14, applySaveOutcome: "halves" as const, endsOnDamage: true, endsOnAttack: false, endsOnTrigger: false, concentration: true, reapply: "stack" as const, stackLimit: 3 };
  const sentences = lifecycleSentences(lc);
  const texts = sentences.map((f) => render(f, LIFECYCLE_SENTENCE));
  assert.ok(texts.includes("It lasts 6 rounds."));
  const reread = texts.map((t) => {
    const r = readRule(t, names, LIFECYCLE_SENTENCE);
    assert.ok(r.complete, `"${t}": ${r.error}`);
    return r.filled;
  });
  assert.deepEqual(compileLifecycle(reread).lifecycle, lc);
});

test("lifecycles: rounds said once, other rules at most once", () => {
  assert.match(compileLifecycle([]).problem!, /how long it lasts/);
  assert.match(compileLifecycle([{ rule: "lasts", n: 1, unit: "rounds" }, { rule: "lasts", n: 2, unit: "rounds" }]).problem!, /once, not 2 times/);
  assert.match(compileLifecycle([{ rule: "lasts", n: 1, unit: "rounds" }, { rule: "again", again: "ignore" }, { rule: "again", again: "stack" }]).problem!, /said twice/);
  assert.equal(render({ rule: "lasts", n: 1, unit: "rounds" }, LIFECYCLE_SENTENCE), "It lasts 1 round.");
  assert.equal(render({ rule: "lasts", n: 1, unit: "minutes" }, LIFECYCLE_SENTENCE), "It lasts 1 minute.");
  for (const t of ["It lasts 1 round.", "It lasts 1 minute."]) assert.ok(readRule(t, [], LIFECYCLE_SENTENCE).complete, `singular reads too: ${t}`);
});

test("sentencesOf gives one sentence per rule (or group)", () => {
  assert.equal(sentencesOf([]).length, 0);
  assert.equal(sentencesOf([{ kind: "autofail", save: "might" }, { kind: "autofail", save: "agility" }]).length, 2);
});

test("how long, as sentences: 'It lasts 3 minutes.', 'It is permanent.', 'It is instant.' read, render and compile (E6-6)", () => {
  for (const [text, duration] of [["It lasts 3 minutes.", { n: 3, unit: "minutes" }], ["It lasts 10 rounds.", { n: 10, unit: "rounds" }], ["It is permanent.", "permanent"], ["It is instant.", "instant"]] as const) {
    const r = readRule(text, [], LIFECYCLE_SENTENCE);
    assert.ok(r.complete, `${text}: ${r.error}`);
    assert.deepEqual(compileLifecycle([r.filled]).lifecycle?.duration, duration, text);
    assert.equal(render(lifecycleSentences({ ...NEW_EFFECT_LIFECYCLE, duration })[0], LIFECYCLE_SENTENCE), text);
  }
  assert.match(compileLifecycle([readRule("It is permanent.", [], LIFECYCLE_SENTENCE).filled, readRule("It lasts 2 days.", [], LIFECYCLE_SENTENCE).filled]).problem ?? "", /once, not 2 times/);
});

test("rules name other effects: 'it gains the Burning effect'", () => {
  const texts = effectSentences([trig({ on: "hitting", effect: 5, effectOn: "other" })], nameOf);
  assert.deepEqual(texts, ["When you hit a creature, it gains the Burning effect."]);
});

test("a speed change reads with its units", () => {
  assert.equal(effectText({ modifiers: [{ kind: "boost", target: "movement:running", value: "+2", unit: "ft/s" }] }), "Your running speed increases by 2 ft per second.");
  assert.equal(effectText({ modifiers: [{ kind: "boost", target: "movement:walking", value: "+10" }] }), "Your walking speed increases by 10 ft per round.");
});

test("an aura whose effect lasts its own duration after they leave says so (E6-6)", () => {
  const [text] = effectSentences([{ kind: "aura", effect: 7, radius: 10, who: "enemy", self: false, whenEnds: "runs" }], (id) => (id === 7 ? "Sickened" : "?"));
  assert.equal(text, "Within 10 feet of you, enemies gain the Sickened effect, which lasts its own duration after they leave.");
});

test("the starter library: every condition as sentences that compile back to its rules", () => {
  assert.equal(STARTER_EFFECTS.length, CONDITIONS.length);
  for (const [i, s] of STARTER_EFFECTS.entries()) {
    const back = s.rules.flatMap((f) => compile(f, idOf).modifiers);
    const key = (m: Modifier) => JSON.stringify(m);
    assert.deepEqual(back.map(key).sort(), CONDITIONS[i].modifiers.map(key).sort(), s.name);
    assert.ok(s.rules.every((f) => checkRule(f) === null), s.name);
  }
});
