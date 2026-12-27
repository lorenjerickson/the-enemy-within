import type { ConditionDraft, ConditionGraph, ConditionVocabulary } from "@wanderlust/contracts";
import { mapOf, oneOf } from "@wanderlust/engine/system/maps";
import { COMPARISONS, comparisonOf, isIn, isInclusive } from "@wanderlust/engine/system/comparisons";
import { PASSED, pairProblem, answersOf, closes, contextOf, takes, insideOf, isOpenEnded, isWire, pathAt, portsOf, reaches, say, titleOf, typeOf, type Block, type Context, type GraphNode, type In, type Lit } from "@wanderlust/engine/system/condition-graph";
import type { Scope } from "./loop-scope";

export type Graph = ConditionGraph;
export type { Context, GraphNode, In, Lit };
const open: In = { open: true };

/** What's being drawn: a condition ends in a yes or no, a filter in its matches or the first of them, a formula in one result of any type. */
export type Kind = "condition" | "filter" | "formula";
export const PLURAL: Record<Kind, string> = { condition: "conditions", filter: "filters", formula: "formulae" };
type Draft<E> = { name: string; inputs: ConditionDraft["inputs"]; graph: ConditionGraph | null; examples: E[] };
export function draftOf<E>(p?: { name: string; inputs: ConditionDraft["inputs"]; graph: ConditionGraph | null; examples: { example: E }[] }): Draft<E> {
  return p ? { name: p.name, inputs: p.inputs.map(({ id, name, type }) => ({ id, name, type })), graph: p.graph, examples: p.examples.map((e) => e.example) }
    : { name: "", inputs: [], examples: [],
      graph: { nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "result", kind: "result", x: 900, y: 0, in: [open] }] } };
}
export function inputId(name: string, taken: string[]) {
  const words = name.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  const stem = (words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join("").replace(/^[0-9]+/, "") || "input").slice(0, 26);
  for (let n = 1; ; n++) if (!taken.includes(n === 1 ? stem : stem + n)) return n === 1 ? stem : stem + n;
}
export const contextFor = (words: ConditionVocabulary, inputs: ConditionDraft["inputs"], id?: string, kind: Kind = "condition") => contextOf(words, inputs, id, kind === "filter" ? "matches" : kind === "formula" ? "value" : "yesno");

// ── What the panel offers ──

export type Offer = { key: string; label: string; hint: string; group: string; /** Other words it's looked for by. */ also?: string; node: Omit<GraphNode, "id" | "x" | "y"> };
const offer = (group: string, label: string, hint: string, node: Omit<GraphNode, "id" | "x" | "y" | "in"> & { in: number }): Offer =>
  ({ key: label, group, label, hint, node: { ...node, in: Array.from({ length: node.in }, () => open) } });
