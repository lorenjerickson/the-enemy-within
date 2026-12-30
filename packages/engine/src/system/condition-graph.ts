/**
 * A condition, a filter or a formula drawn as a graph (Loren, 2026-12-25): its inputs come out of the first node, nodes compare,
 * combine, branch and go through lists, and one yes or no (a filter: its matches, or the first; a formula: any one value) reaches Result. The graph is a drawing of the condition's formula:
 * `graphOf` reads it from the formula and `formulaOf` writes it back, so there is one definition. Pure: the canvas uses
 * the same types and checks as the save.
 */
import { hasDice } from "../dice.ts";
import type { Node } from "./expr.ts";
import { lineage } from "./kinds.ts";
import { mapOf, oneOf } from "./maps.ts";
import { comparisonOf, isIn, type CompareOp } from "./comparisons.ts";
import { NO } from "./value-steps.ts";

export type Lit = number | string | boolean | null | never[];
/** What feeds an input: another node (and, from the first node, which input), a value written there, or nothing yet. */
export type In = { from: string; port?: string; all?: boolean } | { value: Lit } | { open: true };
export const KINDS = ["inputs", "result", "all", "any", "none", "equals", "compare", "calc", "enum", "select", "branch", "else", "read", "lookup", "count", "each", "some", "every", "no", "filter", "first", "collect", "total", "list", "call", "isa", "cases", "isset", "constant", "round"] as const;
export type Op = CompareOp | "+" | "-" | "*" | "/";
export type GraphKind = (typeof KINDS)[number];
export type GraphNode = { id: string; kind: GraphKind; x: number; y: number; in: In[]; op?: Op; fn?: string; path?: string[]; cases?: Lit[]; /** What a Constant is; `words` when it's text, since dice are written as text too. */ value?: Lit; words?: boolean; /** An Equal to from before the comparisons were blocks of their own: also yes when neither side is set. */ neither?: boolean; item?: string; /** Which of the system's enums an Enum node is, or an If / else has an output for each value of. */ list?: string; /** Which entity an Is a asks about, or the value a Select gives. */ pick?: string };
export type Graph = { nodes: GraphNode[] };
export type Port = { name: string; type: string };
/** Something the platform or the system answers, used as one closed block. */
export type Block = { fn: string; label: string; group: "platform" | "math" | "condition" | "filter" | "formula" | "system"; inputs: Port[]; gives: string; maybe?: boolean; /** Rolls dice, which a condition doesn't. */ rolls?: boolean };
type Path = { path: string[]; label: string; type: string; choices?: string[]; maybe?: boolean };
export type Context = { inputs: { id: string; name: string; type: string }[]; block: (fn: string) => Block | undefined; paths: Record<string, Path[]>; enums: Record<string, string[]>; /** What each of the system's entities is a kind of. */ parents?: Record<string, string>; /** What the system calls its entities and enums. */ names: Record<string, string>; /** What has to reach Result. */ gives: "yesno" | "matches" | "value" };
/** `blank`: nothing, or an empty list, which goes with anything of its shape. */
export type Typed = { type: string; maybe?: boolean; choices?: string[]; blank?: boolean };
export type GraphProblem = { node: string; port?: number; text: string };

export const isWire = (x: In | undefined): x is { from: string; port?: string; all?: boolean } => !!x && "from" in x;
const isValue = (x: In | undefined): x is { value: Lit } => !!x && "value" in x;
const CLOSERS = new Set<GraphKind>(["some", "every", "no", "filter", "first", "collect"]);
const METHOD: Partial<Record<GraphKind, string>> = { some: "some", every: "every", no: "some", filter: "filter", first: "find" };
export const closes = (n: GraphNode) => CLOSERS.has(n.kind);
/** Takes as many inputs as are connected to it. */
export const isOpenEnded = (n: Pick<GraphNode, "kind">) => ["all", "any", "none", "list"].includes(n.kind);
const COMPARE = new Set(["==", "!=", ">", ">=", "<", "<="]), CALC = new Set(["+", "-", "*", "/"]);

const TITLES: Record<GraphKind, string> = { inputs: "Inputs", result: "Result", all: "All of", any: "At least one of", none: "None of", equals: "Equal to", compare: "Comparison", enum: "Enum", select: "Select", calc: "Calculate", branch: "Pick by value", cases: "If / else", else: "Use a default", isset: "Is set", constant: "Constant", round: "Round",
  read: "Read property", lookup: "Look up", count: "How many", each: "For each", some: "At least one item", every: "Every item", no: "No item", filter: "Filter", first: "First match", collect: "Collect", total: "Total", list: "Combine lists", call: "Block", isa: "Is a" };
const MATH: Record<string, string> = { "+": "Add", "-": "Subtract", "*": "Multiply", "/": "Divide" };
export const titleOf = (n: GraphNode, cx: Context) => (n.kind === "compare" ? comparisonOf(n.op)?.title ?? TITLES.compare : n.kind === "calc" ? MATH[n.op ?? ""] ?? TITLES.calc : n.kind === "call" ? cx.block(n.fn ?? "")?.label ?? n.fn ?? "Block" : n.kind === "enum" ? cx.names[n.list ?? ""] ?? TITLES.enum : TITLES[n.kind]);

// ── What the platform hands its own four conditions ──

const HANDED: Record<string, Record<string, string>> = { blocksWalking: { traits: "text[]", speeds: "speeds" }, zoneStops: { zone: "zone" }, zoneOnce: { zone: "zone" } };
const HANDED_PATHS: Record<string, Path[]> = {
  zone: [{ path: ["once"], label: "once", type: "bool", maybe: true }, { path: ["stops"], label: "stops", type: "bool", maybe: true }, { path: ["steps"], label: "steps", type: "step[]", maybe: true }],
  step: [{ path: ["do"], label: "do", type: "text" }],
};
const norm = (t: string) => (t === "creatures" ? "creature[]" : t);
export function contextOf(words: { blocks: Block[]; paths: Record<string, Path[]>; types: { id: string; canvas: string; kindOf?: string }[]; enums: { id: string; name: string; values: string[] }[] }, inputs: Context["inputs"], id?: string, gives: Context["gives"] = "yesno"): Context {
  const blocks = new Map(words.blocks.map((b) => [b.fn, b]));
  return { inputs: inputs.map((i) => ({ ...i, type: HANDED[id ?? ""]?.[i.id] ?? norm(i.type) })), block: (fn) => blocks.get(fn), paths: { ...words.paths, ...HANDED_PATHS }, enums: Object.fromEntries(words.enums.map((e) => [e.id, e.values])), parents: Object.fromEntries(words.types.flatMap((t) => (t.kindOf ? [[t.id, t.kindOf]] : []))), names: Object.fromEntries([...words.types.map((t) => [t.id, t.canvas]), ...words.enums.map((e) => [e.id, e.name])]), gives };
}

