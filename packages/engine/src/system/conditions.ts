/**
 * Filters (filters.ts) are kept the same way, and share what's here: a formula with a name, typed inputs and examples.
 *
 * Conditions: a system's named yes/no tests (Loren, 2026-12-24). Each one is a formula of the system, so what the
 * designer edits is what the rules run; `condition` on the formula adds its name, its inputs' types and its examples.
 */
import { PLATFORM } from "./platform.ts";
import { turnOfTheCentury } from "./bundles.ts";
import { TooBig, contextOf, formulaOf, graphOf, graphProblems, layoutOf, picksOf, sameGraph, typeOf, withLayout, type Block, type Graph, type Layout, type Picks } from "./condition-graph.ts";
import { numbered, tidy } from "../numbers.ts";
import { asWords, domainOf, idFrom, listName, listValues, nice, rulesOf } from "./designer.ts";
import { enumsOf } from "./enums.ts";
import { parse, type Node } from "./expr.ts";
import { aThing } from "./phrases.ts";
import { exprText } from "./exprText.ts";
import { loadSystem, type Bundle } from "./interpreter.ts";
import { AREA_PARTS, SHAPES } from "./area.ts";
import { LINE_PARTS } from "./line.ts";
import { fieldsOf, lineage, onMap, POSITION } from "./kinds.ts";
import { eachOf, manyOf, mapOf, oneOf } from "./maps.ts";
import { INTERPRETER_NAMES, declaredPlatformFunctions, validateBundle } from "./validate.ts";

export type Value =
  | { is: "path"; root: string; path: string[] }
  | { is: "number"; value: number } | { is: "text"; value: string } | { is: "yes"; value: boolean } | { is: "nothing" }
  | { is: "call"; fn: string; args: Value[] }
  | { is: "count"; of: Value }
  | { is: "calc"; op: "+" | "-" | "*" | "/" | "??"; a: Value; b: Value };
export type CompareOp = "==" | "!=" | ">" | ">=" | "<" | "<=";
export type Test =
  | { is: "all" | "any"; of: Test[] }
  | { is: "not"; of: Test }
  | { is: "compare"; op: CompareOp; a: Value; b: Value }
  | { is: "check"; fn: string; args: Value[] }
  | { is: "set"; of: Value }
  | { is: "some"; list: Value; item: string; of: Test };
export type Input = { id: string; name: string; type: string };
export type Fact = number | string | boolean | null;
export type ConditionExample = { name: string; facts: Record<string, Fact>; expect: boolean };
/** Drawn as a graph; `test` is how the older diagrams' inside/outside tests come in. Neither: the formula stays as it is. */
export type ConditionDraft = { name: string; inputs: Input[]; graph?: Graph | null; test?: Test | null; examples: ConditionExample[] };
export type Need = { key: string; words: string; answer: "yesno" | "number" | "text" | "count" | "set"; choices?: string[] };
export type ConditionResult = { got: boolean | null; passes: boolean; need: Need | null; asked: Need[]; why?: string };
export type Meta = { name: string; inputs: { name: string; type: string }[]; from?: string; examples?: ConditionExample[]; layout?: Layout; /** The enum each word in the formula was selected from. */ enums?: Picks };
/** A named piece of the system: what its formula is marked as. */
export type Kind = "condition" | "filter" | "formula";
type Formula = { expr: string; read?: string; condition?: Meta; filter?: Meta; formula?: Meta };
export type Saved = { ok: true; bundle: Bundle; id: string } | { ok: false; problems: string[] };
type UseCard = { id: string; name: string; kind: string; list?: string; condition?: string; filter?: string; formula?: string; conditionId?: string; rows: { id: string; group: string; name: string; type: string; fieldType?: { kind: string; name?: string; id?: string } }[] };
type AreaTest = { id: string; name: string; test: { negate: boolean } };
type Drawing = { cards: UseCard[]; conditions?: AreaTest[] };

/** What the platform itself can tell about creatures and areas: its own words, whatever the system. */
const FACTS: Record<string, { label: string; inputs: string[]; gives: "yesno" | "number" | "list"; of?: string; say: string }> = {
  sees: { label: "has in sight", inputs: ["creature", "creature"], gives: "yesno", say: "{0} has {1} in sight" },
  adjacent: { label: "is next to", inputs: ["creature", "creature"], gives: "yesno", say: "{0} is next to {1}" },
  isMelee: { label: "is within reach of", inputs: ["creature", "creature"], gives: "yesno", say: "{1} is within {0}'s reach" },
  inArea: { label: "is inside an area", inputs: ["hazard", "creature"], gives: "yesno", say: "{1} is inside {0}" },
  overlaps: { label: "areas overlap", inputs: ["hazard", "hazard"], gives: "yesno", say: "{0} overlaps {1}" },
  inView: { label: "is in sight of any of", inputs: ["creature", "creatures"], gives: "yesno", say: "{0} is in sight of any of {1}" },
  unspent: { label: "still has unspent", inputs: ["creature", "text"], gives: "yesno", say: "{0} still has their {1}" },
  distance: { label: "distance between", inputs: ["creature", "creature"], gives: "number", say: "the distance from {0} to {1}" },
  creatures: { label: "everyone on the map", inputs: [], gives: "list", of: "creature", say: "everyone on the map" },
  modifiers: { label: "modifiers of a kind on", inputs: ["creature", "text"], gives: "list", of: "modifier", say: "{0}'s {1} modifiers" },
  effectsOn: { label: "effects on", inputs: ["creature"], gives: "list", of: "effectInstance", say: "the effects on {0}" },
  worn: { label: "items worn or held by", inputs: ["creature"], gives: "list", of: "item", say: "what {0} wears or holds" },
};
/** What each of a fact's inputs is, where its type alone doesn't say. */
const FACT_INPUTS: Record<string, string[]> = { sees: ["viewer", "target"], isMelee: ["attacker", "target"], adjacent: ["creature", "other"], distance: ["creature", "other"], inView: ["creature", "viewers"], unspent: ["creature", "what"], modifiers: ["creature", "kind"], overlaps: ["area", "other area"] };
const OP_WORDS: Record<string, string> = { "==": "is", "!=": "is not", ">": "is more than", ">=": "is at least", "<": "is less than", "<=": "is at most", "??": "or if not set", in: "is one of", "not in": "isn't one of", "+": "plus", "-": "minus", "*": "times", "/": "divided by" };
/** The platform calls these itself, so their inputs stay as it gives them. It does without "isDown" in a system that has none. */
const PLATFORM_CALLS = new Set(["isDown", "blocksWalking", "zoneStops", "zoneOnce"]), PLATFORM_NEEDS = new Set(["blocksWalking", "zoneStops", "zoneOnce"]);
/** An input's type, and how the canvas names it. */
const TYPES: [string, string, string][] = [["creature", "Creature", "Creature"], ["creatures", "List of creatures", "Creature[]"], ["hazard", "Area", "Area"], ["item", "Item", "Item"], ["int", "Number", "Number"], ["text", "Text", "Text"], ["bool", "Yes or no", "Boolean"], ["diceFormula", "Dice formula", "Dice formula"], ["position", "Position", "Position"], ["area", "Area", "Area"], ["line", "Line", "Line"]];
const SCALAR = new Set(["int", "text", "bool", "diceFormula", "position", "area", "line"]);
/** What anything can work out from where things are (position.ts), in any system. */
const PLACES: Record<string, { label: string; inputs: [string, string][]; gives: string; say: string }> = {
  positionOf: { label: "Position of", inputs: [["thing", "any"]], gives: "position", say: "where {0} is" },
  feetBetween: { label: "Feet between", inputs: [["from", "position"], ["to", "position"]], gives: "int", say: "the feet from {0} to {1}" },
  pointToward: { label: "Point toward", inputs: [["from", "position"], ["toward", "position"], ["feet", "int"]], gives: "position", say: "{2} feet from {0} toward {1}" },
  pointAway: { label: "Point away", inputs: [["from", "position"], ["away from", "position"], ["feet", "int"]], gives: "position", say: "{2} feet from {0} away from {1}" },
};