const own: Offer[] = [
  offer("Combine", "All of", "Yes when every test is yes", { kind: "all", in: 0 }),
  offer("Combine", "At least one of", "Yes when any test is yes", { kind: "any", in: 0 }),
  offer("Combine", "None of", "Yes when no test is yes. With one test, it means not", { kind: "none", in: 0 }),
  ...COMPARISONS.map((c) => ({ ...offer("Compare", c.title, c.hint, { kind: "compare", op: c.op, in: 2 }), also: c.also })),
  offer("Branch", "If / else", "Branch on a value: a yes or no for each of an enum's values, or for each case", { kind: "cases", in: 2 }),
  offer("Branch", "Pick by value", "A different answer for each value", { kind: "branch", cases: [true], in: 3 }),
  offer("Branch", "Is set", "Whether there's a value: yes or no, and the value itself", { kind: "isset", in: 1 }),
  offer("Branch", "Use a default", "What to use if not set", { kind: "else", in: 2 }),
  offer("Math", "Add", "first + second: numbers or Dice formulae", { kind: "calc", op: "+", in: 2 }),
  offer("Math", "Subtract", "first − second: numbers or Dice formulae", { kind: "calc", op: "-", in: 2 }),
  offer("Math", "Multiply", "first × second", { kind: "calc", op: "*", in: 2 }),
  offer("Math", "Divide", "first ÷ second", { kind: "calc", op: "/", in: 2 }),
  offer("Math", "Total", "Adds up a list of numbers or of Dice formulae", { kind: "total", in: 1 }),
  offer("Values", "Constant", "A value you type: a number, dice, text, or yes or no", { kind: "constant", value: 0, in: 0 }),
  offer("Values", "Select", "One value of an enum", { kind: "select", in: 1 }),
  offer("Values", "Read property", "One thing a creature, area or item holds", { kind: "read", path: [], in: 1 }),
  offer("Values", "Is a", "Which entity something is, and that entity to read", { kind: "isa", in: 1 }),
  offer("Values", "Look up", "The value a map holds for a key", { kind: "lookup", in: 2 }),
  offer("Collections", "For each", "Takes a collection one item at a time", { kind: "each", item: "it", in: 1 }),
  offer("Collections", "At least one item", "Ends a For each: yes when any item passes", { kind: "some", in: 2 }),
  offer("Collections", "Every item", "Ends a For each: yes when all items pass", { kind: "every", in: 2 }),
  offer("Collections", "No item", "Ends a For each: yes when none pass", { kind: "no", in: 2 }),
  offer("Collections", "Filter", "Ends a For each: a list of the items that pass", { kind: "filter", in: 2 }),
  offer("Collections", "First match", "Ends a For each: the first item that passes, or nothing", { kind: "first", in: 2 }),
  offer("Collections", "Collect", "Ends a For each: a list of what each item comes to", { kind: "collect", in: 2 }),
  offer("Collections", "How many", "Counts a collection", { kind: "count", in: 1 }),
  offer("Collections", "Combine lists", "One collection from several places", { kind: "list", in: 0 }),
];
const GROUPS: Record<Block["group"], string> = { platform: "From the map", math: "Math", condition: "Conditions", filter: "Filters", formula: "Formulae", system: "System formulae" };

/** Every node a condition, a filter or a formula can use, by group. Itself isn't one, and nothing that rolls dice is. */
export function offers(words: ConditionVocabulary, self?: string, query = ""): [string, Offer[]][] {
  const q = query.trim().toLowerCase(), order = Object.values(GROUPS);
  const enums = words.enums.map((e): Offer => ({ key: "enum:" + e.id, group: "Enums", label: e.name, hint: e.values.slice(0, 4).join(", ") + (e.values.length > 4 ? "…" : ""), node: { kind: "enum", list: e.id, in: [] } }));
  const blocks = words.blocks.filter((b) => b.fn !== self && !b.rolls).map((b): Offer => ({ key: b.fn, group: GROUPS[b.group], label: b.label,
    hint: (b.inputs.map((i) => i.name).join(", ") || "no inputs") + (b.gives === "any" ? "" : " → " + typeName(b.gives, words.types)), node: { kind: "call", fn: b.fn, in: b.inputs.map(() => open) } }));
  const out = new Map<string, Offer[]>();
  for (const o of [...own, ...enums, ...blocks.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.label.localeCompare(b.label))])
    if ([o.label, o.hint, o.group, o.also ?? ""].some((s) => s.toLowerCase().includes(q))) out.set(o.group, [...(out.get(o.group) ?? []), o]);
  return [...out];
}

const TYPES: Record<string, string> = { int: "Number", amount: "Number or Dice formula", bool: "Yes or no", text: "Text", diceFormula: "Dice formula", position: "Position", any: "Any", creature: "Creature", hazard: "Area", item: "Item", speeds: "Speeds", other: "Value" };
/** A type in the designer's words: what the system calls it, if it's one of the system's own. */
export const typeName = (t: string, named: { id: string; canvas: string }[] | Record<string, string> = {}): string => (t === "any[]" ? "List" : t.endsWith("[]") ? "List of " + typeName(t.slice(0, -2), named) : t.startsWith("enum<") ? typeName(t.slice(5, -1), named) : mapOf(t) ? `Map of ${typeName(mapOf(t)!.key, named)} to ${typeName(mapOf(t)!.value, named)}` : oneOf(t) ? "One of " + oneOf(t)!.map((x) => typeName(x, named)).join(", ") : TYPES[t] ?? (Array.isArray(named) ? named.find((x) => x.id === t)?.canvas : named[t]) ?? t.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()));