// ── Ports and types ──

/** The outputs a comparison passes its operands on by. */
export const PASSED = ["first", "second"];
/** Whether a node gives one yes or no, and so its opposite too, by an output of its own ("false"). An If / else has an else for that. */
export const hasNo = (n: GraphNode, cx: Context) => ["all", "any", "none", "equals", "compare", "some", "every", "no", "isset", "isa"].includes(n.kind) || (n.kind === "call" && cx.block(n.fn ?? "")?.gives === "bool");
const passedOn = (x: In | undefined) => { const i = isWire(x) ? PASSED.indexOf(x.port ?? "") : -1; return i < 0 ? undefined : i; };
const comparing = (n: Pick<GraphNode, "kind" | "op">) => (n.kind === "equals" ? "==" : n.op);
/** Why two things can't be compared as they're connected, or nothing. */
export function pairProblem(g: Graph, n: GraphNode, cx: Context): string | undefined {
  const c = n.kind === "equals" || n.kind === "compare" ? comparisonOf(comparing(n)) : undefined;
  if (!c || c.inclusive || !isWire(n.in[0]) || !isWire(n.in[1])) return undefined;
  const a = typeOf(g, n.in[0], cx).type, b = typeOf(g, n.in[1], cx).type, called = (t: string) => cx.names[t] ?? ({ int: "a number", bool: "a yes or no", diceFormula: "a Dice formula", text: "text" } as Record<string, string>)[t] ?? (t.endsWith("[]") ? "a list" : t);
  if ([a, b].some((t) => ["any", "any[]", "other"].includes(t) || t.startsWith("enum<"))) return undefined;
  if (isIn(c)) { const each = b.endsWith("[]") ? b.slice(0, -2) : undefined; return !each || fits(a, each, cx) || fits(each, a, cx) ? undefined : `${c.title} looks for one of what the collection holds: ${called(a)} can't be in a list of ${called(each).replace(/^an? /, "")}.`; }
  return fits(a, b, cx) || fits(b, a, cx) ? undefined : `${c.title} takes two of the same type: ${called(a)} and ${called(b)} differ.`;
}

export function portsOf(n: GraphNode, cx: Context): { inputs: Port[]; output?: string } {
  const p = (name: string, type: string): Port => ({ name, type });
  const many = (name: string, type: string) => n.in.map((_, i) => p(`${name} ${i + 1}`, type));
  switch (n.kind) {
    case "inputs": return { inputs: [] };
    case "result": return { inputs: [cx.gives === "matches" ? p("matches", "any") : p("result", cx.gives === "value" ? "any" : "bool")] };
    case "all": case "any": case "none": return { inputs: many("test", "bool"), output: "result" };
    case "enum": return { inputs: [], output: "values" };
    case "select": return { inputs: [p("enum", "enum")], output: n.pick ?? "value" };
    case "equals": case "compare": {
      const c = comparisonOf(comparing(n)), [a, b] = c?.inputs ?? ["first", "second"], type = c?.inclusive ? "int" : "any";
      return { inputs: [p(a, type), p(b, c && isIn(c) ? "any[]" : type)], output: "result" };
    }
    case "calc": return { inputs: [p("first", "amount"), p("second", "amount")], output: "value" };
    case "branch": return { inputs: [p("value", "any"), p("otherwise", "any"), ...(n.cases ?? []).map((c) => p(`when ${say(c)}`, "any"))], output: "value" };
    case "cases": return { inputs: [p("value", "any"), ...n.in.slice(1).map((_, i) => p("case " + (i + 1), "any"))] };
    case "constant": return { inputs: [], output: "value" };
    case "round": return { inputs: [p("value", "int")], output: "result" };
    case "isset": return { inputs: [p("value", "any")], output: "value" };
    case "else": return { inputs: [p("value", "any"), p("default", "any")], output: "value" };
    case "read": return { inputs: [p("from", "any")], output: n.path?.at(-1) ?? "value" };
    case "lookup": return { inputs: [p("in", "any"), p("for", "any")], output: "value" };
    case "isa": return { inputs: [p("thing", "any")], output: "as it" };
    case "count": return { inputs: [p("list", "any[]")], output: "count" };
    case "each": return { inputs: [p("collection", "any[]")], output: "current" };
    case "some": case "every": case "no": return { inputs: [p("item", "any"), p("condition", "bool")], output: "result" };
    case "filter": case "first": return { inputs: [p("item", "any"), p("condition", "bool")], output: n.kind === "first" ? "match" : "matches" };
    case "collect": return { inputs: [p("item", "any"), p("value", "any")], output: "all" };
    case "total": return { inputs: [p("list", "any[]")], output: "total" };
    case "list": return { inputs: many("from", "any"), output: "list" };
    case "call": return { inputs: cx.block(n.fn ?? "")?.inputs ?? n.in.map((_, i) => p(`input ${i + 1}`, "any")), output: "result" };
  }
}
export const say = (v: Lit) => (v === null ? "nothing" : v === true ? "yes" : v === false ? "no" : Array.isArray(v) ? "empty list" : v === "" ? "…" : String(v));

/** An If / else's outputs: one for each of its enum's values or of its cases, and one for none of them. */
export const answersOf = (n: GraphNode, cx: Context) => [...(n.list ? (cx.enums[n.list] ?? []).map((v) => ({ id: "=" + v, name: v })) : n.in.slice(1).map((_, i) => ({ id: "=" + i, name: "then " + (i + 1) }))), { id: "else", name: "else" }];

