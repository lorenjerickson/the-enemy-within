import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { conditionsOf, conditionUsers, gatherConditions, useProblems, withCondition, withoutCondition, type Value } from "../src/system/conditions.ts";
import { formulaOf, graphOf, sameGraph } from "../src/system/condition-graph.ts";
import { parse } from "../src/system/expr.ts";
import { exprText } from "../src/system/exprText.ts";
import { copyBundle } from "../src/system/designer.ts";
import { filtersOf, runFilterExample, tryFilter, withFilter, withoutFilter, type FilterDraft } from "../src/system/filters.ts";
import { loadSystem, type Bundle } from "../src/system/interpreter.ts";

type Raw = { formulas: Record<string, { expr: string; filter?: unknown }>; rules: { id: string; let?: Record<string, string>; then: { forEach?: string }[] }[] };
const base = () => copyBundle(turnOfTheCentury, "mine", "Mine");
const raw = (b: Bundle) => b as unknown as Raw;
const ok = (r: { ok: true; bundle: Bundle } | { ok: false; problems: string[] }) => { assert.ok(r.ok, JSON.stringify(r)); return r.bundle; };
const no = (r: { ok: boolean; problems?: string[] }) => { assert.equal(r.ok, false); return r.problems!.join("\n"); };
const at = (root: string, ...path: string[]): Value => ({ is: "path", root, path });
const get = (b: Bundle, id: string) => filtersOf(b).find((f) => f.id === id)!;
const draftOf = (b: Bundle, id: string): FilterDraft => { const f = get(b, id); return { name: f.name, inputs: f.inputs.map(({ id, name, type }) => ({ id, name, type })), graph: f.graph, examples: f.examples.map((e) => e.example) }; };
const drawn = (expr: string, ...inputs: string[]) => graphOf(parse(expr), inputs.length ? inputs : ["creature"])!;
const enemiesDown: FilterDraft = { name: "Fallen enemies", inputs: [{ id: "creature", name: "creature", type: "creature" }], graph: drawn("enemies(creature).filter(it => isDown(it))"), examples: [] };
const firstDown = drawn("enemies(creature).find(it => isDown(it))");

/** The shipped system as it was written before it had filters. */
const TRIGGER = (on: string) => `modifiers(holder, 'trigger').filter(m => m.on == '${on}' and (m.reach == 'any' or isMelee(holder, other ?? holder)) and (m.from != 'source' or other == m.source) and (not m.reaction or unspent(holder, 'reaction')))`;
const WORDS = ["hit", "hitting", "damaged", "attacked", "would_hit"];
function before(): Bundle {
  const b = base(), rule = (id: string) => raw(b).rules.find((r) => r.id === id)!;
  for (const w of WORDS) rule(`effect.listen.${w}`).then[0]!.forEach = TRIGGER(w);
  for (const id of ["hide.attempt", "hide.revealOnMove"]) rule(id).let!.seer = "enemies(hider).find(x => not isDown(x) and sees(x, hider)) ?? none";
  rule("hide.revealAdjacent").let!.near = "enemies(hider).find(x => not isDown(x) and adjacent(x, hider)) ?? none";
  for (const [f, k, end] of [["boosts", "boost", ".map(m => roll(m.value))"], ["sets", "set", ""], ["caps", "cap", ".map(m => m.value)"], ["factors", "multiply", ".map(m => m.factor)"]]) raw(b).formulas[`${f}(c, target)`]!.expr = `modifiers(c, '${k}').filter(m => m.target == target)${end}`;
  return b;
}
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]!;
const outcome = (f: () => unknown) => { try { return f(); } catch (e) { return `error: ${(e as Error).message}`; } };