export const formulas = (b: Bundle) => ((b as unknown as { formulas?: Record<string, Formula> }).formulas ?? {});
export const parts = (sig: string) => { const m = /^(\w+)\(([^)]*)\)$/.exec(sig); return { id: m?.[1] ?? sig, params: (m?.[2] ?? "").split(",").map((p) => p.trim()).filter(Boolean) }; };
export const find = (b: Bundle, id: string) => Object.keys(formulas(b)).find((s) => parts(s).id === id);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
/** A copy made before Conditions had names reads them from the shipped formula with the same name and inputs. */
export const metaOf = (b: Bundle, sig: string, kind: Kind = "condition") => formulas(b)[sig]?.[kind] ?? (kind === "filter" && !(formulas(b)[sig] && pickOf(parse(formulas(b)[sig]!.expr))) ? undefined : formulas(turnOfTheCentury)[sig]?.[kind]);
export const sigsOf = (b: Bundle, kind: Kind) => Object.keys(formulas(b)).filter((s) => metaOf(b, s, kind));
const conditionSigs = (b: Bundle) => sigsOf(b, "condition");
const namesOf = (b: Bundle, kind: Kind) => new Map(sigsOf(b, kind).map((s) => [parts(s).id, metaOf(b, s, kind)!.name]));
export const names = (b: Bundle) => new Map([...namesOf(b, "condition"), ...namesOf(b, "filter"), ...namesOf(b, "formula")]);
/** Those, and what the system calls its entities, for putting a formula into words. */
export const calledIn = (b: Bundle) => new Map([...names(b), ...Object.entries((b as unknown as { kinds?: Record<string, { name?: string }> }).kinds ?? {}).map(([id, k]) => ["kind:" + id, k.name ?? asWords(id)] as const)]);
/** A Filter's formula: a list, and the test each thing in it is put to; every match, or the first. */
export function pickOf(n: Node): { list: Node; item: string; test: Node; first: boolean } | null {
  if (n.t !== "call" || n.f.t !== "get" || !["filter", "find"].includes(n.f.k) || n.args.length !== 1) return null;
  const each = n.args[0]!;
  return "spread" in each || each.t !== "arrow" || each.params.length !== 1 ? null : { list: n.f.o, item: each.params[0]!, test: each.body, first: n.f.k === "find" };
}

// ── Reading a test ──

const fill = (say: string, args: string[]) => say.replace(/\{(\d)\}/g, (_, i: string) => args[Number(i)] ?? "?");
const ORDINAL = ["first", "second", "third", "fourth", "fifth"];

export function words(n: Node, called: Map<string, string>, as: Record<string, string>): string {
  const w = (x: Node) => words(x, called, as);
  const args = (xs: (Node | { spread: Node })[]) => xs.map((x) => ("spread" in x ? `each of ${w(x.spread)}` : w(x)));
  switch (n.t) {
    case "lit": return n.v === null ? "nothing" : n.v === true ? "yes" : n.v === false ? "no" : String(n.v);
    case "name": return as[n.n] ?? asWords(n.n);
    case "get": return n.k === "length" ? `how many ${w(n.o)}` : `${w(n.o) === "it" ? "its" : w(n.o) + (n.o.t === "get" ? "" : "'s")} ${asWords(n.k)}`;
    case "index": return n.i.t === "lit" && typeof n.i.v === "number" ? `the ${ORDINAL[n.i.v] ?? n.i.v + 1} of ${w(n.o)}` : `${w(n.o)} for ${w(n.i)}`;
    case "call": {
      const each = n.f.t === "get" && (n.f.k === "map" || n.f.k === "flatMap") ? n.args[0] : undefined;
      if (n.f.t === "get" && each && !("spread" in each) && each.t === "arrow") return `${words(each.body, called, { ...as, [each.params[0]!]: "it" })} for each of ${w(n.f.o)}`;
      if (n.f.t === "get") return `${w(n.f.o)} ${asWords(n.f.k)}${n.args.length ? ` (${args(n.args).join(", ")})` : ""}`;
      const fn = n.f.t === "name" ? n.f.n : "";
      if (fn === "isA" || fn === "asA") { const [x, id] = args(n.args); return `${x} ${fn === "isA" ? "is" : "as"} ${aThing(called.get("kind:" + id) ?? id!)}`; }
      const two = fn === "addDice" && n.args[0] && !("spread" in n.args[0]) && n.args[0].t === "list" ? n.args[0].items : undefined;
      if (two) return args(two).join(" plus ");
      if (fn === "sum" || fn === "addDice") return `the total of ${args(n.args).join(", ")}`;
      if (fn === "takeDice") return args(n.args).join(" minus ");
      if (fn === "diceFrom") return args(n.args).join(" dice of ") + " sides";
      if (fn === "here" || fn === "filled" || fn === "given_" || fn === "constant_" || fn === "words_") return args(n.args)[0] ?? "here";
      if (fn === "not_") return `not ${args(n.args)[0]}`;
      if (fn === "compared_") { const [, a, b] = args(n.args), op = (n.args[0] as { v: string }).v; return `${a} ${OP_WORDS[op] ?? op} ${b}`; }
      if (fn === "operand_") return args(n.args)[(n.args[3] as { v: number }).v + 1]!;
      if (fn === "rounded_") { const [to, x] = args(n.args); return `${x} rounded ${to === "nearest" ? "to the nearest" : to}`; }
      if (PLACES[fn]) return fill(PLACES[fn].say, args(n.args));
      const cond = called.get(fn);
      return FACTS[fn] ? fill(FACTS[fn].say, args(n.args)) : `${cond ? `“${cond}”` : asWords(fn)}${n.args.length ? ` (${args(n.args).join(", ")})` : ""}`;
    }
    case "arrow": return w(n.body);
    case "unary": return n.op === "!" ? `not ${w(n.a)}` : `${n.op}${w(n.a)}`;
    case "bin": {
      if ((n.op === "!=" || n.op === "==") && n.b.t === "lit" && n.b.v === null) return `${w(n.a)} ${n.op === "!=" ? "is set" : "isn't set"}`;
      if (n.a.t === "call" && n.a.f.t === "name" && n.a.f.n === "caseOf_" && n.b.t === "lit") {
        const [value, cases] = n.a.args as Node[], all = cases?.t === "list" ? args(cases.items) : undefined;
        return n.b.v === null ? `${w(value!)} is none of ${all?.join(", ") ?? "its values"}` : `${w(value!)} is ${all ? all[Number(n.b.v)] : n.b.v}`;
      }
      if (n.op === "&&" || n.op === "||") return `${w(n.a)} ${n.op === "&&" ? "and" : "or"} ${w(n.b)}`;
      if (n.op === "??") return `${w(n.a)}, or if that isn't set, ${w(n.b)}`;
      return `${w(n.a)} ${OP_WORDS[n.op] ?? n.op} ${w(n.b)}`;
    }
    case "cond": return `${w(n.a)} if ${w(n.c)}, otherwise ${w(n.b)}`;
    case "list": return args(n.items).join(", ") || "none";
    case "obj": return "a value";
  }
}