const DICE = "diceFormula";
/** What one of a list's or a map's things is. */
const eachIn = (t: string) => (t.endsWith("[]") ? t.slice(0, -2) : mapOf(t)?.value);
/** What a wire or a written value holds, as far as the system says; "any" when it doesn't. Kept per drawing: shared wires are asked about once. */
const kept = new WeakMap<Graph, WeakMap<Context, Map<string, Typed>>>();
export function typeOf(g: Graph, x: In | undefined, cx: Context, seen: string[] = []): Typed {
  if (!isWire(x)) return typed(g, x, cx, seen);
  if (!kept.has(g)) kept.set(g, new WeakMap());
  const by = kept.get(g)!, key = `${x.from}.${x.port ?? ""}`;
  if (!by.has(cx)) by.set(cx, new Map());
  const have = by.get(cx)!.get(key);
  if (have) return have;
  const t = typed(g, x, cx, seen);
  by.get(cx)!.set(key, t);
  return t;
}
function typed(g: Graph, x: In | undefined, cx: Context, seen: string[]): Typed {
  const any: Typed = { type: "any" }, t = (y: In | undefined) => typeOf(g, y, cx, [...seen, isWire(x) ? x.from : ""]);
  if (isValue(x)) return x.value === null ? { type: "any", maybe: true, blank: true } : Array.isArray(x.value) ? { type: "any[]", blank: true } : { type: typeof x.value === "number" ? "int" : typeof x.value === "boolean" ? "bool" : hasDice(x.value) ? DICE : "text" };
  if (!isWire(x) || seen.includes(x.from)) return any;
  const n = g.nodes.find((y) => y.id === x.from);
  if (!n) return any;
  if (x.port === NO && hasNo(n, cx)) return { type: "bool" };
  const same = (all: Typed[]): Typed => { const xs = all.filter((y) => !y.blank); const one = xs.length && xs.every((y) => y.type === xs[0]!.type) ? xs[0]!.type : xs.length && xs.every((y) => y.type !== "any" && isWord(y.type, cx)) ? "text" : ""; return one ? { type: one, ...(all.some((y) => y.maybe) ? { maybe: true } : {}) } : any; };
  const known = (type: string): Typed => ({ type, ...(cx.enums[type] ? { choices: cx.enums[type] } : {}) });
  switch (n.kind) {
    case "inputs": return known(cx.inputs.find((i) => i.id === x.port)?.type ?? "any");
    case "enum": return { type: `enum<${n.list}>` };
    case "select": { const e = /^enum<(.+)>$/.exec(t(n.in[0]).type); return e ? known(e[1]!) : any; }
    case "all": case "any": case "none": case "some": case "every": case "no": return { type: "bool" };
    case "equals": case "compare": { const i = passedOn(x); return i === undefined ? { type: "bool" } : t(n.in[i]); }
    case "cases": return { type: "bool" };
    case "constant": return n.words ? { type: "text" } : typed(g, { value: n.value ?? null }, cx, seen);
    case "isset": return x.port === "is" ? { type: "bool" } : { ...t(n.in[0]), maybe: false };
    case "count": case "round": return { type: "int" };
    case "calc": return { type: n.in.some((y) => t(y).type === DICE) ? DICE : "int" };
    case "collect": { const v = t(n.in[1]).type; return { type: v.endsWith("[]") ? v : v + "[]" }; }
    case "total": return { type: eachIn(t(n.in[0]).type) ?? "any" };
    case "branch": return same(n.in.slice(1).map(t));
    case "else": { const a = t(n.in[0]), b = t(n.in[1]); return b.type === "any[]" && a.type.endsWith("[]") ? { type: a.type } : { ...same([a, b]), maybe: b.maybe }; }
    case "read": { const p = pathAt(cx, t(n.in[0]).type, n.path); return p ? { type: p.type === "someone" ? "creature" : p.type, maybe: p.maybe, choices: p.choices } : any; }
    case "lookup": { const from = t(n.in[0]).type, map = mapOf(from); return { ...known(map ? map.value : from === "speeds" ? "int" : "any"), maybe: true }; }
    case "isa": return x.port === "is" ? { type: "bool" } : { type: n.pick ?? "any", maybe: true };
    case "each": { const l = t(n.in[0]).type; return known(eachIn(l) ?? "any"); }
    case "filter": return { type: t(n.in[0]).type + "[]" };
    case "first": return { type: t(n.in[0]).type, maybe: true };
    case "list": { const each = same(n.in.map((y) => { const l = t(y).type; return { type: isWire(y) && y.all && l.endsWith("[]") ? l.slice(0, -2) : l }; })); return { type: each.type + "[]" }; }
    case "call": { const b = cx.block(n.fn ?? ""); return { type: b?.gives ?? "any", ...(b?.maybe ? { maybe: true } : {}) }; }
    case "result": return any;
  }
}
/** A property by its path, going on through a property that holds another entity. */
export function pathAt(cx: Context, type: string, path: string[] = []): Path | undefined {
  for (const p of cx.paths[type] ?? []) {
    if (!p.path.length || !p.path.every((k, i) => k === path[i])) continue;
    if (p.path.length === path.length) return p;
    const on = pathAt(cx, p.type, path.slice(p.path.length));
    if (on) return { ...on, path, label: `${p.label} · ${on.label}`, ...(p.maybe ? { maybe: true } : {}) };
  }
  return undefined;
}
// A type that's one of the system's lists of words is text.
const isWord = (t: string, cx: Context) => !["int", "bool", DICE, "position", "area", "line", "other", "speeds", "hazard", "item", "creature", "effectInstance"].includes(t) && !t.endsWith("[]") && !mapOf(t) && !oneOf(t) && !cx.paths[t];
export function fits(out: string, port: string, cx: Context): boolean {
  // An enum is all of its values, so only a Select takes it.
  if (port === "enum" || out.startsWith("enum<")) return port === "enum" && out.startsWith("enum<");
  if (port === "amount") return ["int", DICE, "any"].includes(out);
  if (out === port || out === "any" || port === "any" || lineage((t) => cx.parents?.[t], out).includes(port)) return true;
  if (out.endsWith("[]") || port.endsWith("[]")) return out.endsWith("[]") && port.endsWith("[]") && fits(out.slice(0, -2), port.slice(0, -2), cx);
  return isWord(out, cx) && isWord(port, cx);
}
/** Whether a node takes it: a For each and a Total go through a map as well as a list. */
export const takes = (kind: GraphKind, out: string, port: string, cx: Context) => ((kind === "each" || kind === "total") && !!mapOf(out)) || (kind === "compare" && out === "other") || fits(out, port, cx);
/** What an Is a can ask of something: the entities it can be one of, and their kinds. */
export const canBe = (type: string, cx: Context): string[] => {
  const from = oneOf(type) ?? [type];
  return [...Object.keys(cx.paths), "position"].filter((id) => id !== type && lineage((t) => cx.parents?.[t], id).some((t) => from.includes(t)));
};
/** The nodes between a For each and what closes it. */
export function insideOf(g: Graph, each: string): Set<string> {
  const found = new Set<string>();
  const go = (id: string) => { for (const n of g.nodes) if (!found.has(n.id) && n.id !== each && n.kind !== "result" && n.in.some((x) => isWire(x) && x.from === id)) { found.add(n.id); if (!(closes(n) && isWire(n.in[0]) && n.in[0].from === each)) go(n.id); } };
  go(each);
  return found;
}
export function reaches(g: Graph, from: string, to: string, seen = new Set<string>()): boolean {
  if (from === to) return true;
  if (seen.has(to)) return false;
  seen.add(to);
  return (g.nodes.find((n) => n.id === to)?.in ?? []).some((x) => isWire(x) && reaches(g, from, x.from, seen));
}

