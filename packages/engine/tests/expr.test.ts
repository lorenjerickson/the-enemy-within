// SYS1: the bundle's expression language runs without `new Function`, and a bundle is checked whole before it loads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compile, ExprError, freeNames, parse } from "../src/system/expr.ts";
import { validateBundle } from "../src/system/validate.ts";
import { BundleError, loadSystem, type Bundle } from "../src/system/interpreter.ts";
import { enginePlatform } from "../src/system/engineAdapter.ts";

const bundle = JSON.parse(readFileSync(new URL("../src/system/turn-of-the-century-v1.json", import.meta.url), "utf8")) as Bundle;
const run = (src: string, scope: Record<string, unknown> = {}) =>
  compile(src)((k) => { if (Object.prototype.hasOwnProperty.call(scope, k)) return scope[k]; throw new ExprError(`unknown name "${k}"`); });

test("the language: words, operators, lists, objects, arrows", () => {
  assert.equal(run("1 + 2 * 3 - 4 / 2 % 3"), 1 + 2 * 3 - (4 / 2) % 3);
  assert.equal(run("not true or false and true"), false);
  assert.equal(run("none ?? 5"), 5);
  assert.equal(run("0 ?? 5"), 0);
  assert.equal(run("a > 1 ? 'big' : a == 1 ? 'one' : 'small'", { a: 1 }), "one");
  assert.deepEqual(run("[1, ...xs, 4]", { xs: [2, 3] }), [1, 2, 3, 4]);
  assert.deepEqual(run("xs.map(x => x * 2).filter(x => x > 2)", { xs: [1, 2, 3] }), [4, 6]);
  assert.equal(run("fold(0, xs, (a, x) => a + x)", { xs: [1, 2, 3], fold: (i: number, xs: number[], f: (a: number, x: number) => number) => xs.reduce(f, i) }), 6);
  assert.deepEqual(run("{name: 'Dodging', n: 2, ...o}", { o: { extra: true } }), { name: "Dodging", n: 2, extra: true });
  assert.equal(run("({8: 0, 9: 1})[k] ?? Infinity", { k: 9 }), 1);
  assert.equal(run("({8: 0, 9: 1})[k] ?? Infinity", { k: 20 }), Infinity);
  assert.equal(run("c?.health?.current", { c: null }), undefined);
  assert.equal(run("c.health.current", { c: { health: { current: 7 } } }), 7);
  assert.equal(run("purpose.startsWith('landing:')", { purpose: "landing:x" }), true);
  assert.equal(run("min(20, ...xs)", { min: Math.min, xs: [19, 18] }), 18);
  assert.equal(run("x == none", { x: undefined }), true);
});

test("`in` asks whether a list holds a value, or an object has a key", () => {
  assert.equal(run("'enter' in fires", { fires: ["enter", "leave"] }), true);
  assert.equal(run("'start' in fires", { fires: ["enter", "leave"] }), false);
  assert.equal(run("'a' in o", { o: { a: 1 } }), true);
  assert.equal(run("'toString' in o", { o: {} }), false);
});

test("hostile expressions: no globals, no prototypes, no statements", () => {
  for (const src of ["globalThis", "process.exit(1)", "Function('return 1')()", "eval('1')", "require('fs')"])
    assert.throws(() => run(src), /unknown name/, src);
  for (const src of ["x.constructor", "x['constructor']", "[].map.constructor('return process')()", "o.__proto__", "({}).prototype", "'a'.constructor"])
    assert.throws(() => run(src, { x: {}, o: {} }), /not allowed|unknown name/, src);
  for (const src of ["a = 1", "new Date()", "this", "`hi`", "a; b", "a++", "/x/.test(a)", "typeof a", "delete o.a", "function () {}"])
    assert.throws(() => parse(src), ExprError, src);
  // Properties are only an object's own, and a short list of list and string methods.
  assert.equal(run("o.toString", { o: {} }), undefined);
  assert.equal(run("o.hasOwnProperty", { o: {} }), undefined);
  assert.equal(run("xs.push", { xs: [] }), undefined);
  assert.throws(() => run("o.toString()", { o: {} }), /not a function/);
  // A key can't be smuggled in through an object literal or a spread.
  assert.equal(Object.getPrototypeOf(run("{__proto__x: 1}")), Object.prototype);
  assert.throws(() => parse("{constructor: 1}"), /not allowed/);
});

test("freeNames: what an expression looks up, not counting its own parameters", () => {
  assert.deepEqual([...freeNames(parse("xs.map(x => attrMod(c, x)).length + y"))].sort(), ["attrMod", "c", "xs", "y"]);
});

test("Turn of the Century passes every check", () => {
  assert.deepEqual(validateBundle(bundle as never), []);
});

test("a bundle that fails its checks isn't loaded, and the problems say where", () => {
  const bad = structuredClone(bundle) as Bundle;
  bad.formulas["sneak(c)"] = { expr: "globalThis.process" };
  bad.formulas["peek(c)"] = { expr: "c.constructor" };
  bad.formulas["broken(c)"] = { expr: "c +" };
  bad.rules.push({ id: "bad.rule", when: "NoSuchEvent", inputs: { x: { kind: "dragon" } }, then: [{ emit: "AlsoMissing" }] } as never);
  bad.rules.push({ id: "bad.emit", when: "AttackDeclared", inputs: {}, then: [{ emit: "AttackRolled", with: {} }] } as never);
  const problems = validateBundle(bad as never);
  for (const want of [/formula sneak: unknown name "globalThis"/, /formula peek: doesn't parse \(property "constructor" is not allowed\)/, /formula broken: doesn't parse/,
    /bad.rule: listens for undeclared NoSuchEvent/, /bad.rule: input x kind dragon unknown/, /bad.rule: emits undeclared AlsoMissing/, /bad.emit: AttackRolled role attacker unfilled/])
    assert.ok(problems.some((p) => want.test(p)), `${want} in\n${problems.join("\n")}`);
  assert.throws(() => loadSystem(bad, enginePlatform), (e: unknown) => e instanceof BundleError && e.problems.length === problems.length);
});

test("a name a rule doesn't have is caught: its inputs, lets and steps are counted in order", () => {
  const bad = structuredClone(bundle) as Bundle;
  bad.rules.push({ id: "bad.order", when: "AttackDeclared", inputs: { attacker: { kind: "creature" } }, let: { a: "b + 1", b: "2" }, then: [{ emit: "AttackStands", with: { attacker: "attacker", target: "target", faces: "thrown.faces", mode: "mode" } }] } as never);
  const problems = validateBundle(bad as never);
  assert.ok(problems.some((p) => /bad.order.let.a: unknown name "b"/.test(p)), problems.join("\n"));
  assert.ok(problems.some((p) => /bad.order.then\[0\].with.faces: unknown name "thrown"/.test(p)), problems.join("\n"));
});