test("each trigger word sets off what it did before filters, in 4,000 random cases", () => {
  const now = base(), then = before(), hits: Record<string, number> = {};
  const only = (b: Bundle) => ({ ...b, rules: b.rules.filter((r) => r.id.startsWith("effect.listen.")) }) as Bundle;
  let mods: object[] = [], near = true, ready = true, all: object[] = [];
  const platform = { modifiers: (c: object, k: string) => (k === "trigger" ? mods.filter((m) => (m as { on_: object }).on_ === c) : []), isMelee: () => near, unspent: () => ready, creatures: () => all } as never;
  const a = loadSystem(only(then), platform), z = loadSystem(only(now), platform);
  for (let i = 0; i < 4000; i++) {
    const x = { name: "x" }, y = { name: "y" };
    all = [x, y]; near = rnd() < 0.5; ready = rnd() < 0.5;
    mods = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ on_: pick(all), on: pick([...WORDS, "moves", "start"]), reach: pick(["any", "melee", undefined]), from: pick(["source", undefined]), source: pick([x, y, undefined]), reaction: pick([true, false, undefined]), effect: "e" }));
    const other = pick([y, null]);
    const event = pick([{ type: "AttackHit", attacker: other ?? y, target: x }, { type: "DamageDealt", source: other, target: x, amount: 1 }, { type: "AttackDeclared", attacker: y, target: x }, { type: "AttackRolled", attacker: y, target: x, faces: [1, 2], mode: "normal", total: 3 }, { type: "TokenMoved", mover: x, other: y }, { type: "TimeReached", mark: "roundStart" }]);
    const was = outcome(() => a.handle(event as never).events), is = outcome(() => z.handle(event as never).events);
    assert.deepEqual(is, was);
    if (Array.isArray(is)) for (const e of is as { type: string; on?: string }[]) if (e.type === "EffectTriggered") hits[e.on!] = (hits[e.on!] ?? 0) + 1;
  }
  for (const w of [...WORDS, "moves", "start"]) assert.ok(hits[w]! > 20, `${w}: ${hits[w]}`);
});

test("a move with no other creature named still works: 'moves' keeps its own test", () => {
  const sys = loadSystem(turnOfTheCentury, { modifiers: () => [], effectsOn: () => [], creatures: () => [] } as never), me = { name: "me", allegiance: "party", hiding: null };
  assert.deepEqual(sys.handle({ type: "TokenMoved", mover: me } as never).events.map((e) => e.type), ["TokenMoved"]);
});

test("hiding finds the same first enemy as before, in 2,000 random groups", () => {
  let all: { health: { current: number }; sees: boolean; near: boolean; allegiance: string }[] = [];
  const platform = { creatures: () => all, sees: (c: { sees: boolean }) => c.sees, adjacent: (c: { near: boolean }) => c.near } as never;
  const now = loadSystem(base(), platform), was = loadSystem(before(), platform);
  let failed = 0;
  for (let i = 0; i < 2000; i++) {
    const hider = { name: "h", allegiance: "party", hiding: pick([null, { stealth: 10 }]), health: { current: 5 }, sees: false, near: false };
    all = [hider, ...Array.from({ length: Math.floor(rnd() * 5) }, (_, n) => ({ name: `e${n}`, allegiance: pick(["party", "hostile", "neutral"]), health: { current: rnd() < 0.7 ? 5 : 0 }, sees: rnd() < 0.5, near: rnd() < 0.5 }))];
    for (const e of [{ type: "HideAttempted", hider, hurried: false }, { type: "TokenMoved", mover: hider }]) {
      const run = (s: typeof now) => outcome(() => s.handle(e as never).events);
      const [a, b] = [run(was), run(now)];
      assert.deepEqual(b, a);
      if (Array.isArray(b) && b.some((x) => ["HideFailed", "Revealed"].includes((x as { type: string }).type))) failed++;
    }
    const foes = all.filter((c) => c.allegiance === "hostile" && c.health.current > 0);
    assert.equal(now.formula("enemyWatching")(hider), foes.find((c) => c.sees));
    assert.equal(now.formula("enemyBeside")(hider), foes.find((c) => c.near));
  }
  assert.ok(failed > 200, String(failed));
});

test("boosts, sets, caps and factors read the same modifiers as before", () => {
  const mods = ["boost", "set", "cap", "multiply"].flatMap((kind) => ["speed", "defense"].map((target, i) => ({ kind, target, value: i + 2, factor: i + 3 })));
  const platform = { modifiers: (_: unknown, k: string) => mods.filter((m) => m.kind === k) } as never, now = loadSystem(base(), platform), was = loadSystem(before(), platform);
  for (const f of ["boosts", "sets", "caps", "factors"]) for (const target of ["speed", "defense", "luck"]) assert.deepEqual(now.formula(f)({}, target), was.formula(f)({}, target), `${f} ${target}`);
  assert.deepEqual(now.formula("caps")({}, "speed"), [2]);
});