// ── What stops a graph from being a condition ──

export function graphProblems(g: Graph, cx: Context): GraphProblem[] {
  const out: GraphProblem[] = [], byId = new Map(g.nodes.map((n) => [n.id, n]));
  const add = (node: string, text: string, port?: number) => { if (!out.some((p) => p.node === node && p.text === text)) out.push({ node, text, ...(port === undefined ? {} : { port }) }); };
  const result = g.nodes.filter((n) => n.kind === "result"), first = g.nodes.filter((n) => n.kind === "inputs");
  if (result.length !== 1 || first.length !== 1 || byId.size !== g.nodes.length) return [{ node: "", text: "It has one Inputs node and one Result." }];
  if (!isWire(result[0]!.in[0])) return [{ node: result[0]!.id, port: 0, text: `Nothing reaches Result yet. Connect ${cx.gives === "matches" ? "the matches to it" : cx.gives === "value" ? "what this formula comes to" : "a yes or no to it"}.` }];

  const used = new Set<string>(), name = (n: GraphNode) => `“${titleOf(n, cx)}”`;
  const been = new Set<string>();
  function visit(n: GraphNode, open: string[], path: string[]) {
    if (path.includes(n.id)) return add(n.id, `${name(n)} feeds itself.`);
    const here = [n.id, ...open].join(" ");
    if (been.has(here)) return;
    been.add(here);
    used.add(n.id);
    const ports = portsOf(n, cx).inputs, next = [...path, n.id];
    if (isOpenEnded(n) && !n.in.length) add(n.id, `${name(n)} has nothing connected.`);
    if (n.kind === "constant" && (n.value === undefined || n.value === null || n.value === "" || typeof n.value === "object")) add(n.id, `${name(n)} needs a value.`);
    if (n.kind === "read" && !n.path?.length) add(n.id, `${name(n)}: choose which property.`);
    if (n.kind === "enum" && !cx.enums[n.list ?? ""]) add(n.id, "This enum isn't one of the system's any more.");
    if (n.kind === "select" && isWire(n.in[0])) { const all = typeOf(g, { from: n.id }, cx).choices; if (!n.pick) add(n.id, `${name(n)}: choose which value.`); else if (all && !all.includes(n.pick)) add(n.id, `${name(n)}: ${n.pick} isn't one of ${titleOf(byId.get(n.in[0].from) ?? n, cx)}'s values.`); }
    if (n.kind === "call" && (!cx.block(n.fn ?? "") || cx.block(n.fn!)!.inputs.length !== n.in.length)) add(n.id, `${name(n)} isn't one of the system's blocks any more.`);
    if (n.kind === "branch" && n.in.length !== (n.cases?.length ?? 0) + 2) add(n.id, `${name(n)} needs a value for each case.`);
    if (n.kind === "branch" && (!n.cases?.length || new Set(n.cases.map((c) => JSON.stringify(c))).size !== n.cases.length)) add(n.id, `${name(n)} needs cases that differ.`);
    if (n.kind === "branch" && n.cases?.includes("")) add(n.id, `${name(n)} has a case with no value yet.`);
    if (n.kind === "isa" && isWire(n.in[0])) {
      const type = typeOf(g, n.in[0], cx).type, all = canBe(type, cx);
      if (!all.length) add(n.id, `${name(n)} takes a field that's one of several entities, or an entity that has kinds.`, 0);
      else if (!n.pick) add(n.id, `${name(n)}: choose which entity.`);
      else if (!all.includes(n.pick)) add(n.id, `${name(n)}: ${words(type)} is never ${words(n.pick)}.`);
    }
    if (n.kind === "calc" && (n.op === "*" || n.op === "/") && typeOf(g, { from: n.id }, cx).type === DICE) add(n.id, "Dice can be added or taken away, not multiplied or divided.");
    if (n.kind === "total" && isWire(n.in[0]) && !["int", DICE].includes(eachIn(typeOf(g, n.in[0], cx).type) ?? "")) add(n.id, `${name(n)} adds up a list of numbers or of Dice formulae.`, 0);
    if (cx.gives === "value" && n.kind === "call" && cx.block(n.fn ?? "")?.rolls) add(n.id, `${name(n)} rolls dice, so only a rule can use it.`);
    if (n.kind === "lookup") {
      const map = mapOf(typeOf(g, n.in[0], cx).type), by = typeOf(g, n.in[1], cx).type;
      if (map && ![map.key, "text", "any"].includes(by)) add(n.id, `${name(n)}.for takes ${words(map.key)}, not ${words(by)}.`, 1);
    }
    let loop: string | undefined;
    if (closes(n)) {
      const from = isWire(n.in[0]) ? byId.get(n.in[0].from) : undefined;
      if (from?.kind !== "each") add(n.id, `${name(n)}: connect a For each's current to item.`, 0);
      else loop = from.id;
    }
    const differ = pairProblem(g, n, cx);
    if (differ) add(n.id, differ);
    ports.forEach((p, i) => {
      const x = n.in[i], label = `${name(n)}.${p.name}`;
      if (isWire(x)) {
        const from = byId.get(x.from);
        if (!from || (from.kind === "inputs" && !cx.inputs.some((y) => y.id === x.port))) return add(n.id, `${label} isn't connected any more.`, i);
        if (from.kind === "cases" && !answersOf(from, cx).some((a) => a.id === x.port)) return add(n.id, `${label} isn't connected any more.`, i);
        const t = typeOf(g, x, cx).type;
        if (!takes(n.kind, t, p.type, cx)) add(n.id, `${label} takes ${words(p.type)}, not ${words(t)}.`, i);
        // What closes a loop reads its list outside it, and only its condition inside.
        if (loop && i === 0) { used.add(from.id); if (open.includes(from.id)) add(n.id, `${name(n)} is inside the same For each.`); return visit(from, open, next); }
        if (from.kind === "each") { used.add(from.id); if (!open.includes(from.id)) add(n.id, `${label} uses a For each's current outside its loop. End the loop with At least one item, Every item, No item, Filter, First match or Collect.`, i); return; }
        return visit(from, loop ? [...open, loop] : open, next);
      }
      if (isValue(x)) { const t = typeOf(g, x, cx).type; if (!fits(t, p.type, cx) || x.value === "" || (typeof x.value === "number" && !Number.isFinite(x.value))) add(n.id, `${label} needs ${x.value === "" ? "a value" : words(p.type)}.`, i); return; }
      add(n.id, `${label} isn't connected.`, i);
    });
  }
  visit(result[0]!, [], []);

  // Every way to a filter's Result ends in a list, or every way in one thing or nothing, and all of the same type.
  type End = { at: GraphNode; port: number; node?: GraphNode; t: Typed; value?: Lit; fallback: boolean };
  const found: End[] = [], followed = new Set<string>();
  function follow(x: In | undefined, at: GraphNode, port: number, fallback = false) {
    const n = isWire(x) ? byId.get(x.from) : undefined;
    if (n) { const here = [n.id, fallback, n.kind === "branch" || n.kind === "else" ? "" : at.id + port].join(); if (followed.has(here)) return; followed.add(here); }
    if (n?.kind === "branch") return n.in.forEach((y, i) => { if (i) follow(y, n, i, fallback); });
    if (n?.kind === "compare" && passedOn(x) !== undefined) return follow(n.in[passedOn(x)!], n, passedOn(x)!, fallback);
    if (n?.kind === "isset" && !(x as { port?: string }).port) return follow(n.in[0], n, 0, fallback);
    if (n?.kind === "else") { follow(n.in[0], n, 0, true); return follow(n.in[1], n, 1, fallback); }
    if (x && !("open" in x)) found.push({ at, port, node: n, t: typeOf(g, x, cx), ...(isValue(x) ? { value: x.value } : {}), fallback });
  }
  if (cx.gives === "matches") {
    follow(result[0]!.in[0], result[0]!, 0);
    const isList = (t: string) => t.endsWith("[]"), picked = (e: End) => e.t.blank || (isList(e.t.type) ? e.t.type !== "any[]" : !["int", "bool", "text", "diceFormula", "position", "any", "other", "speeds"].includes(e.t.type) && (!!cx.paths[e.t.type] || e.node?.kind === "first" || e.node?.kind === "call"));
    const lead = found.find((e) => !e.t.blank && picked(e));
    for (const e of found) {
      const where = `${name(e.at)}.${portsOf(e.at, cx).inputs[e.port]?.name ?? ""}`, node = e.node && e.node.kind !== "inputs" && e.node.kind !== "each" ? e.node.id : e.at.id, gets = e.t.blank ? say(e.value!) : words(e.t.type);
      if (!picked(e)) add(node, `Every path must end in matches, but ${where} gets ${e.t.type === "any" || e.t.type === "any[]" ? "something of no known type" : gets}. Connect a Filter, a First match or a list.`);
      else if (!lead) add(node, `Every path must end in matches, but ${where} only gets ${gets}.`);
      else if (isList(e.t.type) !== isList(lead.t.type) || (!e.t.blank && e.t.type !== lead.t.type)) add(node, `Every path must give the same: ${where} gets ${gets === "a list" ? `a list of ${e.t.type.slice(0, -2)}` : gets}, and another gives ${isList(lead.t.type) ? `a list of ${lead.t.type.slice(0, -2)}` : words(lead.t.type)}.`);
      else if (isList(e.t.type) && e.t.maybe && !e.fallback) add(node, `Every path must end in matches, but what ${where} gets may not be set. Give it one with Use a default.`);
    }
  }
  // Every way to a formula's Result ends in the same kind of thing, whatever that is.
  if (cx.gives === "value") {
    follow(result[0]!.in[0], result[0]!, 0);
    const lead = found.find((e) => !e.t.blank && !["any", "any[]", "other", "speeds"].includes(e.t.type));
    for (const e of found) {
      const where = `${name(e.at)}.${portsOf(e.at, cx).inputs[e.port]?.name ?? ""}`, node = e.node && e.node.kind !== "inputs" && e.node.kind !== "each" ? e.node.id : e.at.id;
      if (!lead) add(node, `What reaches ${where} is of no known type.`);
      else if (!e.t.blank && e.t.type !== lead.t.type) add(node, `Every path must give the same: ${where} gets ${words(e.t.type)}, and another gives ${words(lead.t.type)}.`);
    }
  }
  // Every way to a condition's Result ends in a yes or a no.
  const ended = new Set<string>();
  function ends(x: In | undefined, at: GraphNode, port: number, fallback = false) {
    const n = isWire(x) ? byId.get(x.from) : undefined;
    if (n?.kind === "compare" && passedOn(x) !== undefined) return ends(n.in[passedOn(x)!], n, passedOn(x)!, fallback);
    if (n?.kind === "isset") { if (!(x as { port?: string }).port) ends(n.in[0], n, 0, fallback); return; }
    if (n && !["inputs", "each"].includes(n.kind)) { const here = n.id + fallback; if (ended.has(here)) return; ended.add(here); }
    if (n?.kind === "branch") return n.in.forEach((y, i) => { if (i) ends(y, n, i, fallback); });
    if (n?.kind === "else") { ends(n.in[0], n, 0, true); return ends(n.in[1], n, 1, fallback); }
    if ((n?.kind === "all" || n?.kind === "any") && !(isWire(x) && x.port === NO)) return n.in.forEach((y, i) => ends(y, n, i));
    if (!x || "open" in x) return;
    const t = typeOf(g, x, cx), where = `${name(at)}.${portsOf(at, cx).inputs[port]?.name ?? ""}`;
    if (t.type !== "bool") add(n && n.kind !== "inputs" ? n.id : at.id, `Every path must end in yes or no, but ${where} gets ${n ? words(t.type) : say((x as { value: Lit }).value)}. Compare it with something first.`);
    else if (t.maybe && !fallback) add(n!.id, `Every path must end in yes or no, but what ${where} gets may not be set. Give it one with Use a default.`);
  }
  if (cx.gives === "yesno") ends(result[0]!.in[0], result[0]!, 0);
  for (const n of g.nodes) if (!used.has(n.id) && n.kind !== "inputs") add(n.id, `${name(n)} doesn't lead to Result. Connect it or remove it.`);
  return out;
  function words(t: string): string { if (t.startsWith("enum<")) return "every value of an enum"; if (mapOf(t)) return "a map"; if (oneOf(t)) return "one of several entities"; return t.endsWith("[]") ? "a list" : ({ int: "a number", amount: "a number or a Dice formula", diceFormula: "a Dice formula", position: "a position", bool: "a yes or no", text: "text", enum: "an enum", any: "something that may not be yes or no", other: "a value that isn't yes or no", creature: "a creature", hazard: "an area" } as Record<string, string>)[t] ?? `a ${cx.names[t] ?? t}`; }
}