// ── Changing the drawing ──

type Change = { graph: Graph } | { problem: string };
const put = (g: Graph, id: string, fn: (n: GraphNode) => GraphNode): Graph => ({ nodes: g.nodes.map((n) => (n.id === id ? fn(n) : n)) });
export const change = put;
export const setIn = (g: Graph, id: string, port: number, x: In): Graph => put(g, id, (n) => ({ ...n, in: port >= n.in.length ? [...n.in, x] : n.in.map((y, i) => (i === port ? x : y)) }));
/** A Select's value is one of the enum wired to it: without that enum, there's none chosen. */
const unpicked = (n: GraphNode): GraphNode => (n.kind === "select" ? { ...n, pick: undefined } : n);
/** An input let go of: a node that takes any number has one fewer. */
export const letGo = (g: Graph, id: string, port: number): Graph => put(g, id, (n) => ({ ...unpicked(n), in: isOpenEnded(n) ? n.in.filter((_, i) => i !== port) : n.in.map((y, i) => (i === port ? open : y)) }));

export function addNode(g: Graph, o: Offer, at: { x: number; y: number }): { graph: Graph; id: string } {
  let i = g.nodes.length;
  while (g.nodes.some((n) => n.id === "n" + i)) i++;
  return { id: "n" + i, graph: { nodes: [...g.nodes, { ...structuredClone(o.node), id: "n" + i, x: Math.round(at.x), y: Math.round(at.y) }] } };
}
export const removeNode = (g: Graph, id: string): Graph => unwire({ nodes: g.nodes.filter((n) => n.id !== id) }, (x) => x.from === id);
/** An input of the condition taken away, with what it fed. */
export const removeInput = (g: Graph, input: string): Graph => unwire(g, (x) => x.port === input && x.from === g.nodes.find((n) => n.kind === "inputs")?.id);
function unwire(g: Graph, gone: (x: { from: string; port?: string }) => boolean): Graph {
  return { nodes: g.nodes.map((n) => { const lost = (x: In) => isWire(x) && gone(x); return !n.in.some(lost) ? n : { ...unpicked(n), in: isOpenEnded(n) ? n.in.filter((x) => !lost(x)) : n.in.map((x) => (lost(x) ? open : x)) }; }) };
}

export function connect(g: Graph, cx: Context, from: string, out: string, to: string, port: number): Change {
  const s = g.nodes.find((n) => n.id === from), t = g.nodes.find((n) => n.id === to);
  if (!s || !t || s.kind === "result" || t.kind === "inputs") return { problem: "Drag from an output to an input." };
  if (s === t || reaches(g, t.id, s.id)) return { problem: "That would make the graph go in a circle." };
  if (closes(t) && port === 0 && s.kind !== "each") return { problem: "Connect a For each’s current to item." };
  const x: In = { from, ...(s.kind === "inputs" || s.kind === "cases" || out === "is" || (s.kind === "compare" && PASSED.includes(out)) ? { port: out } : {}) }, have = typeOf(g, x, cx).type, want = portsOf(t, cx).inputs[port]?.type ?? (t.kind === "list" ? "any" : "bool");
  if (have.startsWith("enum<") && want !== "enum") return { problem: `Connect ${titleOf(s, cx)} to a Select, and choose which of its values to use.` };
  if (want === "enum" && !have.startsWith("enum<")) return { problem: "Select takes an enum. Add one from the left." };
  if (!takes(t.kind, have, want, cx)) return { problem: `Connect compatible types: ${typeName(have, cx.names)} cannot feed ${typeName(want, cx.names)}.` };
  const differ = pairProblem(setIn(g, to, port, x), { ...t, in: t.in.map((y, i) => (i === port ? x : y)) }, cx);
  if (differ) return { problem: differ };
  if (t.kind === "select" && typeOf(g, t.in[0], cx).type !== have) g = put(g, to, unpicked);
  // A Pick by value on an enum has an answer for each of its values, unless some were already given. It holds 20.
  const all = t.kind === "branch" && port === 0 ? typeOf(g, x, cx).choices : undefined;
  if (all?.length && all.length <= 20 && t.in.slice(2).every((y) => "open" in y)) g = setCases(g, to, all, all.map(() => open));
  return { graph: setIn(g, to, port, t.kind === "list" && have.endsWith("[]") ? { ...x, all: true } : x) };
}

