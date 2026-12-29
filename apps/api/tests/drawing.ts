/** Drawing a system by its parts, saving it, and sending the engine an event: for the tests of drawn rules. */
import assert from "node:assert/strict";
import { usingDice } from "@wanderlust/engine/dice";
import { eventWords, fold } from "@wanderlust/engine/system/designer";
import { loadSystem } from "@wanderlust/engine/system/interpreter";
import type { Values } from "../src/deps.ts";
import { setUp } from "./helpers.ts";

export type Row = { id: string; [k: string]: unknown };
export type Drawn = { id: string; name: string; kind: string; rows: Row[]; [k: string]: unknown };
export const at = { position: { x: 0, y: 0 } };
export const entity = (id: string, name: string, rows: Row[] = [], more: object = {}): Drawn => ({ id, name, kind: "entity", ...at, rows, ...more });
export const field = (id: string, name: string, type: string, fieldType: object): Row => ({ id, group: "Fields", name, type, fieldType });
export const plain = (id: string, name: string, type = "Number") => field(id, name, type, { kind: "primitive", name: type });
export const link = (id: string, name: string, ref: string, type: string): Row => ({ id, group: "Relationships", name, ref, type });
export const event = (id: string, name: string, type: string, comes?: "declared" | "moved" | "second" | "completes" | "enters" | "leaves" | "inside" | "used" | "unused" | "encounter", lasts?: string): Row => ({ id, group: "Publishes", name, type, ...(comes ? { comes } : {}), ...(lasts ? { lasts } : {}) });
/** An action an entity grants. */
export const grants = (id: string, ref: string, name: string): Row => ({ id, group: "Grants", name, ref, type: name });
export const handles = (id: string, name: string, ref: string, of: string): Row => ({ id, group: "Handles", name, type: "", ref, event: of });
const port = (group: string) => (id: string, name: string, type: string, more: object = {}): Row => ({ id, group, name, type, ...more });
export const inp = port("Inputs"), out = port("Outputs");
export const step = (id: string, operation: string, rows: Row[], more: object = {}): Drawn => ({ id, name: operation, kind: "step", operation, ...at, rows, ...more });
export const handler = (id: string, rule: string, carries: [string, string][]) => step(id, "Handler", [inp(id + ".event", "event", "Event"), out(id + ".publisher", "publisher", "X"), out(id + ".self", "self", "X"), ...carries.map(([n, t]) => out(`${id}.${n}`, n, t)), out(id + ".triggered", "triggered", "Signal")], { rule });
/** One that isn't told who it's for: it goes for each of `self`. */
export const eachOwn = (id: string, rule: string, self: string, carries: [string, string][] = []) => { const h = handler(id, rule, carries); return { ...h, rows: h.rows.map((r) => (r.name === "self" ? { ...r, type: self } : r)) }; };
export const read = (id: string, from: string, ...props: [string, string, object][]) => step(id, "Read property", [inp(id + ".source", "source", from), ...props.map(([n, t, property]) => out(`${id}.${n}`, n, t, { property }))]);
export const publish = (id: string, of: string, ev: string, carries: [string, string][]) => step(id, "Publish event", [inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), ...carries.map(([n, t]) => inp(`${id}.${n}`, n, t)), out(id + ".published", "published", "Signal")], { publish: { entity: of, event: ev } });
export const change = (id: string, mutation: { type: string; [k: string]: unknown }) => step(id, "Change value", [inp(id + ".target", "target", "Any"), inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), inp(id + ".value", "value", mutation.type), out(id + ".changed", "changed", "Signal")], { action: "write", mutation });
/** Changes a field that holds something, a map's entry (`key`) or a list. */
export const holds = (id: string, m: { owner: string; field: string; type: string; way: "becomes" | "nothing" | "gain" | "lose" }, of: string, key?: string) => step(id, "Change value", [inp(id + ".target", "target", "Any"), inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), ...(m.way === "nothing" ? [] : [inp(id + ".value", "value", of)]), ...(key ? [inp(id + ".for", "for", key)] : []), out(id + ".changed", "changed", "Signal")], { action: "write", mutation: { ...m, held: true } });
export const roll = (id: string) => step(id, "Roll dice", [inp(id + ".count", "count", "Number"), inp(id + ".sides", "sides", "Number"), out(id + ".total", "total", "Number")]);
/** Several dice and a number, as one value. */
/** One of the system's formulae, as it's placed on a rule. */
export const tile = (id: string, f: { id: string; name: string; inputs: { name: string; canvas: string }[]; output: { name: string; type: string } }) =>
  step(id, "Formula", [...f.inputs.map((i) => inp(`${id}.${i.name}`, i.name, i.canvas)), out(id + ".result", f.output.name, f.output.type), ...(f.output.type === "Boolean" ? [out(id + ".false", "false", "Boolean")] : [])], { formula: f.id });
