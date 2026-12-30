/**
 * The condition a thing's own field holds: one of the system's, or one drawn for that thing alone, and what each of its
 * inputs is given. A rule that reads the field gets its answer at that moment.
 */
import type { Bundle } from "./interpreter.ts";
import { conditionsOf, find, gatherConditions, withCondition } from "./conditions.ts";

export type Draft = Parameters<typeof withCondition>[1];
export type Input = { id: string; name: string; type: string };
type Plain = string | number | boolean | null;
/** As it's kept. `with`: what each input is given: a value, the id of one of World's things, or `self` for the one that has it. */
export type HeldCondition = ({ condition: string } | { drawn: Draft }) & { with: Record<string, Plain> };
/** As the rules have it: the condition's formula, or the words of one that's only here, and the very things it's given. `$app` is one of the app's own, by which, until it's there. */
export type Asked = { $asks: string; $expr?: string; $name: string; with: Record<string, unknown> };
/** What gives an input that thing itself. */
export const SELF = "self";
export const isCondition = (v: unknown): v is HeldCondition => !!v && typeof v === "object" && !Array.isArray(v) && ("condition" in v ? typeof v.condition === "string" : "drawn" in v && !!v.drawn && typeof v.drawn === "object") && "with" in v && !!v.with && typeof v.with === "object";

type Known = { fn: string; name: string; inputs: Input[]; expr?: string };
const read = new WeakMap<object, Map<string, Known | { problem: string }>>();
/** What there is to know of a condition that's held, or why it isn't one now. */
export function known(bundle: object, c: HeldCondition): Known | { problem: string } {
  const all = read.get(bundle) ?? new Map<string, Known | { problem: string }>(), key = "condition" in c ? c.condition : JSON.stringify(c.drawn);
  read.set(bundle, all);
  if (!all.has(key)) all.set(key, look(bundle as Bundle, c));
  return all.get(key)!;
}
function look(b: Bundle, c: HeldCondition): Known | { problem: string } {
  if ("condition" in c) {
    const is = systemConditions(b).find((x) => x.id === c.condition);
    return is ? { fn: is.id, name: is.name, inputs: is.inputs } : { problem: "The system doesn’t have that condition any more." };
  }
  if (!c.drawn.name.trim()) return { problem: "Give the condition a name." };
  const with_ = gatherConditions(b), others = new Set(conditionsOf(with_).map((x) => x.name.toLowerCase()));
  // It's this thing's own, so it can be called what one of the system's is.
  const name = others.has(c.drawn.name.trim().toLowerCase()) ? c.drawn.name.trim() + " (here)" : c.drawn.name.trim(), made = withCondition(with_, { ...c.drawn, name, examples: [] });
  if (!made.ok) return { problem: made.problems[0] ?? "This can’t be a condition yet." };
  const sig = find(made.bundle, made.id)!;
  return { fn: made.id, name: c.drawn.name.trim(), inputs: c.drawn.inputs, expr: (made.bundle.formulas as Record<string, { expr: string }>)[sig]!.expr };
}
const listed = new WeakMap<object, { id: string; name: string; inputs: Input[] }[]>();
/** The system's own conditions, by name. */
export function systemConditions(bundle: object): { id: string; name: string; inputs: Input[] }[] {
  if (!listed.has(bundle)) listed.set(bundle, conditionsOf(gatherConditions(bundle as Bundle)).map((c) => ({ id: c.id, name: c.name, inputs: c.inputs.map(({ id, name, type }) => ({ id, name, type })) })).sort((a, b) => a.name.localeCompare(b.name)));
  return listed.get(bundle)!;
}
/** What it asks about that's one of the app's own, once that's there. */
export function giveApp(things: object[], app: Record<string, object | undefined>): void {
  for (const t of things) for (const v of Object.values(t)) {
    const given = v && typeof v === "object" && "$asks" in v ? (v as Asked).with : undefined;
    for (const [k, x] of Object.entries(given ?? {})) { const is = x && typeof x === "object" && "$app" in x ? app[String((x as { $app: string }).$app)] : undefined; if (is) given![k] = is; }
  }
}
