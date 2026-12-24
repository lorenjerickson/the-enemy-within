import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { conditionUsers, conditionsOf, gatherConditions, runConditionExample, tryCondition, useProblems, vocabularyOf, withCondition, withoutCondition, type ConditionDraft, type Test, type Value } from "../src/system/conditions.ts";
import { copyBundle } from "../src/system/designer.ts";
import { parse } from "../src/system/expr.ts";
import { exprText } from "../src/system/exprText.ts";
import { loadSystem, type Bundle } from "../src/system/interpreter.ts";

type Raw = { formulas: Record<string, { expr: string; condition?: unknown }>; rules: { id: string }[]; diagram?: unknown };
const base = () => copyBundle(turnOfTheCentury, "mine", "Mine");
const raw = (b: Bundle) => b as unknown as Raw;
const ok = (r: { ok: true; bundle: Bundle } | { ok: false; problems: string[] }) => { assert.ok(r.ok, JSON.stringify(r)); return r.bundle; };
const no = (r: { ok: boolean; problems?: string[] }) => { assert.equal(r.ok, false); return r.problems!.join("\n"); };
const at = (root: string, ...path: string[]): Value => ({ is: "path", root, path });
const draftOf = (b: Bundle, id: string): ConditionDraft => { const c = conditionsOf(b).find((x) => x.id === id)!; return { name: c.name, inputs: c.inputs.map(({ id, name, type }) => ({ id, name, type })), test: c.test, examples: c.examples.map((e) => e.example) }; };
const hurt: ConditionDraft = { name: "Is bloodied", inputs: [{ id: "creature", name: "creature", type: "creature" }], examples: [],
  test: { is: "compare", op: "<", a: at("creature", "health", "current"), b: { is: "calc", op: "/", a: at("creature", "health", "max"), b: { is: "number", value: 2 } } } };

test("every formula and rule expression reads back the same after it's written out", () => {
  const all: string[] = Object.values(raw(turnOfTheCentury).formulas).map((f) => f.expr);
  JSON.stringify(raw(turnOfTheCentury).rules, (k, v) => { if (["if", "where", "forEach"].includes(k) && typeof v === "string") all.push(v); return v; });
  assert.ok(all.length > 80);
  for (const e of all) assert.deepEqual(parse(exprText(parse(e))), parse(e), e);
});

test("the ten yes/no formulas are the library, and saving one unchanged keeps the bundle's words exactly", () => {
  const b = base(), all = conditionsOf(b);
  assert.deepEqual(all.map((c) => c.id).sort(), ["blocksWalking", "canSee", "enemyAdjacent", "has", "hasTrigger", "isDown", "isHidden", "seenByEnemy", "zoneOnce", "zoneStops"]);
  assert.deepEqual(all.filter((c) => !c.test).map((c) => c.id).sort(), ["blocksWalking", "zoneOnce", "zoneStops"]);
  for (const c of all) {
    assert.ok(c.rows.length, c.id);
    const saved = raw(ok(withCondition(b, draftOf(b, c.id), c.id)));
    for (const [sig, f] of Object.entries(raw(b).formulas)) assert.equal(saved.formulas[sig]?.expr, f.expr, sig);
    assert.deepEqual(saved.rules, raw(b).rules);
  }
  assert.match(conditionUsers(b, "isHidden").join("; "), /the rules hide stealth.*the condition Can see/);
});

test("a system saved before conditions had names still shows them, unchanged on disk", () => {
  const old = base();
  for (const f of Object.values(raw(old).formulas)) delete f.condition;
  const before = structuredClone(old);
  assert.equal(conditionsOf(old).length, 10);
  assert.equal(conditionsOf(old).find((c) => c.id === "canSee")!.name, "Can see");
  assert.deepEqual(old, before);
});

test("a new condition becomes one of the system's formulas, and the rules' interpreter runs it", () => {
  const made = withCondition(base(), hurt);
  const b = ok(made);
  assert.equal(raw(b).formulas["isBloodied(creature)"].expr, "creature.health.current < (creature.health.max / 2)");
  const run = loadSystem(b, {} as never).formula("isBloodied");
  assert.equal(run({ health: { current: 4, max: 10 } }), true);
  assert.equal(run({ health: { current: 5, max: 10 } }), false);
  assert.deepEqual(conditionsOf(b).find((c) => c.id === "isBloodied")!.test, hurt.test);
});