// ── From the formula, and back ──

class Unreadable extends Error {}
/** What isn't there is left out of a list, and a map's things are gone through as one: the drawing says neither. */
const isFilled = (n: Node): n is Extract<Node, { t: "call" }> => n.t === "call" && n.f.t === "name" && n.f.n === "filled" && n.args.length === 1 && !("spread" in n.args[0]!);
const gathers = (n: Node) => n.t === "call" && n.f.t === "get" && (n.f.k === "map" || n.f.k === "flatMap");
const unfilled = (n: Node): Node => (isFilled(n) && !gathers(n.args[0] as Node) ? n.args[0] as Node : n);
/** Read, step by step, from what an Is a gives: nothing when it isn't one, so what's read of it is nothing too. */
const fromAsA = (n: Node): boolean => (n.t === "get" ? n.opt && fromAsA(n.o) : n.t === "call" && n.f.t === "name" && (n.f.n === "asA" || n.f.n === "given_" || (n.f.n === "operand_" && fromAsA(operandIn(n)))));
/** Which of its operands a comparison's "operand_" passes on. */
const operandIn = (n: Extract<Node, { t: "call" }>) => n.args[(n.args[3] as { v: number }).v + 1] as Node;
/** The words written in a formula, in reading order. */
export function wordsIn(n: Node): Extract<Node, { t: "lit" }>[] {
  const all = (xs: (Node | { spread: Node })[]) => xs.flatMap((x) => wordsIn("spread" in x ? x.spread : x));
  switch (n.t) {
    case "lit": return typeof n.v === "string" ? [n] : [];
    case "get": return wordsIn(n.o);
    case "index": return all([n.o, n.i]);
    case "call": return all([n.f, ...n.args]);
    case "arrow": return wordsIn(n.body);
    case "unary": return wordsIn(n.a);
    case "bin": return all([n.a, n.b]);
    case "cond": return all([n.c, n.a, n.b]);
    case "list": return all(n.items);
    default: return [];
  }
}
/** For each word in a formula, the enum a Select took it from. The formula holds only the word, so this is kept beside it; none if no word came from one. */
export type Picks = (string | null)[];
/** Before the enum's id when the word is a Pick by value's case, which no Select gave. */
export const CASE = "case:";
export function picksOf(n: Node): Picks | undefined {
  const from = wordsIn(n).map((w) => (w as { list?: string }).list ?? null);
  return from.some((x) => x) ? from : undefined;
}
/** The formula as a graph; null when it uses something the canvas has no node for. The same part read twice is one node. */
export function graphOf(ast: Node, inputs: string[], picks: Picks = []): Graph | null {
  const picked = new Map<Node, string>(wordsIn(ast).flatMap((w, i) => (picks[i] && !picks[i]!.startsWith(CASE) ? [[w, picks[i]!] as const] : [])));
  const nodes: GraphNode[] = [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }], made = new Map<string, string>();
  const put = (n: Omit<GraphNode, "id" | "x" | "y">, scope = ""): In => {
    const key = JSON.stringify([n, scope]);
    if (!made.has(key)) { made.set(key, "n" + (made.size + 1)); nodes.push({ id: made.get(key)!, x: 0, y: 0, ...n }); }
    return { from: made.get(key)! };
  };
  const no = (): never => { throw new Unreadable(); };
  // A comparison's operands are only ever connected, so a value written in one is a Constant.
  const constant = (x: In): In => (isValue(x) && x.value !== null && !Array.isArray(x.value) ? put({ kind: "constant", in: [], value: x.value, ...(typeof x.value === "string" && !hasDice(x.value) ? { words: true } : {}) }) : x);
  const spine = (n: Node, op: string): Node[] => (n.t === "bin" && n.op === op ? [...spine(n.a, op), n.b] : [n]);
  type Env = Map<string, string>;
  function loop(kind: GraphKind, n: Node, env: Env): In | null {
    if (n.t !== "call" || n.opt || n.f.t !== "get" || n.f.opt || n.args.length !== 1) return null;
    const each = n.args[0]!;
    if ("spread" in each || each.t !== "arrow" || each.params.length !== 1) return null;
    // An inner loop is its own, even over the same list.
    // A map's things are gone through as a list of them.
    const from = put({ kind: "each", in: [read(unfilled(n.f.o), env)], item: each.params[0]! }, [...env.values()].join()) as { from: string };
    return put({ kind, in: [from, read(each.body, new Map([...env, [each.params[0]!, from.from]]))] });
  }
  function read(n: Node, env: Env): In {
    const r = (x: Node) => read(x, env);
    switch (n.t) {
      case "lit": if (picked.has(n)) return put({ kind: "select", in: [put({ kind: "enum", in: [], list: picked.get(n)! })], pick: String(n.v) }); return n.v === null || typeof n.v === "string" || typeof n.v === "boolean" || (typeof n.v === "number" && Number.isFinite(n.v)) ? { value: n.v as Lit } : no();
      case "name": return env.has(n.n) ? { from: env.get(n.n)! } : inputs.includes(n.n) ? { from: "inputs", port: n.n } : no();
      case "list": return n.items.length ? put({ kind: "list", in: n.items.map((x) => { if (!("spread" in x)) return r(x); const y = r(x.spread); return isWire(y) ? { ...y, all: true } : no(); }) }) : { value: [] };
      case "get": {
        if (n.opt && !fromAsA(n)) return no();
        if (n.k === "length") return put({ kind: "count", in: [r(n.o)] });
        const path = [n.k];
        let o = n.o;
        while (o.t === "get" && o.opt === n.opt && o.k !== "length") { path.unshift(o.k); o = o.o; }
        return put({ kind: "read", in: [r(o)], path });
      }
      case "index": return n.opt ? no() : put({ kind: "lookup", in: [r(n.o), r(n.i)] });
      case "call": {
        if (n.f.t === "get" && ["some", "every", "filter", "find"].includes(n.f.k)) return loop(n.f.k === "find" ? "first" : n.f.k as GraphKind, n, env) ?? no();
        if (n.opt || n.f.t !== "name") return no();
        const fn = n.f.n, which = n.args[1], one = n.args.length === 1 && !("spread" in n.args[0]!) ? n.args[0] as Node : undefined;
        if (one && (fn === "constant_" || fn === "words_")) { const v = r(one); return isValue(v) ? put({ kind: "constant", in: [], value: v.value, ...(fn === "words_" ? { words: true } : {}) }) : no(); }
        if (one && fn === "not_") { const at = r(one); return isWire(at) ? { from: at.from, port: NO } : no(); }
        if ((fn === "compared_" || fn === "operand_") && n.args.length > 2) {
          const [op, a, b, i] = n.args as Node[], at = put({ kind: "compare", op: (op as { v: Op }).v, in: [r(a!), r(b!)] }) as { from: string };
          return fn === "compared_" ? at : { ...at, port: PASSED[(i as { v: number }).v]! };
        }
        if (fn === "rounded_" && which) return put({ kind: "round", pick: String((n.args[0] as { v: Lit }).v), in: [r(which as Node)] });
        if (one && fn === "given_") return put({ kind: "isset", in: [r(one)] });
        if (one && fn === "filled" && gathers(one)) return loop("collect", one, env) ?? no();
        if (one && (fn === "sum" || fn === "addDice") && isFilled(one)) return put({ kind: "total", in: [r(unfilled(one))] });
        if (one && fn === "addDice") return one.t === "list" && one.items.length === 2 && one.items.every((y) => !("spread" in y)) ? put({ kind: "calc", op: "+", in: one.items.map((y) => r(y as Node)) }) : no();
        if (fn === "takeDice" && n.args.length === 2) return put({ kind: "calc", op: "-", in: n.args.map((y) => r(y as Node)) });
        if ((fn === "isA" || fn === "asA") && which && !("spread" in which) && which.t === "lit") {
          const at = put({ kind: "isa", in: [r(n.args[0] as Node)], pick: String(which.v) }) as { from: string };
          return fn === "isA" ? { ...at, port: "is" } : at;
        }
        // The platform wants the square a creature stands on; to the designer that's just the creature.
        return put({ kind: "call", fn, in: n.args.map((a, i) => {
          if ("spread" in a) return no();
          const here = a.t === "call" && a.f.t === "name" && a.f.n === "here";
          if (here !== (fn === "inArea" && i === 1)) return no();
          return r(here ? (a as { args: Node[] }).args[0]! : a);
        }) });
      }
      case "unary": {
        if (n.op === "-" && n.a.t === "lit" && typeof n.a.v === "number") return { value: -n.a.v };
        if (n.op !== "!") return no();
        if (n.a.t === "call" && n.a.f.t === "get" && n.a.f.k === "some") return loop("no", n.a, env) ?? no();
        return put({ kind: "none", in: spine(n.a, "||").map(r) });
      }
      case "bin":
        if (n.op === "&&" || n.op === "||") return put({ kind: n.op === "&&" ? "all" : "any", in: spine(n, n.op).map(r) });
        if (n.op === "??") return put({ kind: "else", in: [r(n.a), r(n.b)] });
        if (n.op === "==" && n.a.t === "call" && n.a.f.t === "name" && n.a.f.n === "caseOf_") {
          const [value, cases] = n.a.args as Node[];
          if (n.b.t !== "lit" || !value || (cases?.t !== "lit" && cases?.t !== "list")) return no();
          const at = put(cases.t === "lit" ? { kind: "cases", in: [r(value)], list: String(cases.v) } : { kind: "cases", in: [r(value), ...cases.items.map((x) => ("spread" in x ? no() : r(x)))] }) as { from: string };
          return { ...at, port: n.b.v === null ? "else" : "=" + n.b.v };
        }
        if (n.op === "!=" && n.b.t === "lit" && n.b.v === null && n.a.t === "call" && n.a.f.t === "name" && n.a.f.n === "given_") return { ...r(n.a) as { from: string }, port: "is" };
        // Written before each comparison was a block of its own. What "is not" said of something missing was yes, and Not equal to says no: that's None of Equal to.
        if (COMPARE.has(n.op)) {
          const not = (x: In) => put({ kind: "none", in: [x] }), same = n.op === "==" || n.op === "!=";
          if (same && n.b.t === "lit" && n.b.v === null) { const set = { ...put({ kind: "isset", in: [r(n.a)] }) as { from: string }, port: "is" }; return n.op === "!=" ? set : not(set); }
          // Both missing were the same, too; only two that are read can both be missing.
          const is = put({ kind: "compare", op: same ? "==" : n.op as Op, ...(same && n.a.t !== "lit" && n.b.t !== "lit" ? { neither: true } : {}), in: [n.a, n.b].map((y) => constant(r(y))) });
          return n.op === "!=" ? not(is) : is;
        }
        return CALC.has(n.op) ? put({ kind: "calc", op: n.op as Op, in: [r(n.a), r(n.b)] }) : no();
      case "cond": {
        const on = (x: Node) => (x.t === "cond" && x.c.t === "bin" && x.c.op === "==" && x.c.b.t === "lit" && !picked.has(x.c.b) ? { value: r(x.c.a), is: x.c.b.v as Lit, then: x.a, rest: x.b } : null);
        const cases: Lit[] = [], thens: In[] = [];
        let at: Node = n, value: In | undefined;
        for (let c = on(at); c && (!value || JSON.stringify(c.value) === JSON.stringify(value)); c = on(at)) { value = c.value; cases.push(c.is); thens.push(r(c.then)); at = c.rest; }
        if (cases.length > 1 || (cases.length === 1 && cases[0] !== true)) return put({ kind: "branch", in: [value!, r(at), ...thens], cases });
        return put({ kind: "branch", in: [r(n.c), r(n.b), r(n.a)], cases: [true] });
      }
      default: return no();
    }
  }
  try {
    const end = read(ast, new Map());
    return { nodes: [...nodes, { id: "result", kind: "result", x: 0, y: 0, in: [end] }] };
  } catch (e) {
    if (e instanceof Unreadable) return null;
    throw e;
  }
}

