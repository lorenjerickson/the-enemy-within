/**
 * An entity can be a kind of one other: it has everything that one has, with its own beside it, and goes wherever that
 * one is taken. Only its own are kept with it; this adds up the rest.
 */
import { forRules, isShape } from "./area.ts";

type Kinds<F> = Record<string, { kindOf?: string; fields?: Record<string, F> } | undefined>;

/** An entity and what it's a kind of, nearest first. */
export function lineage(of: (id: string) => string | undefined, id: string): string[] {
  const out: string[] = [];
  for (let at: string | undefined = id; at && !out.includes(at); at = of(at)) out.push(at);
  return out;
}
/** Everything an entity has: what it gets from its parents, then its own. */
export const fieldsOf = <F>(kinds: Kinds<F>, id: string): Record<string, F> =>
  Object.assign({}, ...lineage((k) => kinds[k]?.kindOf, id).reverse().map((k) => kinds[k]?.fields ?? {}));

/** Where something on a map is, as everything that reads an entity's fields finds it: the platform says, and nothing changes it. */
export const POSITION = "position";
/** What a Read property on a rule has as its field when that's what it reads, which no row of an entity's says. */
export const PLACE = "$position";
/** Whether an entity itself is said to be able to be on a map; one drawn before that was asked is when it `stands` for something there. */
export const canBeOnMap = (k: { onMap?: boolean; stands?: string } | undefined): boolean => k?.onMap ?? !!k?.stands;
/** Whether an entity, or one it's a kind of, can be on a map, so that the platform says where it is. A field of that name is its own. */
export const onMap = (kinds: Record<string, { kindOf?: string; onMap?: boolean; stands?: string; fields?: Record<string, unknown> } | undefined>, id: string): boolean =>
  lineage((k) => kinds[k]?.kindOf, id).some((k) => canBeOnMap(kinds[k])) && !(POSITION in fieldsOf(kinds, id));

/** Whether an entity is on a map as a token or an area: it's said to be one, or something it's a kind of is, or a kind of it. */
export const onAMap = (kinds: Record<string, { kindOf?: string; onMap?: boolean; stands?: string } | undefined>, id: string): boolean => {
  const up = (k: string) => lineage((x) => kinds[x]?.kindOf, k);
  return Object.keys(kinds).some((k) => canBeOnMap(kinds[k]) && (up(k).includes(id) || up(id).includes(k)));
};

/** The one entity that can be on a map, what's a kind of it aside, in a system that never said which of a run's tokens its entities are. */
export const onlyOnMap = (kinds: Record<string, { kindOf?: string; onMap?: boolean; stands?: string } | undefined>): string | undefined => {
  const can = Object.keys(kinds).filter((k) => canBeOnMap(kinds[k])), top = can.filter((id) => lineage((k) => kinds[k]?.kindOf, id).slice(1).every((k) => !can.includes(k)));
  return top.length === 1 && !Object.values(kinds).some((k) => k?.stands) ? top[0] : undefined;
};

type Starting = Record<string, { name?: string; kindOf?: string; values?: Record<string, unknown> } | undefined>;
/** What something starts with: one made anew of an entity, or the very one the system comes with (library.ts), and what that says. */
const one = (v: unknown): boolean => !!entry(v) && ("$start" in (v as object) || "$thing" in (v as object));
const entry = (v: unknown): { $start?: string; $thing?: string; has?: object } | undefined => (v && typeof v === "object" ? v : undefined);
/** What an entity's values say before any is made a thing: what it gets from its parents, then its own; a map's by its keys. */
export function startingWith(kinds: Starting, id: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of lineage((x) => kinds[x]?.kindOf, id).reverse()) for (const [f, v] of Object.entries(kinds[k]?.values ?? {}))
    out[f] = entry(v) && !one(v) ? { ...(out[f] as object | undefined), ...(v as object) } : v;
  return out;
}
const startsOf = (kinds: Starting, id: string) => Object.values(startingWith(kinds, id)).flatMap((v) => (one(v) ? [v] : entry(v) ? Object.values(v as object) : [])).flatMap((v) => entry(v)?.$start ?? []);
/** Whether something it starts with starts, sooner or later, with one of it again. */
export function startsInside(kinds: Starting, id: string): boolean {
  const seen = new Set<string>(), next = startsOf(kinds, id);
  for (const k of next) { if (lineage((x) => kinds[x]?.kindOf, k).includes(id) || k === id) return true; if (!seen.has(k)) { seen.add(k); next.push(...startsOf(kinds, k)); } }
  return false;
}
/** The values an entity starts with, with a thing of its own for each entity among them. */
export function starting(kinds: Starting, id: string, above: string[] = []): Record<string, unknown> {
  const made = (v: unknown) => { const of = entry(v)?.$start; if (entry(v)?.$thing) return { $thing: entry(v)!.$thing, ...entry(v)!.has }; return of === undefined ? v : above.includes(of) || !kinds[of] ? undefined : { $is: of, name: kinds[of]!.name ?? of, ...starting(kinds, of, [...above, id]) }; };
  const fields = fieldsOf(kinds as never, id) as Record<string, { type?: string }>;
  return Object.fromEntries(Object.entries(startingWith(kinds, id)).filter(([f, v]) => fields[f]?.type !== "area" || isShape((v as { shape?: unknown }).shape)).map(([f, v]) => [f, fields[f]?.type === "area" ? forRules(v) : fields[f]?.type?.endsWith("[]") && entry(v) ? Object.entries(v as object).sort(([a], [b]) => Number(a) - Number(b)).flatMap(([, x]) => { const is = made(x); return is === undefined ? [] : [is]; }) : entry(v) && !one(v) ? Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, made(x)])) : made(v)]));
}