export const flat = (n: Node, op: string): Node[] => (n.t === "bin" && n.op === op ? [...flat(n.a, op), ...flat(n.b, op)] : [n]);

export function rowsOf(n: Node, called: Map<string, string>, as: Record<string, string>, depth = 0): { depth: number; text: string }[] {
  const under = (text: string, xs: Node[]) => [{ depth, text }, ...xs.flatMap((x) => rowsOf(x, called, as, depth + 1))];
  if (n.t === "bin" && n.op === "&&") return under("All of these", flat(n, "&&"));
  if (n.t === "bin" && n.op === "||") return under("Any of these", flat(n, "||"));
  if (n.t === "unary" && n.op === "!") return under("Not", [n.a]);
  if (n.t === "call" && n.f.t === "name" && n.f.n === "not_") return under("Not", [n.args[0] as Node]);
  if (n.t === "cond") return [...under("If", [n.c]), { depth, text: "Then" }, ...rowsOf(n.a, called, as, depth + 1), { depth, text: "Otherwise" }, ...rowsOf(n.b, called, as, depth + 1)];
  if (n.t === "bin" && n.op === "??") return [{ depth, text: words(n.a, called, as) }, ...under("If that isn't set", [n.b])];
  if (n.t === "call" && n.f.t === "get" && n.f.k === "some" && n.args[0] && !("spread" in n.args[0]) && n.args[0].t === "arrow") {
    const each = n.args[0];
    const of = n.f.o.t === "bin" && n.f.o.op === "??" ? n.f.o.a : n.f.o;
    return [{ depth, text: `At least one of ${words(of, called, as)}, where` }, ...rowsOf(each.body, called, { ...as, [each.params[0]!]: "it" }, depth + 1)];
  }
  return [{ depth, text: words(n, called, as) }];
}

// ── A test as blocks, and back ──

const COMPARE = new Set(["==", "!=", ">", ">=", "<", "<="]);

export function valueOf(n: Node): Value | null {
  if (n.t === "lit") return n.v === null ? { is: "nothing" } : typeof n.v === "number" && Number.isFinite(n.v) ? { is: "number", value: n.v } : typeof n.v === "boolean" ? { is: "yes", value: n.v } : typeof n.v === "string" ? { is: "text", value: n.v } : null;
  if (n.t === "name") return { is: "path", root: n.n, path: [] };
  if (n.t === "get" && !n.opt) {
    const of = valueOf(n.o);
    if (!of) return null;
    if (n.k === "length") return { is: "count", of };
    return of.is === "path" ? { ...of, path: [...of.path, n.k] } : null;
  }
  if (n.t === "call" && n.f.t === "name" && !n.opt) {
    // The platform wants the square a creature stands on; to the designer that's just the creature.
    if (n.f.n === "here") return n.args.length === 1 && !("spread" in n.args[0]!) ? valueOf(n.args[0]) : null;
    const args = argsOf(n.args);
    return args && { is: "call", fn: n.f.n, args };
  }
  if (n.t === "bin" && ["+", "-", "*", "/", "??"].includes(n.op)) {
    const a = valueOf(n.a), b = valueOf(n.b);
    return a && b && { is: "calc", op: n.op as "+", a, b };
  }
  return null;
}
function argsOf(xs: (Node | { spread: Node })[]): Value[] | null {
  const out = xs.map((x) => ("spread" in x ? null : valueOf(x)));
  return out.every((x) => x !== null) ? out as Value[] : null;
}

export function testOf(n: Node, yes: (fn: string) => boolean): Test | null {
  const t = (x: Node) => testOf(x, yes);
  if (n.t === "bin" && (n.op === "&&" || n.op === "||")) {
    const of = flat(n, n.op).map(t);
    return of.every((x) => x) ? { is: n.op === "&&" ? "all" : "any", of: of as Test[] } : null;
  }
  if (n.t === "unary" && n.op === "!") { const of = t(n.a); return of && { is: "not", of }; }
  if (n.t === "bin" && COMPARE.has(n.op)) { const a = valueOf(n.a), b = valueOf(n.b); return a && b && { is: "compare", op: n.op as CompareOp, a, b }; }
  if (n.t === "call" && n.f.t === "get" && n.f.k === "some" && n.args.length === 1) {
    const each = n.args[0]!, of = valueOf(n.f.o);
    if ("spread" in each || each.t !== "arrow" || each.params.length !== 1 || !of) return null;
    const body = t(each.body);
    return body && { is: "some", list: of, item: each.params[0]!, of: body };
  }
  const v = valueOf(n);
  if (!v) return null;
  return v.is === "call" && yes(v.fn) ? { is: "check", fn: v.fn, args: v.args } : { is: "set", of: v };
}

const name = (n: string): Node => ({ t: "name", n });
const call = (fn: string, args: Value[]): Node => ({ t: "call", f: name(fn), opt: false,
  args: args.map((a, i) => (fn === "inArea" && i === 1 ? { t: "call", f: name("here"), args: [valueNode(a)], opt: false } : valueNode(a))) });
export function valueNode(v: Value): Node {
  switch (v.is) {
    case "path": return v.path.reduce<Node>((o, k) => ({ t: "get", o, k, opt: false }), name(v.root));
    case "number": case "text": case "yes": return { t: "lit", v: v.value };
    case "nothing": return { t: "lit", v: null };
    case "call": return call(v.fn, v.args);
    case "count": return { t: "get", o: valueNode(v.of), k: "length", opt: false };
    case "calc": return { t: "bin", op: v.op, a: valueNode(v.a), b: valueNode(v.b) };
  }
}
export function testNode(t: Test): Node {
  switch (t.is) {
    case "all": case "any": return t.of.map(testNode).reduce((a, b) => ({ t: "bin", op: t.is === "all" ? "&&" : "||", a, b }));
    case "not": return { t: "unary", op: "!", a: testNode(t.of) };
    case "compare": return { t: "bin", op: t.op, a: valueNode(t.a), b: valueNode(t.b) };
    case "check": return call(t.fn, t.args);
    case "set": return valueNode(t.of);
    case "some": return { t: "call", f: { t: "get", o: valueNode(t.list), k: "some", opt: false }, args: [{ t: "arrow", params: [t.item], body: testNode(t.of) }], opt: false };
  }
}

// ── What a test can use ──

type Path = { path: string[]; label: string; type: string; choices?: string[]; maybe?: boolean };