test("tests combine: all, any, not, another condition, a platform fact and any of a list", () => {
  const each: Test = { is: "some", list: { is: "call", fn: "creatures", args: [] }, item: "it", of: { is: "all", of: [
    { is: "not", of: { is: "check", fn: "isDown", args: [at("it")] } }, { is: "any", of: [{ is: "check", fn: "adjacent", args: [at("creature"), at("it")] }, { is: "compare", op: "<=", a: { is: "call", fn: "distance", args: [at("creature"), at("it")] }, b: { is: "number", value: 2 } }] }] } };
  const b = ok(withCondition(base(), { ...hurt, name: "Has company", test: each }));
  assert.deepEqual(conditionsOf(b).find((c) => c.id === "hasCompany")!.test, each);
  const facts: Record<string, number | string | boolean> = { "creatures()": 1, "creatures()[0].health.current": 3, "adjacent(creature, creatures()[0])": false, "distance(creature, creatures()[0])": 2 };
  assert.equal(runConditionExample(b, "hasCompany", { facts, expect: true }).passes, true);
  assert.equal(runConditionExample(b, "hasCompany", { facts: { ...facts, "creatures()[0].health.current": 0 }, expect: false }).passes, true);
  assert.match(conditionUsers(b, "isDown").join("; "), /the condition Has company/);
});

test("an example asks for what it hasn't been told, one at a time, and never assumes", () => {
  const b = base(), first = runConditionExample(b, "isDown", { facts: {}, expect: true });
  assert.deepEqual([first.got, first.passes, first.need?.key, first.need?.answer], [null, false, "c.health.current", "number"]);
  assert.equal(runConditionExample(b, "isDown", { facts: { "c.health.current": 0 }, expect: true }).passes, true);
  assert.equal(runConditionExample(b, "isDown", { facts: { "c.health.current": 1 }, expect: true }).passes, false);
});

test("changing a condition's test changes its examples' results and the rules that use it, never the original", () => {
  const facts = { "c.health.current": 1 };
  const kept = ok(withCondition(base(), { ...draftOf(base(), "isDown"), examples: [{ name: "One left", facts, expect: false }] }, "isDown"));
  assert.equal(conditionsOf(kept).find((c) => c.id === "isDown")!.examples[0].result.passes, true);
  const draft = draftOf(kept, "isDown");
  const looser: ConditionDraft = { ...draft, test: { is: "compare", op: "<=", a: at("c", "health", "current"), b: { is: "number", value: 1 } } };
  const tried = tryCondition(kept, looser, { facts, expect: false }, "isDown");
  assert.ok(tried.ok && tried.result.got === true && !tried.result.passes);
  assert.equal(conditionsOf(kept).find((c) => c.id === "isDown")!.examples[0].result.passes, true, "trying keeps nothing");
  const saved = ok(withCondition(kept, looser, "isDown"));
  assert.equal(conditionsOf(saved).find((c) => c.id === "isDown")!.examples[0].result.passes, false);
  assert.equal(loadSystem(saved, {} as never).formula("isDown")({ health: { current: 1 } }), true);
});

