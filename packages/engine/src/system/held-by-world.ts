/**
 * What a world holds: the system's World entity says, by the fields drawn on it that are lists of the designer's own
 * entities. A GM makes one from what its entity starts as and fills in its fields. Each is kept by the keys its fields are
 * read by, so a field can be renamed; what no longer fits the system isn't used.
 */
import { isDice } from "../dice.ts";
import { fieldsOf, lineage } from "./kinds.ts";
import { callIt } from "./live.ts";
import { eachOf, mapOf, oneOf } from "./maps.ts";
import { startsAs, type Thing } from "./on-the-map.ts";
import { asWords, nice } from "./phrases.ts";
import { builtIn, isBuiltIn } from "./platform.ts";

type Plain = string | number | boolean;
/** What's in a field: one value, a list of them, one under each key, or nothing. */
export type Filled = Plain | null | (Plain | null)[] | { [key: string]: Plain | null };
/** A field to fill in. `many`: a list of them; `keys`: one for each of these; `type` null: it holds something that can't be filled in here. */
export type Blank = { key: string; label: string; type: "number" | "text" | "yes-no" | "dice" | "choice" | null; choices: string[]; many: boolean; keys: string[] | null; starts: Filled; holds: string };
/** One of World's lists, and the entities that can go in it. */
export type WorldList = { key: string; label: string; can: { id: string; name: string }[] };
/** One of the things in it, as it's kept. */
export type Held = { id: string; in: string; is: string; values: Record<string, unknown> };

type System = { kinds?: Record<string, { name?: string; kindOf?: string; drawn?: boolean; fields?: Record<string, { type: string; name?: string }> }>; lists?: Record<string, { name?: string; values?: unknown }>; diagram?: { cards: { id: string; app?: string }[] } };
const TYPES: Record<string, Blank["type"]> = { int: "number", text: "text", bool: "yes-no", diceFormula: "dice" };
const called = (f: { name?: string }, key: string) => nice(f.name?.trim() || asWords(key));

/** The lists World has of the designer's own entities, in the order they're drawn. */
export function worldLists(bundle: object): WorldList[] {
  const b = bundle as System, kinds = b.kinds ?? {}, world = builtIn(b.diagram, "world")?.id;
  const app = new Set((b.diagram?.cards ?? []).filter(isBuiltIn).map((c) => c.id));
  if (!world || !kinds[world]) return [];
  return Object.entries(fieldsOf(kinds, world)).flatMap(([key, f]) => {
    const each = eachOf(f.type), of = each === undefined ? [] : (oneOf(each) ?? [each]).filter((id) => kinds[id] && !app.has(id));
    const can = [...new Set([...of, ...Object.keys(kinds).filter((k) => lineage((x) => kinds[x]?.kindOf, k).some((x) => of.includes(x)))])];
    return can.length ? [{ key, label: called(f, key), can: can.map((id) => ({ id, name: kinds[id]!.name ?? id })) }] : [];
  });
}

/** What there is to fill in for one of these, each with what it starts as. */
export function blanksOf(bundle: object, entity: string): Blank[] {
  const b = bundle as System, kinds = b.kinds ?? {}, starts = startsAs(bundle, entity);
  const values = (id: string) => { const v = b.lists?.[id]?.values; return Array.isArray(v) ? v.map(String) : undefined; };
  const word = (t: string): string => (oneOf(t) ?? [t]).map((x) => kinds[x]?.name ?? b.lists?.[x]?.name ?? ({ position: "Position", condition: "Condition" } as Record<string, string>)[x] ?? "something").join(" or ");
  return Object.entries(fieldsOf(kinds, entity)).map(([key, f]) => {
    const map = mapOf(f.type), each = eachOf(f.type), one = map?.value ?? each ?? f.type, choices = values(one), keys = map ? values(map.key) : undefined;
    const type = map && !keys ? null : choices ? "choice" : TYPES[one] ?? null;
    const blank: Blank = { key, label: called(f, key), type, choices: choices ?? [], many: each !== undefined, keys: keys ?? null, starts: null, holds: type ? "" : word(one) };
    return { ...blank, starts: type && !problemOf(blank, starts[key]) ? (starts[key] as Filled) ?? null : null };
  });
}

const says: Record<NonNullable<Blank["type"]>, string> = { number: "a number", text: "text", "yes-no": "yes or no", dice: "a dice formula, like 2d6 + 1", choice: "one of its choices" };
/** Why a field can't have this, if it can't. */
function problemOf(b: Blank, v: unknown): string | undefined {
  if (v == null) return undefined;
  if (!b.type) return `${b.label} can't be filled in here yet.`;
  const fits = (x: unknown) => (b.type === "number" ? Number.isFinite(x) : b.type === "yes-no" ? typeof x === "boolean" : b.type === "dice" ? isDice(x) : typeof x === "string" && (b.type === "text" || b.choices.includes(x)));
  const bad = (where: string) => `${where} has to be ${says[b.type!]}.`;
  if (b.keys) {
    if (typeof v !== "object" || Array.isArray(v)) return `${b.label} has to have a value for each.`;
    const wrong = Object.entries(v).find(([k, x]) => !b.keys!.includes(k) || (x !== null && !fits(x)));
    return wrong && (b.keys.includes(wrong[0]) ? bad(`${b.label}, ${nice(asWords(wrong[0]))},`) : `${b.label} has nothing called ${wrong[0]}.`);
  }
  if (b.many) return !Array.isArray(v) ? `${b.label} has to be a list.` : v.every((x) => fits(x)) ? undefined : bad(`Each of ${b.label}`);
  return fits(v) ? undefined : bad(b.label);
}
/** Why these can't be kept for one of this entity, if they can't. */
export function cantFill(bundle: object, entity: string, values: Record<string, unknown>): string | undefined {
  const blanks = blanksOf(bundle, entity);
  for (const [key, v] of Object.entries(values)) {
    const b = blanks.find((x) => x.key === key), bad = b ? problemOf(b, v) : `There's no field called ${key} to fill in.`;
    if (bad) return bad;
  }
  return undefined;
}
/** What each field to fill in has now: what was kept, or what it starts as when nothing was or it no longer fits. */
export const filledIn = (bundle: object, entity: string, kept: Record<string, unknown>): Record<string, Filled> =>
  Object.fromEntries(blanksOf(bundle, entity).filter((b) => b.type).map((b) => [b.key, b.key in kept && !problemOf(b, kept[b.key]) ? (kept[b.key] as Filled) : b.starts]));

/** One as the rules get it: what its entity starts as, with what was filled in. */
export function heldThing(bundle: object, h: Held): Thing {
  const thing: Thing = { ...startsAs(bundle, h.is), $is: h.is };
  for (const [k, v] of Object.entries(filledIn(bundle, h.is, h.values))) {
    if (v === null) delete thing[k];
    else thing[k] = Array.isArray(v) ? v.filter((x) => x !== null) : typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null)) : v;
  }
  return thing;
}
/** Those the system still has a place for, by the list each is in. */
export const inLists = <H extends Held>(bundle: object, held: H[]): { list: WorldList; things: { held: H; name: string }[] }[] =>
  worldLists(bundle).map((list) => ({ list, things: held.filter((h) => h.in === list.key && list.can.some((c) => c.id === h.is)).map((h) => ({ held: h, name: callIt(bundle, heldThing(bundle, h)) })) }));