/** What a creature, an item, a modifier and so on hold, as a test can read them. */
export function pathsOf(b: Bundle): Record<string, Path[]> {
  const kinds = ((b as unknown as { kinds?: Record<string, { value?: boolean; drawn?: boolean; kindOf?: string; stands?: string; fields?: Record<string, { type?: string; name?: string; many?: boolean; values?: string[]; optional?: boolean }> }> }).kinds ?? {});
  const read = (kind: string, before: string[] = []): Path[] => Object.entries(fieldsOf(kinds, kind)).flatMap(([k, f]) => {
    const type = (f.type ?? "").replace(/\?$/, ""), path = [...before, k], label = f.name ? asWords(f.name) : path.map(asWords).join(" · ");
    if (kinds[type]?.value && !before.length) return read(type, path);
    if ((eachOf(type) ?? type) === "condition") return []; // a question to ask, not something to read
    if (kinds[type]?.drawn && f.many) return [{ path, label, type: type + "[]" }];
    if (kinds[kind]?.drawn && (mapOf(type) || oneOf(type) || eachOf(type))) return [{ path, label, type }];
    if (/^map<\s*attribute/.test(type)) return listValues(b, "attribute").map((a) => ({ path: [...path, a.replace(/ /g, "_")], label: a, type: "int" }));
    const maybe = f.optional || f.type?.endsWith("?") ? { maybe: true } : {};
    if (SCALAR.has(type)) return [{ path, label, type, ...maybe }];
    if (kinds[type]?.drawn && !f.many) return [{ path, label, type, ...maybe }];
    const choices = type === "enum" ? f.values : listValues(b, type);
    return [{ path, label, type: type !== "enum" && choices?.length ? type : choices?.length ? "text" : "other", ...maybe, ...(choices?.length ? { choices } : {}) }];
  });
  const out: Record<string, Path[]> = Object.fromEntries(Object.keys(kinds).map((k) => [k, [...read(k), ...(onMap(kinds, k) ? [{ path: [POSITION], label: POSITION, type: "position", maybe: true }] : [])]]));
  // An area's own and a line's, wherever there's one.
  out.area = AREA_PARTS.map(([k, type]) => ({ path: [k], label: k, type, ...(k === "shape" ? { choices: Object.keys(SHAPES) } : { maybe: true }) }));
  out.line = LINE_PARTS.map(([k, type]) => ({ path: [k], label: k, type }));
  // What the designer drew: an entity of their own, and the fields they gave the system's.
  const cards = drawnCards(b), scalar: Record<string, string> = { Number: "int", Text: "text", Boolean: "bool", "Dice formula": "diceFormula", Position: "position", Area: "area", Line: "line" };
  for (const c of cards.filter((x) => x.kind === "entity" && !kinds[x.id]?.drawn)) {
    const mine = out[c.id] ??= [], known = new Set(mine.flatMap((p) => [...p.path, p.label]));
    for (const r of c.rows.filter((x) => x.group === "Fields" || x.group === "Attributes")) {
      const key = /^[A-Za-z_]\w*$/.test(r.name) ? r.name : idFrom(r.name);
      if (r.fieldType?.kind === "condition" || !/^[A-Za-z_]\w*$/.test(key) || known.has(key) || known.has(r.name) || known.has(r.name.replace(/ /g, "_"))) continue;
      known.add(key);
      const list = r.fieldType?.kind === "enum" ? cards.find((x) => x.id === r.fieldType!.id)?.list : undefined;
      const type = list ?? (r.fieldType?.kind === "entity" ? r.fieldType.id : undefined) ?? scalar[r.fieldType?.name ?? r.type] ?? "other";
      mine.push({ path: [key], label: asWords(r.name), type, ...(list ? { choices: enumsOf(b).find((e) => e.id === list)?.values.map((v) => v.value) ?? [] } : {}) });
    }
  }
  // Rules read a character as a creature, so a creature offers what both hold.
  const seen = new Set<string>();
  out.creature = [...(out.creature ?? []), ...(out.character ?? [])].filter((p) => { const k = p.path.join("."); return seen.has(k) ? false : !!seen.add(k); });
  // A modifier's own values are the ones the system's formulas and rules already read.
  const held = new Set<string>();
  const lists = ["modifiers", ...Object.keys(formulas(b)).filter((s) => listOf(b, parse(formulas(b)[s]!.expr)) === "modifier").map((s) => parts(s).id)].join("|");
  for (const text of JSON.stringify([formulas(b), rulesOf(b)]).split('"')) for (const m of text.matchAll(new RegExp(`(?:${lists})\\([^()]*\\)\\.\\w+\\((\\w+) =>`, "g")))
    for (const r of text.matchAll(new RegExp(`\\b${m[1]}\\.(\\w+)`, "g"))) held.add(r[1]!);
  out.modifier = [...held].sort().map((k) => ({ path: [k], label: asWords(k), type: k === "reaction" ? "bool" : k === "source" ? "someone" : "text", maybe: true }));
  return out;
}

/** What a list holds: one of the platform's, an input that is one, or a filter of either. Not a list: undefined. */
export function listOf(b: Bundle, n: Node, inputs: Input[] = [], seen: string[] = []): string | undefined {
  if (n.t === "name") return eachOf(inputs.find((i) => i.id === n.n)?.type ?? "");
  if (n.t !== "call") return undefined;
  if (n.f.t === "get") return n.f.k === "filter" ? listOf(b, n.f.o, inputs, seen) : undefined;
  if (n.f.t !== "name") return undefined;
  if (FACTS[n.f.n]) return FACTS[n.f.n]!.of;
  const at = find(b, n.f.n);
  return at && !seen.includes(at) ? listOf(b, parse(formulas(b)[at]!.expr), inputsOf(b, at), [...seen, at]) : undefined;
}
const markOf = (b: Bundle, sig: string) => metaOf(b, sig) ?? metaOf(b, sig, "filter") ?? metaOf(b, sig, "formula");
/** A formula's inputs, with the names and types it's marked with. */
export function inputsOf(b: Bundle, sig: string): Input[] {
  const meta = markOf(b, sig);
  return parts(sig).params.map((p, i) => ({ id: p, name: meta?.inputs[i]?.name ?? asWords(p), type: meta?.inputs[i]?.type ?? "any" }));
}