/** An If / else follows the enum connected to its value: an output for each of the enum's values, unless cases were connected. */
export function settled(g: Graph, cx: Context): Graph {
  let out = g;
  for (const { id, kind } of g.nodes) {
    const n = out.nodes.find((x) => x.id === id)!, type = typeOf(out, n.in[0], cx).type, list = cx.enums[type] ? type : undefined;
    if (kind !== "cases" || !isWire(n.in[0]) || type === "any" || list === n.list || !n.in.slice(1).every((x) => "open" in x)) continue;
    const next: GraphNode = { ...n, list, in: list ? [n.in[0]] : [n.in[0], open] }, has = new Set(answersOf(next, cx).map((a) => a.id));
    if (!n.list && !list) continue;
    // A then of the old cases isn't one of the enum's values, even if it's called the same.
    out = unwire(put(out, id, () => next), (x) => x.from === id && x.port !== "else" && (!n.list || !list || !has.has(x.port!)));
  }
  return out;
}
export const addCase = (g: Graph, id: string): Graph => put(g, id, (n) => ({ ...n, in: [...n.in, open] }));
/** A case taken away, with what its answer fed; the ones after it keep theirs. */
export function removeCase(g: Graph, id: string, i: number): Graph {
  const at = (x: In) => (isWire(x) && x.from === id && x.port !== "else" ? Number(x.port!.slice(1)) : -1);
  const left = unwire(put(g, id, (n) => ({ ...n, in: n.in.filter((_, j) => j !== i + 1) })), (x) => x.from === id && x.port === "=" + i);
  return { nodes: left.nodes.map((n) => ({ ...n, in: n.in.map((x) => (at(x) > i ? { ...x, port: "=" + (at(x) - 1) } : x)) })) };
}
/** A Pick by value's cases, each with its own input. */
export const setCases = (g: Graph, id: string, cases: Lit[], ins: In[]): Graph => put(g, id, (n) => ({ ...n, cases, in: [n.in[0]!, n.in[1]!, ...ins] }));

// ── Showing it ──