test("the library starts with five filters, all editable; saving one unchanged keeps the bundle's words", () => {
  const b = base(), all = filtersOf(b);
  assert.deepEqual(all.map((f) => f.id).sort(), ["enemies", "enemyBeside", "enemyWatching", "modifiersAffecting", "triggersThatApply"]);
  for (const f of all) { assert.ok(f.graph, f.id); assert.ok(sameGraph(graphOf(formulaOf(f.graph, new Set(f.inputs.map((i) => i.id))), f.inputs.map((i) => i.id))!, f.graph), f.id); assert.deepEqual(raw(ok(withFilter(b, draftOf(b, f.id), f.id))).formulas, raw(b).formulas, f.id); }
  assert.deepEqual(get(b, "enemies").output, { name: "matches", type: "Creature[]" });
  assert.deepEqual(get(b, "enemyWatching").output, { name: "match", type: "Creature" });
});

test("a filter picks from another filter, uses a condition, and gives every match or the first", () => {
  const b = ok(withFilter(base(), enemiesDown)), first = ok(withFilter(base(), { ...enemiesDown, graph: firstDown }));
  assert.equal(raw(b).formulas["fallenEnemies(creature)"]!.expr, "enemies(creature).filter(it => isDown(it))");
  const me = { allegiance: "party" }, rat = (current: number) => ({ allegiance: "hostile", health: { current } }), all = [rat(3), rat(0), rat(-1)];
  const run = (x: Bundle) => loadSystem(x, { creatures: () => all } as never).formula("fallenEnemies")(me);
  assert.deepEqual(run(b), [all[1], all[2]]);
  assert.equal(run(first), all[1]);
  assert.match(conditionUsers(b, "isDown").join("; "), /the filters .*Fallen enemies/);
  assert.match(no(withoutCondition(ok(withCondition(b, { name: "Any fallen", inputs: enemiesDown.inputs, examples: [], test: { is: "some", list: { is: "call", fn: "fallenEnemies", args: [at("creature")] }, item: "it", of: { is: "check", fn: "isDown", args: [at("it")] } } })), "isDown")), /is used by/);
});

test("an example says who's in the list and who's kept, and asks for the rest", () => {
  const b = base(), asks = runFilterExample(b, "enemies", { facts: {}, keep: [] });
  assert.deepEqual([asks.got, asks.need?.key, asks.need?.answer], [null, "creatures()", "count"]);
  const facts = { "creatures()": 3, "c.allegiance": "party", "creatures()[0].allegiance": "hostile", "creatures()[1].allegiance": "party", "creatures()[2].allegiance": "hostile" };
  const r = runFilterExample(b, "enemies", { facts, keep: ["creatures()[0]", "creatures()[2]"] });
  assert.ok(r.passes, JSON.stringify(r));
  assert.equal(r.items.length, 3);
  assert.equal(runFilterExample(b, "enemies", { facts, keep: ["creatures()[0]"] }).passes, false);
  const seen = { "creatures()": 2, "hider.allegiance": "party", "creatures()[0].allegiance": "hostile", "creatures()[1].allegiance": "hostile", "creatures()[0].health.current": 0, "creatures()[1].health.current": 5, "sees(creatures()[1], hider)": true };
  assert.ok(runFilterExample(b, "enemyWatching", { facts: seen, keep: ["creatures()[1]"] }).passes);
  const m = "modifiers(holder, 'trigger')", trigger = { on: "hit", [m]: 1, [`${m}[0].on`]: "hit", [`${m}[0].reach`]: "any", [`${m}[0].from`]: "source", [`${m}[0].source`]: "other", [`${m}[0].reaction`]: false };
  assert.ok(runFilterExample(b, "triggersThatApply", { facts: trigger, keep: [`${m}[0]`] }).passes);
  assert.ok(runFilterExample(b, "triggersThatApply", { facts: { ...trigger, [`${m}[0].source`]: "someone else" }, keep: [] }).passes);
});