const parentOf = (b: Bundle, id: string) => (b as unknown as { kinds?: Record<string, { kindOf?: string }> }).kinds?.[id]?.kindOf;
/** What's drawn that's the system's own: Platform is the app's. */
const drawnCards = (b: Bundle) => ((b as { diagram?: Drawing }).diagram?.cards ?? []).filter((c) => (c as { app?: string }).app !== PLATFORM);
export function vocabularyOf(b: Bundle) {
  const paths = pathsOf(b), enums = enumsOf(b).map((e) => ({ id: e.id, name: e.name, values: e.values.map((v) => v.value) }));
  const own = [...domainOf(b).kinds.map((k) => k.id), ...drawnCards(b).filter((c) => c.kind === "entity").map((c) => c.id), ...enums.map((e) => e.id)];
  // The platform's things are offered once the system has them: an empty system starts with plain values only.
  const has = (type: string) => { const t = type === "creatures" ? "creature" : type.replace(/\[\]$/, ""); return !["creature", "hazard", "item"].includes(t) || own.includes(t) || (t === "creature" && own.includes("character")); };
  return {
    types: [...TYPES.filter(([id]) => has(id)).map(([id, label, canvas]) => ({ id, label, canvas })),
      ...[...new Set(own)].filter((id) => !TYPES.some(([t]) => t === id)).map((id) => { const kindOf = parentOf(b, id); return { id, label: typeName(b, id), canvas: typeName(b, id), ...(kindOf ? { kindOf } : {}) }; }),
      ...[...SCALAR, ...enums.map((e) => e.id), ...domainOf(b).kinds.filter((k) => k.drawn && k.id !== "creature").map((k) => k.id)].map((id) => ({ id: manyOf(id), label: `List of ${canvasType(b, id)}`, canvas: canvasType(b, manyOf(id)) }))],
    paths, enums, blocks: blocksOf(b, paths).filter((x) => has(x.gives) && x.inputs.every((i) => has(i.type))),
  };
}
/** Everything a graph can use as one closed block: the platform's facts, the system's conditions, filters and formulas, and what each gives. */
export function blocksOf(b: Bundle, paths = pathsOf(b)): Block[] {
  const declared = new Set(declaredPlatformFunctions(b)), made = new Map<string, Block>();
  const norm = (t: string) => (t === "creatures" ? "creature[]" : t);
  for (const [fn, f] of Object.entries(FACTS)) if (declared.has(fn)) made.set(fn, { fn, label: nice(f.label), group: "platform", gives: f.gives === "yesno" ? "bool" : f.gives === "number" ? "int" : f.of + "[]",
    inputs: f.inputs.map((t, i) => ({ name: FACT_INPUTS[fn]?.[i] ?? (t === "hazard" ? "area" : t), type: norm(t) })) });
  made.set("diceFrom", { fn: "diceFrom", label: "Make dice", group: "math", inputs: [{ name: "count", type: "int" }, { name: "sides", type: "int" }], gives: "diceFormula" });
  for (const [fn, p] of Object.entries(PLACES)) made.set(fn, { fn, label: p.label, group: "platform", inputs: p.inputs.map(([name, type]) => ({ name, type })), gives: p.gives });
  const all = formulas(b), rolls = (fn: string, seen: string[] = []): boolean => { const s = find(b, fn); return fn === "roll" || (!!s && !seen.includes(fn) && callsIn(parse(all[s]!.expr)).some((c) => rolls(c.fn, [...seen, fn]))); };
  const block = (fn: string): Block | undefined => {
    if (made.has(fn)) return made.get(fn);
    const sig = find(b, fn);
    if (!sig) return undefined;
    const condition = metaOf(b, sig), filter = condition ? undefined : metaOf(b, sig, "filter"), formula = metaOf(b, sig, "formula"), n = parse(all[sig]!.expr), inputs = inputsOf(b, sig), first = !!filter && !!pickOf(n)?.first;
    const out: Block = { fn, label: condition?.name ?? filter?.name ?? formula?.name ?? nice(asWords(fn)), group: condition ? "condition" : filter ? "filter" : formula ? "formula" : "system", inputs: inputs.map((i) => ({ name: i.name, type: norm(i.type) })), gives: condition ? "bool" : "any", ...(rolls(fn) ? { rolls: true } : {}) };
    made.set(fn, out); // before it's worked out, so one that calls itself ends
    if (condition) return out;
    const of = listOf(b, first ? pickOf(n)!.list : n, inputs);
    if (of) Object.assign(out, first ? { gives: of, maybe: true } : { gives: of + "[]" });
    else {
      const g = graphOf(n, inputs.map((i) => i.id));
      if (g) { const t = typeOf(g, g.nodes.at(-1)!.in[0], { inputs, block, paths, enums: {}, names: {}, gives: "yesno" }); out.gives = t.type; if (t.maybe) out.maybe = true; }
    }
    return out;
  };
  for (const s of Object.keys(all)) block(parts(s).id);
  return [...made.values()];
}
const typeName = (b: Bundle, id: string) => (b.lists as Record<string, { name?: string }> | undefined)?.[id]?.name ?? (drawnCards(b).find((c) => c.kind === "entity" && c.id === id)?.name || domainOf(b).kinds.find((k) => k.id === id)?.name) ?? listName(id);
export const canvasType = (b: Bundle, type: string): string => TYPES.find(([id]) => id === type)?.[2] ?? (type === "any" ? "Any" : eachOf(type) ? canvasType(b, eachOf(type)!) + "[]" : mapOf(type) ? `Map of ${canvasType(b, mapOf(type)!.key)} to ${canvasType(b, mapOf(type)!.value)}` : oneOf(type) ? `One of ${oneOf(type)!.map((t) => canvasType(b, t)).join(", ")}` : typeName(b, type));

// ── The library ──

/** What uses a condition, a filter or a formula, in the designer's words. */
export function conditionUsers(b: Bundle, id: string): string[] {
  const uses = (x: unknown) => new RegExp(`\\b${id}\\(`).test(JSON.stringify({ ...(x as object), note: undefined, source: undefined, read: undefined, condition: undefined, filter: undefined, formula: undefined }));
  const out: string[] = [];
  const say = (one: string, xs: string[]) => { if (xs.length) out.push(`the ${one}${xs.length > 1 ? "s" : ""} ${list(xs)}`); };
  say("rule", rulesOf(b).filter(uses).map((r) => r.name ?? asWords(r.id.replace(/[._]/g, " "))));
  const others = Object.entries(formulas(b)).filter(([s, f]) => parts(s).id !== id && uses(f)).map(([s]) => s);
  say("condition", others.filter((s) => metaOf(b, s)).map((s) => metaOf(b, s)!.name));
  say("filter", others.filter((s) => metaOf(b, s, "filter")).map((s) => metaOf(b, s, "filter")!.name));
  say("formula", others.filter((s) => !metaOf(b, s) && !metaOf(b, s, "filter")).map((s) => metaOf(b, s, "formula")?.name ?? asWords(parts(s).id)));
  if (((b as { diagram?: Drawing }).diagram?.cards ?? []).some((c) => c.condition === id || c.filter === id || c.formula === id)) out.push("the saved diagram");
  return out;
}

/** Whether a name answers yes or no: a condition, or a fact that does. */
export const yesnoOf = (b: Bundle) => { const cs = namesOf(b, "condition"); return (fn: string) => cs.has(fn) || FACTS[fn]?.gives === "yesno"; };

export function conditionsOf(b: Bundle) {
  const called = calledIn(b);
  return conditionSigs(b).map((sig) => {
    const { id, params } = parts(sig), meta = metaOf(b, sig)!, n = parse(formulas(b)[sig]!.expr);
    const inputs = params.map((p, i) => ({ id: p, name: meta.inputs[i]?.name ?? asWords(p), type: meta.inputs[i]?.type ?? "any" }));
    const drawn = graphOf(n, params, meta.enums), examples = meta.examples ?? [];
    return {
      id, name: meta.name, inputs: inputs.map((i) => ({ ...i, canvas: canvasType(b, i.type) })), graph: drawn && withLayout(drawn, meta.layout), platform: PLATFORM_NEEDS.has(id),
      rows: rowsOf(n, called, Object.fromEntries(inputs.map((i) => [i.id, i.name]))),
      usedBy: conditionUsers(b, id), examples: examples.map((example) => ({ example, result: runConditionExample(b, id, example) })),
    };
  });
}

export function callsIn(n: unknown, out: { fn: string; args: Node[] }[] = []) {
  if (Array.isArray(n)) n.forEach((x) => callsIn(x, out));
  else if (n && typeof n === "object") {
    const x = n as Node;
    if (x.t === "call" && x.f.t === "name") out.push({ fn: x.f.n, args: x.args.filter((a): a is Node => !("spread" in a)) });
    Object.values(n).forEach((v) => callsIn(v, out));
  }
  return out;
}

const metaOfKind = metaOf;