/** Whether a Greater than or Less than is also yes when both are the same. */
export const setInclusive = (g: Graph, id: string, on: boolean): Graph => put(g, id, (n) => { const c = comparisonOf(n.op); return { ...n, op: (on ? c?.inclusive : c?.op) ?? n.op }; });
/** An older Equal to said yes when neither side was set; this one doesn't any more. */
export const needsBoth = (g: Graph, id: string): Graph => put(g, id, ({ neither: _, ...n }) => n);
export type Shown = { id: string; title: string; detail: string; inputs: { id: string; name: string; type: string; value?: string; open: boolean }[]; outputs: { id: string; name: string; type: string }[]; more: boolean };
export function shownNode(g: Graph, n: GraphNode, cx: Context): Shown {
  const { inputs, output } = portsOf(n, cx), gives = typeOf(g, { from: n.id }, cx);
  const path = n.kind === "read" ? pathAt(cx, typeOf(g, n.in[0], cx).type, n.path)?.label ?? n.path?.join(" · ") : "";
  const named = (t: string) => typeName(t, cx.names);
  // A wired input is what's wired to it; what isn't known is still what the input takes.
  const wiredType = (x?: In) => { const t = isWire(x) ? typeOf(g, x, cx).type : "any"; return t.startsWith("any") ? undefined : named(t); };
  // What a Look up is for is its map's key.
  const of = (i: number) => { const t = typeOf(g, n.in[i], cx).type; return t.startsWith("any") ? undefined : t; }, pair = n.kind === "compare" ? comparisonOf(n.op) : undefined;
  // A side that isn't connected yet takes what the other has.
  const side = (i: number) => { const has = of(i), other = of(1 - i); return !pair || pair.inclusive ? "Number" : has ? named(has) : !other ? (isIn(pair) && i ? "List" : "") : named(!isIn(pair) ? other : i ? other + "[]" : other.replace(/\[\]$/, "")); };
  const map = n.kind === "lookup" ? mapOf(typeOf(g, n.in[0], cx).type) : undefined;
  return {
    id: n.id, title: titleOf(n, cx), detail: n.kind === "compare" ? (isInclusive(n.op) ? "or equal to" : n.neither ? "also yes when neither is set" : "") : n.kind === "read" ? path || "Choose a property" : n.kind === "select" ? n.pick || "Choose a value" : n.kind === "isa" ? (n.pick ? named(n.pick) : "Choose an entity") : n.kind === "enum" ? "Enum" : "", more: isOpenEnded(n),
    inputs: inputs.map((p, i) => { const x = n.in[i]; return { id: "in:" + i, name: p.name, type: pair ? side(i) : n.kind === "result" && cx.gives !== "yesno" ? (isWire(x) ? named(typeOf(g, x, cx).type) : cx.gives === "matches" ? "A list, or one" : "Any one result") : wiredType(x) ?? (n.kind === "else" ? wiredType(n.in[1 - i]) ?? "" : named(map && i === 1 ? map.key : p.type)), open: !x || "open" in x, ...(x && "value" in x ? { value: say(x.value) } : {}) }; }),
    outputs: n.kind === "inputs" ? cx.inputs.map((i) => ({ id: i.id, name: i.name, type: named(i.type) })) : n.kind === "isa" ? [{ id: "is", name: "is one", type: named("bool") }, ...(n.pick ? [{ id: "out", name: named(n.pick), type: named(n.pick) + ", may not be set" }] : [])] : n.kind === "cases" ? answersOf(n, cx).map((a) => ({ ...a, type: named("bool") })) : pair ? [{ id: "out", name: "result", type: named("bool") }, ...PASSED.map((id, i) => ({ id, name: pair.inputs[i]!, type: side(i) }))] : n.kind === "isset" ? [{ id: "out", name: "value", type: named(gives.type) }, { id: "is", name: "is set", type: named("bool") }] : output ? [{ id: "out", name: n.kind === "read" && path ? path.split(" · ").at(-1)! : output, type: (n.kind === "else" && gives.type === "any" ? wiredType(n.in[0]) ?? wiredType(n.in[1]) ?? "" : named(gives.type)) + (gives.maybe ? ", may not be set" : "") }] : [],
  };
}
export type Wire = { id: string; source: string; target: string; sourceHandle: string; targetHandle: string };
export const wiresOf = (g: Graph): Wire[] => g.nodes.flatMap((n) => n.in.flatMap((x, i) => (isWire(x) ? [{ id: `${n.id}:${i}`, source: x.from, target: n.id, sourceHandle: x.port ?? "out", targetHandle: "in:" + i }] : [])));
/** What runs once for each item, drawn as one region. */
export const loopsOf = (g: Graph, cx: Context): Scope[] => g.nodes.filter((n) => n.kind === "each").map((n) => ({ id: n.id, members: insideOf(g, n.id), label: "For each " + (typeOf(g, { from: n.id }, cx).type === "any" ? "item" : typeName(typeOf(g, { from: n.id }, cx).type, cx.names).toLowerCase()) })).filter((s) => s.members.size);

/** The words a written value can be, when what it's compared with has a list of them. */
export function choicesFor(g: Graph, n: GraphNode, port: number, cx: Context): string[] | undefined {
  return n.kind === "else" && port ? typeOf(g, n.in[0], cx).choices : undefined;
}