test("a rename keeps what uses it; one in use can't be removed or have its inputs changed, naming what does", () => {
  const b = base(), draft = draftOf(b, "isHidden");
  const renamed = ok(withCondition(b, { ...draft, name: "Out of sight" }, "isHidden"));
  assert.equal(conditionsOf(renamed).find((c) => c.id === "isHidden")!.name, "Out of sight");
  assert.deepEqual(raw(renamed).rules, raw(b).rules);
  assert.match(no(withoutCondition(b, "isHidden")), /^Is hidden is used by the rules hide stealth.*so it can't be removed\.$/);
  assert.match(no(withCondition(b, { ...draft, inputs: [...draft.inputs, { id: "other", name: "other", type: "creature" }] }, "isHidden")), /is used by .* so its inputs can't change/);
  for (const id of ["isDown", "blocksWalking", "zoneStops", "zoneOnce"]) assert.match(no(withoutCondition(b, id)), /used by the platform/);
  const made = ok(withCondition(b, hurt));
  assert.deepEqual(raw(ok(withoutCondition(made, "isBloodied"))).formulas, raw(b).formulas);
});

test("a condition that can't work is refused in plain words", () => {
  const b = ok(withCondition(base(), hurt));
  const check = (fn: string, ...args: Value[]): Test => ({ is: "check", fn, args });
  assert.match(no(withCondition(b, hurt)), /already a condition called Is bloodied/);
  assert.match(no(withCondition(b, { ...hurt, name: " " })), /needs a name/);
  assert.match(no(withCondition(b, { ...hurt, name: "Odd", test: { is: "all", of: [] } })), /still empty/);
  assert.match(no(withCondition(b, { ...hurt, name: "Odd", test: check("sees", at("creature")) })), /takes 2 inputs/);
  assert.match(no(withCondition(b, { ...hurt, test: check("isBloodied", at("creature")) }, "isBloodied")), /would test itself/);
  const two = ok(withCondition(b, { ...hurt, name: "Second", test: check("isBloodied", at("creature")) }));
  assert.match(no(withCondition(two, { ...hurt, test: check("second", at("creature")) }, "isBloodied")), /would test itself/);
  assert.match(no(withCondition(b, { ...hurt, name: "Odd", inputs: [{ id: "area", name: "area", type: "hazard" }], test: check("isDown", at("area")) })), /needs creature there, not area/);
  assert.match(no(withCondition(b, { ...hurt, name: "Odd", inputs: [{ id: "isDown", name: "is down", type: "creature" }], test: check("isDown", at("isDown")) })), /Choose another name/);
});

test("an older diagram's inside/outside tests become the system's conditions once, and its uses point there", () => {
  const def = (id: string, name: string, negate: boolean) => ({ id, name, parameters: { creature: "Creature", area: "Area" }, test: { operation: "inArea", point: "creature.tokenCenter", area: "area", negate } });
  const rows = (id: string) => [["Inputs", "creature", "Creature"], ["Inputs", "area", "Area"], ["Outputs", "result", "Boolean"]].map(([group, name, type], i) => ({ id: `${id}${i}`, group, name, type }));
  const use = (id: string, conditionId: string) => ({ id, name: "x", kind: "step", operation: "Condition", conditionId, position: { x: 0, y: 0 }, rows: rows(id) });
  const old = { ...base(), diagram: { version: 1, wires: [], conditions: [def("d1", "Inside area", false), def("d2", "Outside area", true)], cards: [use("a", "d1"), use("b", "d2"), use("c", "d1")] } } as unknown as Bundle;
  const before = structuredClone(old), next = gatherConditions(old);
  assert.deepEqual(old, before);
  const drawn = (next as unknown as { diagram: { conditions?: unknown; cards: { condition: string; conditionId?: string; name: string; rows: { id: string }[] }[] } }).diagram;
  assert.equal(drawn.conditions, undefined);
  assert.deepEqual(drawn.cards.map((c) => [c.condition, c.name, c.conditionId]), [["insideArea", "Inside area", undefined], ["outsideArea", "Outside area", undefined], ["insideArea", "Inside area", undefined]]);
  assert.deepEqual(drawn.cards[0].rows.map((r) => r.id), ["a0", "a1", "a2"]);
  assert.deepEqual(gatherConditions(next), next, "a second time changes nothing");
  assert.deepEqual(useProblems(next), []);
  const lib = conditionsOf(next);
  assert.equal(runConditionExample(next, "outsideArea", { facts: { "inArea(area, creature)": true }, expect: false }).passes, true);
  assert.deepEqual(lib.find((c) => c.id === "insideArea")!.usedBy, ["the saved diagram"]);
  assert.match(no(withoutCondition(next, "insideArea")), /used by the saved diagram/);
});

test("the pieces a test is built from come from the system: its own values, facts and formulas", () => {
  const v = vocabularyOf(base()), creature = v.paths.creature.map((p) => p.path.join("."));
  assert.ok(["health.current", "attributes.might", "hiding", "allegiance"].every((p) => creature.includes(p)), creature.join());
  assert.ok(["sees", "adjacent", "distance", "inArea"].every((f) => v.facts.some((x) => x.fn === f)), v.facts.map((f) => f.fn).join());
  assert.ok(!v.formulas.some((f) => f.fn === "isHidden"), "conditions are listed as conditions");
});