/** The system with this condition added (no id), or changed. */
export function withCondition(b: Bundle, draft: ConditionDraft, id?: string): Saved {
  return draft.test ? withPiece(b, "condition", draft, blank(draft.test) ? "blank" : testNode(draft.test), id) : withGraph(b, "condition", draft, id);
}
/** A condition or filter as it's drawn. No graph: its formula stays as it is. */
export function withGraph(b: Bundle, kind: Kind, draft: { name: string; inputs: Input[]; graph?: Graph | null; examples: object[] }, id?: string): Saved {
  if (!draft.graph) return withPiece(b, kind, draft, null, id);
  const graph = draft.graph, ids = draft.inputs.map((i) => i.id), sig = id && find(b, id);
  if (sig && metaOf(b, sig, kind) && !graphOf(parse(formulas(b)[sig]!.expr), parts(sig).params)) return { ok: false, problems: [`${metaOf(b, sig, kind)!.name} has parts that can't be drawn yet, so it can't be changed here.`] };
  const cx = contextOf(vocabularyOf(b), draft.inputs, id, kind === "filter" ? "matches" : kind === "formula" ? "value" : "yesno"), problems = graphProblems(graph, cx);
  if (problems.length) return { ok: false, problems: problems.map((p) => p.text) };
  // One that's only renamed, moved or given examples keeps its formula word for word, however long ago it was written.
  const was = sig && metaOf(b, sig, kind) ? { node: parse(formulas(b)[sig]!.expr), picks: metaOf(b, sig, kind)!.enums } : undefined, drawn = was && graphOf(was.node, parts(sig as string).params, was.picks);
  const kept = drawn && sameGraph(drawn, graph) ? was : undefined;
  let node: Node;
  try { node = kept ? kept.node : formulaOf(graph, new Set([...globals(b), ...ids]), (x) => typeOf(graph, x, cx).type, cx.enums); } catch (e) { if (e instanceof TooBig) return { ok: false, problems: [`This is too much for one ${kind}. Move part of it into one of its own.`] }; throw e; }
  const next = withPiece(b, kind, draft, node, id);
  if (!next.ok) return next;
  // Where the nodes stand is kept beside the formula, in the order the formula reads back.
  const at = find(next.bundle, next.id)!, picks = kept ? kept.picks : picksOf(node), back = graphOf(parse(formulas(next.bundle)[at]!.expr), ids, picks), layout = back && layoutOf(graph, back);
  if (layout?.some(([x, y]) => x || y)) formulas(next.bundle)[at]![kind]!.layout = layout;
  if (picks) formulas(next.bundle)[at]![kind]!.enums = picks;
  return next;
}
const globals = (b: Bundle) => new Set([...Object.keys(formulas(b)).map((s) => parts(s).id), ...declaredPlatformFunctions(b), ...INTERPRETER_NAMES]);

/** A condition or filter kept as the system's own formula: checked whole, as every system is. No test: it stays as it is. */
export function withPiece(b: Bundle, kind: Kind, draft: { name: string; inputs: Input[]; examples: object[] }, test: Node | "blank" | null, id?: string): Saved {
  const problems: string[] = [], metaOf = (x: Bundle, sig: string) => metaOfKind(x, sig, kind);
  const label = draft.name.trim().replace(/\s+/g, " "), old = id ? find(b, id) : undefined;
  if (id && (!old || !metaOf(b, old))) return { ok: false, problems: [`There's no such ${kind} in this system.`] };
  if (!label) problems.push(`A ${kind} needs a name.`);
  if ([...namesOf(b, kind)].some(([k, v]) => k !== id && v.toLowerCase() === label.toLowerCase())) problems.push(`There's already a ${kind} called ${label}.`);
  const global = globals(b);
  const ids = draft.inputs.map((i) => i.id);
  for (const i of draft.inputs) {
    if (!i.name.trim()) problems.push("Each input needs a name.");
    if (!/^[a-z][a-zA-Z0-9]{0,29}$/.test(i.id) || global.has(i.id)) problems.push(`Choose another name for the input ${i.name}.`);
    if (i.type !== "any" && !vocabularyOf(b).types.some((t) => t.id === i.type)) problems.push(`${nice(i.name)}: there's no type ${i.type}.`);
  }
  if (new Set(ids).size !== ids.length || new Set(draft.inputs.map((i) => i.name.trim().toLowerCase())).size !== ids.length) problems.push("Two inputs have the same name.");

  const before = old ? metaOf(b, old)! : undefined;
  const was = old ? parts(old).params.map((p, i) => ({ id: p, type: before!.inputs[i]?.type })) : [];
  if (old && JSON.stringify(was) !== JSON.stringify(draft.inputs.map((i) => ({ id: i.id, type: i.type })))) {
    const users = conditionUsers(b, id!);
    if (PLATFORM_CALLS.has(id!)) problems.push(`The platform uses ${metaOf(b, old)!.name}, so its inputs can't change.`);
    else if (users.length) problems.push(`${metaOf(b, old)!.name} is used by ${list(users)}, so its inputs can't change.`);
  }
  if (!test && !old) problems.push(`A ${kind} needs a test.`);
  if (test === "blank") problems.push("Finish the test: part of it is still empty.");
  if (problems.length || test === "blank") return { ok: false, problems };

  let key = id;
  if (!key) {
    const first = idFrom(label), stem = /^[a-z]/.test(first) ? first : `is${nice(first)}`;
    key = stem;
    for (let n = 2; global.has(key) || ids.includes(key); n++) key = stem + n;
  }
  const expr = test ? exprText(test) : formulas(b)[old!]!.expr;
  const out = structuredClone(b), all = formulas(out), sig = `${key}(${ids.join(", ")})`;
  const from = before?.from;
  const marked: Meta = { name: label, inputs: draft.inputs.map(({ name: n, type }) => ({ name: n.trim(), type })), ...(from ? { from } : {}), ...(draft.examples.length ? { examples: draft.examples as never } : {}) };
  // Unchanged words stay as they were written; only a changed test is written again.
  const same = old && test && JSON.stringify(parse(expr)) === JSON.stringify(parse(all[old]!.expr));
  const next = { ...(old ? all[old] : {}), expr: same ? all[old]!.expr : expr, [kind]: marked } as Formula;
  (out as unknown as { formulas: Record<string, Formula> }).formulas = old
    ? Object.fromEntries(Object.entries(all).map(([s, f]) => (s === old ? [sig, next] : [s, f]))) : { ...all, [sig]: next };

  // Every condition, fact and formula it uses gets the inputs it takes, of the types it takes.
  const typed = new Map(draft.inputs.map((i) => [i.id, i.type]));
  for (const c of callsIn(parse(next.expr))) {
    const at = find(out, c.fn), meta = at ? markOf(out, at) : undefined;
    const takes = FACTS[c.fn]?.inputs ?? (at ? parts(at).params.map((_, i) => meta?.inputs[i]?.type ?? "any") : null);
    if (!takes) continue;
    const called = meta?.name ?? FACTS[c.fn]?.label ?? asWords(c.fn);
    if (takes.length !== c.args.length) problems.push(`“${nice(called)}” takes ${takes.length} input${takes.length === 1 ? "" : "s"}.`);
    c.args.forEach((a, i) => {
      const x = a.t === "call" && a.f.t === "name" && a.f.n === "here" ? a.args[0] as Node : a, got = x.t === "name" ? typed.get(x.n) : undefined, want = takes[i];
      if (got && want && got !== "any" && want !== "any" && !(!eachOf(got) === !eachOf(want) && lineage((t) => parentOf(out, t), eachOf(got) ?? got).includes(eachOf(want) ?? want)) && !(want === "text" && !eachOf(got) && !["creature", "hazard", "item"].includes(got))) problems.push(`“${nice(called)}” needs ${want === "creatures" ? "a list of creatures" : canvasType(out, want).toLowerCase()} there, not ${draft.inputs.find((n) => n.id === (x as { n: string }).n)?.name ?? "it"}.`);
    });
  }
  const reach = (fn: string, seen = new Set<string>()): boolean => {
    const at = find(out, fn);
    return !!at && callsIn(parse(formulas(out)[at]!.expr)).some((c) => c.fn === key || (!seen.has(c.fn) && !!seen.add(c.fn) && reach(c.fn, seen)));
  };
  if (reach(key)) problems.push(`${label} would ${kind === "filter" ? "pick from" : kind === "formula" ? "use" : "test"} itself.`);
  if (!problems.length) problems.push(...validateBundle(out as never));
  return problems.length ? { ok: false, problems: [...new Set(problems)] } : { ok: true, bundle: out, id: key };
}