test("changing a filter changes its examples; trying one keeps nothing", () => {
  const facts = { "creatures()": 1, "c.allegiance": "party", "creatures()[0].allegiance": "neutral" };
  const b = ok(withFilter(base(), { ...draftOf(base(), "enemies"), examples: [{ name: "A bystander", facts, keep: [] }] }, "enemies"));
  assert.ok(get(b, "enemies").examples[0]!.result.passes);
  const d = draftOf(b, "enemies"), wider: FilterDraft = { ...d, graph: drawn("creatures().filter(x => c.allegiance != x.allegiance)", "c") };
  const tried = tryFilter(b, wider, { facts, keep: [] }, "enemies");
  assert.ok(tried.ok && !tried.result.passes);
  assert.ok(get(b, "enemies").examples[0]!.result.passes);
  assert.equal(get(ok(withFilter(b, wider, "enemies")), "enemies").examples[0]!.result.passes, false);
});

test("what can't work is refused in plain words; one in use stays as its users need it", () => {
  const b = ok(withFilter(base(), enemiesDown));
  assert.match(no(withoutFilter(b, "enemies")), /^Enemies is used by .*the filters? .*so it can't be removed\.$/);
  assert.match(no(withFilter(b, { ...draftOf(b, "enemies"), graph: drawn("creatures().find(x => isDown(x))", "c") }, "enemies")), /so what it gives can't change/);
  assert.match(no(withFilter(b, { ...draftOf(b, "enemies"), inputs: [...draftOf(b, "enemies").inputs, { id: "far", name: "far", type: "int" }] }, "enemies")), /inputs can't change/);
  assert.match(no(withFilter(b, enemiesDown)), /already a filter called/);
  const odd = (expr: string, about: RegExp) => assert.match(no(withFilter(b, { ...enemiesDown, name: "Odd", graph: drawn(expr) })), about, expr);
  odd("creature.health.current", /Every path must end in matches.*a number/);
  odd("isDown(creature)", /Every path must end in matches.*a yes or no/);
  odd("isDown(creature) ? enemies(creature) : enemyBeside(creature)", /Every path must give the same/);
  odd("isDown(creature) ? enemies(creature) : none", /Every path must give the same.*nothing/);
  odd("isDown(creature) ? enemies(creature) : creature.health.max", /“Pick by value”\.otherwise gets a number/);
  odd("isDown(creature) ? none : none", /only gets nothing/);
  odd("[]", /Nothing reaches Result/);
  odd("enemyBeside(creature).filter(it => isDown(it))", /takes a list/);
  assert.match(no(withFilter(b, { ...enemiesDown, graph: drawn("fallenEnemies(creature).filter(it => isDown(it))") }, "fallenEnemies")), /would pick from itself/);
  // Around through a condition and back.
  const mixed = ok(withCondition(b, { name: "Any fallen", inputs: enemiesDown.inputs, examples: [], graph: drawn("fallenEnemies(creature).length > 0") }));
  assert.match(no(withFilter(mixed, { ...enemiesDown, graph: drawn("enemies(creature).filter(it => anyFallen(it))") }, "fallenEnemies")), /would pick from itself/);
  assert.match(no(withCondition(mixed, { name: "Is down", inputs: [{ id: "c", name: "creature", type: "creature" }], examples: [], graph: drawn("anyFallen(c)", "c") }, "isDown")), /would test itself/);
  const renamed = ok(withFilter(b, { ...draftOf(b, "enemies"), name: "Foes" }, "enemies"));
  assert.equal(get(renamed, "enemies").name, "Foes");
  assert.deepEqual(renamed.rules, b.rules);
  assert.deepEqual(raw(ok(withoutFilter(b, "fallenEnemies"))).formulas, raw(base()).formulas);
});

test("a system saved before filters shows Enemies, and nothing it doesn't have", () => {
  const old = before();
  for (const id of ["enemyWatching(hider)", "enemyBeside(hider)", "triggersThatApply(holder, other, on)", "modifiersAffecting(c, kind, target)"]) delete raw(old).formulas[id];
  delete raw(old).formulas["enemies(c)"]!.filter;
  assert.deepEqual(filtersOf(old).map((f) => f.name), ["Enemies"]);
});

test("a use on the canvas follows a rename, and one that no longer fits is named", () => {
  const card = (type: string, out = "matches") => ({ id: "u", name: "Old", kind: "step", operation: "Filter list", filter: "enemies", position: { x: 0, y: 0 }, rows: [{ id: "a", group: "Inputs", name: "x", type }, { id: "b", group: "Outputs", name: out, type: "Creature[]" }] });
  const withCard = (c: object) => ({ ...base(), diagram: { version: 1, cards: [c], wires: [] } }) as unknown as Bundle;
  const drawn = gatherConditions(withCard(card("Creature")));
  assert.equal((drawn as unknown as { diagram: { cards: { name: string }[] } }).diagram.cards[0]!.name, "Enemies");
  assert.deepEqual(useProblems(drawn), []);
  assert.match(useProblems(withCard(card("Area"))).join(), /has changed/);
  assert.match(no(withoutFilter(drawn, "enemies")), /the saved diagram/);
});

test("a filter composed any other way gives its list or its one thing, with examples and its places kept", () => {
  const make = (expr: string) => ok(withFilter(base(), { ...enemiesDown, graph: { nodes: drawn(expr).nodes.map((n, i) => ({ ...n, x: i * 10, y: i })) } }));
  for (const [expr, output] of [
    ["isDown(creature) ? enemies(creature) : []", { name: "matches", type: "Creature[]" }], ["[...enemies(creature), creature]", { name: "matches", type: "Creature[]" }],
    ["enemyBeside(creature) ?? enemyWatching(creature)", { name: "match", type: "Creature" }], ["isDown(creature) ? none : enemyBeside(creature)", { name: "match", type: "Creature" }]] as const) {
    const b = make(expr), f = get(b, "fallenEnemies");
    assert.deepEqual(f.output, output, expr);
    assert.deepEqual(f.graph!.nodes.map((n) => [n.x, n.y]), f.graph!.nodes.map((_, i) => [i * 10, i]), expr);
    assert.deepEqual(ok(withFilter(b, draftOf(b, "fallenEnemies"), "fallenEnemies")), b);
  }
  const facts = { "creatures()": 1, "creature.allegiance": "party", "creatures()[0].allegiance": "hostile", "creature.health.current": 0 };
  const r = runFilterExample(make("isDown(creature) ? enemies(creature) : []"), "fallenEnemies", { facts, keep: ["creatures()[0]"] });
  assert.ok(r.passes && r.items.length === 1, JSON.stringify(r));
});

test("each shipped filter keeps the same ones once it's drawn with the new comparisons, in 3,000 random cases", () => {
  const b = base(), redrawn = structuredClone(b), one = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  let seed = 7, kept = 0;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const p of [...filtersOf(b), ...conditionsOf(b)]) { const [sig] = Object.entries(raw(b).formulas).find(([s]) => s.startsWith(p.id + "("))!; raw(redrawn).formulas[sig]!.expr = exprText(formulaOf(p.graph!, new Set(p.inputs.map((i) => i.id)))); }
  assert.notDeepEqual(raw(redrawn).formulas, raw(b).formulas);
  let people: object[] = [], mods: object[] = [], near = false;
  const platform = { creatures: () => people, modifiers: () => mods, sees: () => near, adjacent: () => near, isMelee: () => near, unspent: () => near } as never, was = loadSystem(b, platform), now = loadSystem(redrawn, platform);
  for (let i = 0; i < 3000; i++) {
    near = rnd() < 0.5;
    people = Array.from({ length: 4 }, () => ({ allegiance: one(["party", "hostile", "neutral"]), health: { current: one([-1, 0, 3]) }, hiding: one([null, {}]) }));
    mods = Array.from({ length: 4 }, () => ({ on: one(["hit", "start"]), reach: one(["any", "melee", undefined]), from: one(["source", "any", undefined]), source: one([...people, undefined]), reaction: near, target: one(["speed", "luck", undefined]) }));
    for (const [id, args] of Object.entries({ enemies: [people[0]], enemyBeside: [people[1]], enemyWatching: [people[0]], modifiersAffecting: [people[0], "add", one(["speed", "luck"])], triggersThatApply: [people[0], one([...people, undefined]), "hit"] })) {
      const is = now.formula(id)(...args);
      assert.deepEqual(is, was.formula(id)(...args), id);
      if (Array.isArray(is) ? is.length : is) kept++;
    }
  }
  assert.ok(kept > 3000, String(kept));
});