export const throwing = (id: string) => step(id, "Roll dice", [inp(id + ".formula", "formula", "Dice formula"), out(id + ".total", "total", "Number")]);
export const total = (id: string, of: string) => step(id, "Total", [inp(id + ".list", "list", "Any[]"), out(id + ".total", "total", of)]);
export const join = (id: string, of: string) => step(id, "Join lists", [inp(id + ".first", "first", "Any[]"), inp(id + ".second", "second", "Any[]"), out(id + ".all", "all", of + "[]")]);
export const isa = (id: string, entity: string, name: string) => step(id, "Is a", [inp(id + ".thing", "thing", "Any"), out(id + ".is", "is", "Boolean"), out(id + ".as", "as", name), out(id + ".false", "false", "Boolean")], { isa: entity });
export const sum = (id: string, math: string) => step(id, "Calculate", [inp(id + ".first", "first", "Number"), inp(id + ".second", "second", "Number"), out(id + ".value", "value", "Number")], { math });
export const number = (id: string, n: number) => step(id, "Constant", [out(id + ".value", "value", "Number")], { number: n });
/** "a.port > b.port", each port known by its step. */
export const wired = (...ws: string[]) => ws.map((w, i) => { const [a, b] = w.split(" > "); return { id: "w" + i, source: a!.split(".")[0], sourceHandle: a, target: b!.split(".")[0], targetHandle: b }; });
export const diagram = (cards: Drawn[], wires: object[] = []) => ({ version: 1, cards, wires });
export const n = (id: string, kind: string, ins: object[], more: object = {}) => ({ id, kind, x: 0, y: 0, in: ins, ...more });