/** A graph that shares its wires so often that the formula it stands for would be enormous. */
export class TooBig extends Error {}
/** The graph as a formula. Call it on a graph with no problems. `taken`: words an item can't be called. `is`: the type of what's connected. */
export function formulaOf(g: Graph, taken: Set<string>, is: (x: In) => string = () => "any", enums: Record<string, string[]> = {}): Node {
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const name = (n: string): Node => ({ t: "name", n }), bin = (op: string, a: Node, b: Node): Node => ({ t: "bin", op, a, b });
  const call = (fn: string, ...args: Node[]): Node => ({ t: "call", f: name(fn), args, opt: false }), full = (n: Node) => (isFilled(n) ? n : call("filled", n));
  type Scope = Map<string, string>;
  let parts = 0;
  function write(x: In | undefined, scope: Scope): Node {
    if (++parts > 2000) throw new TooBig();
    if (isValue(x) && typeof x.value === "number" && x.value < 0) return { t: "unary", op: "-", a: { t: "lit", v: -x.value } };
    if (isValue(x)) return Array.isArray(x.value) ? { t: "list", items: [] } : { t: "lit", v: x.value };
    const n = isWire(x) ? byId.get(x.from) : undefined;
    if (!n || !isWire(x)) throw new Error("the graph isn't finished");
    // The other side of its yes or no. It isn't written as "not", which is a None of.
    if (x.port === NO && n.kind !== "inputs") return call("not_", write({ from: x.from, ...(n.kind === "isset" || n.kind === "isa" ? { port: "is" } : {}) }, scope));
    const w = (i: number) => write(n.in[i], scope), all = () => n.in.map((_, i) => w(i));
    const get = (o: Node, k: string): Node => ({ t: "get", o, k, opt: fromAsA(o) });
    switch (n.kind) {
      case "inputs": return name(x.port!);
      case "each": return name(scope.get(n.id)!);
      case "all": return all().reduce((a, b) => bin("&&", a, b));
      case "any": return all().reduce((a, b) => bin("||", a, b));
      case "none": return { t: "unary", op: "!", a: all().reduce((a, b) => bin("||", a, b)) };
      case "select": return { t: "lit", v: n.pick!, list: byId.get((n.in[0] as { from: string }).from)!.list } as Node;
      case "calc": if (n.in.some((y) => is(y) === DICE)) return n.op === "-" ? call("takeDice", w(0), w(1)) : call("addDice", { t: "list", items: all() });
      // falls through
        return bin(n.op!, w(0), w(1));
      case "equals": case "compare": {
        const op = comparing(n), nothing = n.in[1], i = passedOn(x);
        if (isValue(nothing) && nothing.value === null && (op === "==" || op === "!=")) { const set = bin("!=", call("given_", w(0)), { t: "lit", v: null }); return op === "!=" ? set : { t: "unary", op: "!", a: set }; }
        const of = n.in.map((y, at) => (isValue(y) && y.value !== null && !Array.isArray(y.value) ? call(typeof y.value === "string" && !hasDice(y.value) ? "words_" : "constant_", w(at)) : w(at)));
        if (n.neither && op === "==" && i === undefined) return bin("==", w(0), w(1));
        return i === undefined ? call("compared_", { t: "lit", v: op! }, ...of) : call("operand_", { t: "lit", v: op! }, ...of, { t: "lit", v: i });
      }
      case "total": return call(eachIn(is(n.in[0]!)) === DICE ? "addDice" : "sum", full(w(0)));
      case "else": return bin("??", w(0), w(1));
      case "branch": {
        const plain = n.cases!.length === 1 && n.cases![0] === true;
        const list = is(n.in[0]!), word = (c: Lit): Node => (typeof c === "string" && enums[list]?.includes(c) ? { t: "lit", v: c, list: CASE + list } as Node : write({ value: c }, scope));
        return n.cases!.reduceRight<Node>((rest, c, i) => ({ t: "cond", c: plain ? w(0) : bin("==", w(0), word(c)), a: w(i + 2), b: rest }), w(1));
      }
      case "round": return call("rounded_", { t: "lit", v: n.pick ?? "down" }, w(0));
      case "constant": return call(n.words ? "words_" : "constant_", write({ value: n.value! }, scope));
      case "isset": return x.port === "is" ? bin("!=", call("given_", w(0)), { t: "lit", v: null }) : call("given_", w(0));
      case "cases": {
        const is = x.port === "else" ? null : x.port!.slice(1);
        return bin("==", call("caseOf_", w(0), n.list ? { t: "lit", v: n.list } : { t: "list", items: all().slice(1) }), { t: "lit", v: is !== null && !n.list ? Number(is) : is, ...(is !== null && n.list ? { list: n.list } : {}) } as Node);
      }
      case "read": return n.path!.reduce<Node>(get, w(0));
      case "isa": return { t: "call", f: name(x.port === "is" ? "isA" : "asA"), opt: false, args: [w(0), { t: "lit", v: n.pick! }] };
      case "count": return get(w(0), "length");
      case "lookup": return { t: "index", o: w(0), i: w(1), opt: false };
      case "list": return { t: "list", items: n.in.map((y, i) => (isWire(y) && y.all ? { spread: w(i) } : w(i))) };
      case "call": return { t: "call", f: name(n.fn!), opt: false, args: all().map((a, i) => (n.fn === "inArea" && i === 1 ? { t: "call", f: name("here"), args: [a], opt: false } : a)) };
      case "some": case "every": case "no": case "filter": case "first": case "collect": {
        const each = byId.get((n.in[0] as { from: string }).from)!, used = new Set([...taken, ...scope.values()]);
        let item = each.item ?? "it";
        for (let i = 2; used.has(item); i++) item = (each.item ?? "it") + i;
        const of = write(each.in[0], scope), list: Node = n.kind === "collect" || mapOf(is(each.in[0]!)) ? full(of) : of;
        const run: Node = { t: "call", f: { t: "get", o: list, k: n.kind === "collect" ? (is(n.in[1]!).endsWith("[]") ? "flatMap" : "map") : METHOD[n.kind]!, opt: false }, opt: false, args: [{ t: "arrow", params: [item], body: write(n.in[1], new Map([...scope, [each.id, item]])) }] };
        return n.kind === "collect" ? full(run) : n.kind === "no" ? { t: "unary", op: "!", a: run } : run;
      }
      case "enum": case "result": throw new Error("nothing follows it");
    }
  }
  return write(g.nodes.find((n) => n.kind === "result")!.in[0], new Map());
}