/** A part not chosen yet. */
export const blankValue = (x: Value): boolean => (x.is === "path" ? !x.root : x.is === "call" ? !x.fn || x.args.some(blankValue) : x.is === "count" ? blankValue(x.of) : x.is === "calc" ? blankValue(x.a) || blankValue(x.b) : false);
export function blank(t: Test): boolean {
  const v = blankValue;
  switch (t.is) {
    case "all": case "any": return !t.of.length || t.of.some(blank);
    case "not": return blank(t.of);
    case "compare": return v(t.a) || v(t.b);
    case "check": return !t.fn || t.args.some(v);
    case "set": return v(t.of);
    case "some": return v(t.list) || blank(t.of);
  }
}

export const withoutCondition = (b: Bundle, id: string) => withoutPiece(b, "condition", id);
export function withoutPiece(b: Bundle, kind: Kind, id: string): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  const sig = find(b, id), meta = sig && metaOf(b, sig, kind);
  if (!sig || !meta) return { ok: false, problems: [`There's no such ${kind} in this system.`] };
  const users = [...(PLATFORM_NEEDS.has(id) ? ["the platform"] : []), ...conditionUsers(b, id)];
  if (users.length) return { ok: false, problems: [`${meta.name} is used by ${list(users)}, so it can't be removed.`] };
  const out = structuredClone(b);
  delete formulas(out)[sig];
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out };
}

// ── Examples ──

/** Stops an example that reads something nobody has said: it asks, and never assumes. */
class Unsaid { constructor(readonly key: string) {} }

export function runConditionExample(b: Bundle, id: string, ex: Pick<ConditionExample, "facts" | "expect">): ConditionResult {
  const { got: value, need, asked, why } = answerOf(b, id, ex.facts), got = need || why ? null : !!value;
  return { got, passes: got === ex.expect, need, asked, ...(why ? { why } : {}) };
}

/** A formula run on what an example says and nothing else, by the system's own interpreter. Things come back as stand-ins with a key. */
export function answerOf(b: Bundle, id: string, facts: Record<string, Fact>, of?: string): { got: unknown; need: Need | null; asked: Need[]; why?: string; items: { key: string; words: string }[]; keyOf: (v: unknown) => string } {
  const sig = find(b, id)!, inputs = inputsOf(b, sig), params = inputs.map((i) => i.id), paths = pathsOf(b), items = new Map<string, string>();
  const as = Object.fromEntries(inputs.map((i) => [i.id, i.name])), called = calledIn(b), asked = new Map<string, Need>();
  const said = (key: string, type: string, choices?: string[]) => {
    const answer = type === "int" || type === "number" ? "number" : type === "yesno" || type === "bool" ? "yesno" : type === "count" || type === "set" ? type : "text";
    asked.set(key, { key, words: words(parse(key), called, as), answer, ...(type === "someone" ? { choices: [...inputs.filter((i) => i.type === "creature").map((i) => i.id), "someone else"] } : choices?.length ? { choices } : {}) });
    if (!Object.hasOwn(facts, key)) throw new Unsaid(key);
    return facts[key];
  };
  const keys = new WeakMap<object, string>(), maps = new WeakMap<object, string>();
  const keyOf = (v: unknown): string => (v && typeof v === "object" ? keys.get(v) ?? (Array.isArray(v) ? `[${v.map(keyOf).join(", ")}]` : "it") : typeof v === "string" ? `'${v.replace(/'/g, "\\'")}'` : v == null ? "none" : String(v));
  // The same thing asked for twice is the same stand-in, so "is" can compare them; next to words it reads as its key.
  const made = new Map<string, object>();
  const thing = (key: string, type: string, at: string[] = []): object => {
    if (made.has(key)) return made.get(key)!;
    const answer = (k: string | symbol) => {
      if (typeof k !== "string") return undefined;
      if (k === "toString") return () => key;
      if (k === "valueOf") return () => t;
      const map = mapOf(type);
      if (map) { const at = `${key}['${k}']`; return paths[map.value] ? thing(at, map.value) : said(at, map.value, listValues(b, map.value)); }
      const path = [...at, k], known = (paths[type] ?? []).filter((p) => path.every((x, i) => p.path[i] === x)), leaf = known.find((p) => p.path.length === path.length);
      return known.length && !leaf ? thing(`${key}.${k}`, type, path) : leaf && eachOf(leaf.type) ? listed(`${key}.${k}`, eachOf(leaf.type)!) : leaf && (paths[leaf.type] || mapOf(leaf.type) || oneOf(leaf.type)) ? thing(`${key}.${k}`, leaf.type) : said(`${key}.${k}`, leaf ? (leaf.type === "other" ? "set" : leaf.type) : "text", leaf?.choices);
    };
    // The interpreter reads only what a thing owns: everything is its own here, and asked for when it's read.
    const t: object = new Proxy({}, { getOwnPropertyDescriptor: () => ({ configurable: true, enumerable: true, writable: true, value: undefined }), get: (_, k) => answer(k) });
    keys.set(t, key);
    const map = mapOf(type);
    if (map) maps.set(t, map.value);
    made.set(key, t);
    return t;
  };
  const listed = (key: string, type: string) => Array.from({ length: Math.min(5, Math.max(0, Number(said(key, "count")) || 0)) }, (_, i) => {
    const k = `${key}[${i}]`;
    if (type === of) items.set(k, words(parse(k), called, as));
    return (SCALAR.has(type) && !["position", "area", "line"].includes(type)) || (!paths[type] && listValues(b, type)?.length) ? said(k, type, listValues(b, type)) : thing(k, type);
  });
  const platform = Object.fromEntries(Object.entries(FACTS).map(([fn, f]) => [fn, (...args: unknown[]) => {
    const key = `${fn}(${args.map(keyOf).join(", ")})`;
    if (f.gives !== "list") return said(key, f.gives);
    return listed(key, f.of!);
  }]));
  const isA = (x: unknown, id: string) => x != null && !!said(`isA(${keyOf(x)}, '${id}')`, "yesno");
  Object.assign(platform, { filled: (x: object) => (maps.has(x) ? listed(`filled(${keyOf(x)})`, maps.get(x)!) : x), isA, asA: (x: unknown, id: string) => (isA(x, id) ? thing(`asA(${keyOf(x)}, '${id}')`, id) : null) });
  // A place is only told apart by what's said of it: how far, never where.
  for (const [fn, p] of Object.entries(PLACES)) platform[fn] = (...args: unknown[]) => { const key = `${fn}(${args.map(keyOf).join(", ")})`; return p.gives === "int" ? said(key, "number") as never : thing(key, "position") as never; };
  const back = () => ({ asked: [...asked.values()], items: [...items].map(([key, words]) => ({ key, words })), keyOf });
  try {
    const sys = loadSystem(b, { ...platform, here: (c: unknown) => c } as never);
    const args = inputs.map(({ id: p, type }) => { if (eachOf(type)) return listed(p, eachOf(type)!); return paths[type] || type === "any" || type === "position" ? thing(p, type) : said(p, type, listValues(b, type)); });
    const got: unknown = tidy(sys.formula(id)(...args));
    return { got, need: null, ...back() };
  } catch (e) {
    const open = e instanceof Unsaid ? asked.get(e.key)! : null;
    return { got: null, need: open, ...back(), ...(open ? {} : { why: (e as Error).message }) };
  }
}