export async function start(values?: Values, stores?: Parameters<typeof setUp>[2], second?: number | null, objects?: Parameters<typeof setUp>[5]) {
  const t = await setUp([], undefined, stores, undefined, undefined, objects, values, second), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  const me = (await ok("/me")).id;
  await ok(`/admin/users/${me}/roles/designer`, undefined, "PUT");
  const s = { t, gm, sys: await ok("/systems", { name: "From nothing" }),
    draw: async (d: unknown) => (s.sys = await ok(`/systems/${s.sys.id}/diagram`, { diagram: d, revision: s.sys.revision }, "PUT")),
    make: async (kind: "condition" | "filter" | "formula", name: string, inputs: object[], nodes: object[]) => { s.sys = await ok(`/systems/${s.sys.id}/${kind}s`, { revision: s.sys.revision, [kind]: { name, examples: [], inputs, graph: { nodes: [n("inputs", "inputs", []), ...nodes] } } }); return s.sys[kind + "s"].at(-1); },
    problems: () => s.sys.drawn.map((d: any) => d.problem?.words ?? null),
    /** Sends one event to the engine with these dice; what followed, in its order. */
    send: async (ev: object, dice: number[] = []) => {
      const bundle = (await t.repos.systems.byId(me as never, s.sys.id))!.bundle as any, sys = loadSystem(bundle, {} as never, { fold: fold as never });
      const run = usingDice(dice, () => sys.handle(ev as never));
      assert.equal(run.rejected, null);
      return { types: run.events.map((e) => bundle.events[e.type]?.phrase ?? e.type), events: run.events as any[], words: run.events.map((e) => eventWords(bundle, e, sys.words)) };
    } };
  return s;
}
/** "who:Creature, target:Creature", as an event says what it carries. */
export const says = (xs: [string, string][]) => xs.map((x) => x.join(":")).join(", ");
/** Lets on what comes after its "yes" only when it is true. */
export const onlyIf = (id: string) => step(id, "Only if", [inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), out(id + ".yes", "yes", "Signal")]);
/** One of the system's conditions, as it's placed on a rule. */
export const asks = (id: string, c: { id: string; inputs: { name: string; canvas: string }[] }) => step(id, "Condition", [...c.inputs.map((i) => inp(`${id}.${i.name}`, i.name, i.canvas)), out(id + ".result", "result", "Boolean"), out(id + ".false", "false", "Boolean")], { condition: c.id });
export const each = (id: string, of: string) => step(id, "For each", [inp(id + ".collection", "collection", "Any[]"), out(id + ".current", "current", of), out(id + ".done", "done", "Signal")], { each: true });
export const collect = (id: string, of: string) => step(id, "Collect", [inp(id + ".each", "each", of), out(id + ".all", "all", of.replace(/(\[\])?$/, "[]"))]);
export const values = (id: string, name: string, ...of: string[]): Drawn => ({ id, name, kind: "enum", position: { x: 0, y: 0 }, rows: of.map((v) => ({ id: id + v, group: "Values", name: v, type: "" })) });
export const mapOf = (id: string, name: string, key: [string, string], value: [string, string], more: object = {}): Row => field(id, name, `Map of ${key[1]} to ${value[1]}`, { kind: "map", key: key[0], value: { kind: "entity", id: value[0] }, ...more });
export const listOf = (id: string, name: string, of: string, words: string): Row => field(id, name, "List of " + words, { kind: "list", of: { kind: "entity", id: of } });
export const where = (id: string) => step(id, "Position of", [inp(id + ".thing", "thing", "Any"), out(id + ".position", "position", "Position")]);
export const apart = (id: string) => step(id, "Feet between", [inp(id + ".from", "from", "Position"), inp(id + ".to", "to", "Position"), out(id + ".feet", "feet", "Number")]);
/** "toward", or "away from", another position. */
export const pointing = (id: string, way: "toward" | "away from") => step(id, way === "toward" ? "Point toward" : "Point away", [inp(id + ".from", "from", "Position"), inp(id + ".other", way, "Position"), inp(id + ".feet", "feet", "Number"), out(id + ".position", "position", "Position")]);
export const askMove = (id: string) => step(id, "Ask to move", [inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), inp(id + ".thing", "thing", "Any"), inp(id + ".to", "to", "Position"), inp(id + ".most", "at most", "Number"), out(id + ".asked", "asked", "Signal")]);
/** Ends the action it's given, or the one whoever it's given is doing. */
export const placed = (id: string) => step(id, "Set Order", [inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), inp(id + ".who", "who", "Any"), inp(id + ".order", "order", "Number"), out(id + ".set", "set", "Signal")]);
export const interrupts = (id: string) => step(id, "Interrupt Action", [inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), inp(id + ".action", "action", "Any"), out(id + ".interrupted", "interrupted", "Signal")]);
/** A value and its cases, each with its own yes or no, and one for none of them. */
export const ifElse = (id: string, type: string, cases: number) => { const all = Array.from({ length: cases }, (_, i) => i + 1); return step(id, "If / else", [inp(id + ".value", "value", type), ...all.map((i) => inp(`${id}.case${i}`, "case " + i, type)), ...all.map((i) => out(`${id}.then${i}`, "then " + i, "Boolean")), out(id + ".else", "else", "Boolean")]); };
/** An enum and the one of its values picked, as `values` draws them. */
export const picked = (id: string, list: string, name: string, value: string): Drawn[] => [
  step(id + "All", "Enum", [out(id + "All.values", "values", "Every value of " + name)], { enum: list }),
  step(id, "Select", [inp(id + ".enum", "enum", "Every value of " + name), out(id + ".value", "value", name)], { pick: list + value })];
/** An If / else whose value is an enum, as `values` draws one: an output for each of its values. */
export const byEnum = (id: string, list: string, name: string, ...of: string[]) => step(id, "If / else", [inp(id + ".value", "value", name), ...of.map((v) => inp(`${id}.is-${v}`, v, name, { pick: list + v })), ...of.map((v) => out(`${id}.${v}`, v, "Boolean")), out(id + ".else", "else", "Boolean")]);

/** Has whoever has "who" make a roll, or the GM. */
export const requests = (id: string, label: string) => step(id, "Request Roll", [inp(id + ".when", "when", "Signal"), inp(id + ".if", "if", "Boolean"), inp(id + ".roll", "roll", "Dice formula"), inp(id + ".who", "who", "Any"), out(id + ".rolled", "rolled", "Signal"), out(id + ".total", "total", "Number")], { rollLabel: label });