// ── Where each node stands: the only thing kept beside the formula ──

export type Layout = [number, number][];
const placed = (g: Graph) => {
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const sign = (x: In, depth = 0): unknown => (!isWire(x) || depth > 60 ? x : byId.get(x.from)!.kind === "inputs" ? x.port : [signOf(byId.get(x.from)!, depth + 1), !!x.all, x.port === NO]);
  const signOf = (n: GraphNode, depth = 0): unknown => [n.kind, n.op, n.fn, n.path, n.cases, n.list, n.pick, n.value, !!n.neither, n.kind === "result" ? n.in.map((x) => isWire(x) && x.port === NO) : n.in.map((x) => sign(x, depth))];
  return g.nodes.map((n) => ({ n, key: JSON.stringify(signOf(n)) }));
};
/** The drawn positions, in the order the formula reads back; none if it reads back as other nodes, and it's arranged afresh. */
export function layoutOf(drawn: Graph, readBack: Graph): Layout | undefined {
  const from = placed(drawn), out: Layout = [];
  for (const { key } of placed(readBack)) {
    const i = from.findIndex((d) => d.key === key);
    if (i < 0) return undefined;
    const { n } = from.splice(i, 1)[0]!;
    out.push([Math.round(n.x), Math.round(n.y)]);
  }
  return out;
}
/** Whether two graphs are the same drawing, wherever their nodes stand. */
export const sameGraph = (a: Graph, b: Graph) => { const [x, y] = [a, b].map((g) => placed(g).map((p) => p.key).sort().join("\n")); return x === y; };
export const withLayout = (g: Graph, at?: Layout): Graph => (at?.length === g.nodes.length ? { nodes: g.nodes.map((n, i) => ({ ...n, x: at[i]![0], y: at[i]![1] })) } : g);