/** A draft's example, tried without keeping anything. */
export function tryCondition(b: Bundle, draft: ConditionDraft, ex: Pick<ConditionExample, "facts" | "expect">, id?: string): { ok: true; result: ConditionResult } | { ok: false; problems: string[] } {
  const next = withCondition(b, draft, id);
  return next.ok ? { ok: true, result: runConditionExample(next.bundle, next.id, ex) } : next;
}

// ── On the canvas ──

/**
 * Two older ways to draw a field that holds a condition (both 2026-12-26): a line to a condition node, and a list of what
 * the condition is given. Either is now just a condition, and the nodes go; their conditions stay the system's.
 */
function plainConditions(b: Bundle): Bundle {
  const older = (r: UseCard["rows"][number]) => r.fieldType?.kind === "condition" && Object.keys(r.fieldType).length > 1;
  if (!drawnCards(b).some((c) => c.kind === "condition" || c.rows.some(older))) return b;
  const out = structuredClone(b) as Bundle & { diagram: Drawing; kinds?: Record<string, { fields?: Record<string, { type: string; given?: unknown }> }> };
  out.diagram.cards = out.diagram.cards.filter((c) => c.kind !== "condition").map((c) => ({ ...c, rows: c.rows.map((r) => (older(r) ? { ...r, type: "Condition", fieldType: { kind: "condition" } } : r)) }));
  for (const k of Object.values(out.kinds ?? {})) for (const f of Object.values(k.fields ?? {})) if (/^condition(<|$)/.test(f.type)) { f.type = "condition"; delete f.given; }
  for (const f of Object.values(formulas(out))) if (f.condition) delete (f.condition as { empty?: true }).empty;
  return out;
}

/**
 * The inside/outside tests a diagram used to keep for itself, moved into the system's conditions; its uses point there.
 * The first list Filter's tests stay with it until the designer upgrades that Filter.
 */
export function gatherConditions(b0: Bundle): Bundle {
  const read = plainConditions(b0), drawing = numbered((read as { diagram?: Drawing }).diagram);
  const b = drawing ? { ...read, diagram: drawing } as Bundle : read;
  if (!drawing) return b;
  let out = b;
  const moved = new Map<string, string>();
  for (const d of drawing.conditions ?? []) {
    const inside: Test = { is: "check", fn: "inArea", args: [{ is: "path", root: "area", path: [] }, { is: "path", root: "creature", path: [] }] };
    const test: Test = d.test.negate ? { is: "not", of: inside } : inside, expr = exprText(testNode(test));
    const have = conditionSigs(out).find((s) => { const m = metaOf(out, s)!; return m.from === d.id || (m.name.toLowerCase() === d.name.toLowerCase() && s.endsWith("(creature, area)") && formulas(out)[s]!.expr === expr); });
    if (have) { moved.set(d.id, parts(have).id); continue; }
    const taken = new Set([...names(out).values()].map((n) => n.toLowerCase()));
    let label = d.name;
    for (let i = 2; taken.has(label.toLowerCase()); i++) label = `${d.name} (${i})`;
    const next = withCondition(out, { name: label, test, examples: [], inputs: [{ id: "creature", name: "creature", type: "creature" }, { id: "area", name: "area", type: "hazard" }] });
    if (!next.ok) continue;
    out = next.bundle;
    formulas(out)[find(out, next.id)!]!.condition!.from = d.id;
    moved.set(d.id, next.id);
  }
  // An entity or enum renamed is renamed where a placed block takes it.
  const own = new Set(drawnCards(out).flatMap((c) => (c.kind === "entity" ? [c.id] : c.list ? [c.list] : [])).filter((id) => !TYPES.some(([t]) => t === id)));
  const nameOf = (type: string) => (own.has(type) ? typeName(out, type) : undefined);
  const called = calledIn(out), lib = new Map(conditionSigs(out).map((s) => [parts(s).id, metaOf(out, s)!]));
  const cards = drawing.cards.map((c) => {
    if (c.filter || c.formula) {
      const at = find(out, (c.filter ?? c.formula)!), meta = at && metaOf(out, at, c.filter ? "filter" : "formula"), gives = meta && outputOf(out, at);
      return meta ? { ...c, name: meta.name, rows: c.rows.map((r, i) => (gives && r.group === "Outputs" && r.name === gives.name ? { ...r, type: gives.type } : meta.inputs[i] && r.group === "Inputs" ? { ...r, name: meta.inputs[i]!.name, type: nameOf(meta.inputs[i]!.type) ?? r.type } : r)) } : c;
    }
    const id = c.condition ?? (c.rows.length === 3 ? moved.get(c.conditionId ?? "") : undefined);
    if (!id || !lib.has(id)) return c;
    const { conditionId: _old, ...rest } = c;
    const inputs = lib.get(id)!.inputs;
    return { ...rest, condition: id, name: called.get(id)!, rows: c.rows.map((r, i) => (inputs[i] && r.group === "Inputs" ? { ...r, name: inputs[i]!.name, type: nameOf(inputs[i]!.type) ?? r.type } : r)) };
  });
  const kept = (drawing.conditions ?? []).filter((d) => !moved.has(d.id) || cards.some((c) => c.conditionId === d.id));
  const { conditions: _was, ...rest } = drawing;
  return { ...out, diagram: { ...rest, ...(kept.length ? { conditions: kept } : {}), cards } } as unknown as Bundle;
}

/** Each use on the canvas is one of the system's conditions, filters or formulas, with the inputs it takes and what it gives. */
export function useProblems(b: Bundle): string[] {
  return ((b as { diagram?: Drawing }).diagram?.cards ?? []).filter((c) => c.condition || c.filter || c.formula).flatMap((c) => {
    const kind: Kind = c.filter ? "filter" : c.formula ? "formula" : "condition", sig = find(b, (c.filter ?? c.formula ?? c.condition)!), m = sig && metaOf(b, sig, kind);
    if (!m) return [`${c.name} is no longer one of the system's ${kind}s. Remove it from the diagram.`];
    const inputs = c.rows.filter((r) => r.group === "Inputs"), out = c.rows.find((r) => r.group === "Outputs");
    const given = c.filter || c.formula ? outputOf(b, sig) : { name: "result", type: "Boolean" };
    return inputs.length === m.inputs.length && inputs.every((r, i) => r.type === canvasType(b, m.inputs[i]!.type)) && out?.name === given.name && out.type === given.type
      ? [] : [`${m.name} has changed. Place it on the canvas again.`];
  });
}
/** What a filter gives: things of a type, every match or the first. */
export function givesOf(b: Bundle, sig: string): { of: string; first: boolean } {
  const pick = pickOf(parse(formulas(b)[sig]!.expr)), of = pick && listOf(b, pick.list, inputsOf(b, sig));
  if (pick && of) return { of, first: pick.first };
  const gives = blocksOf(b).find((x) => x.fn === parts(sig).id)?.gives ?? "any[]";
  return gives.endsWith("[]") ? { of: gives.slice(0, -2), first: false } : { of: gives, first: true };
}
/** That, as the canvas names it. A formula gives one result, of whatever type it comes to. */
export function outputOf(b: Bundle, sig: string) {
  if (metaOf(b, sig, "formula")) return { name: "result", type: canvasType(b, blocksOf(b).find((x) => x.fn === parts(sig).id)?.gives ?? "any") };
  const { of, first } = givesOf(b, sig), type = (b as unknown as { kinds?: Record<string, { drawn?: boolean }> }).kinds?.[of]?.drawn ? typeName(b, of) : nice(asWords(of)).replace(/ instance$/, "");
  return first ? { name: "match", type } : { name: "matches", type: type + "[]" };
}
