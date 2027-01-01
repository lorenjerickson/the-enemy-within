/**
 * Templates: an entity whose things are copied when they're chosen, so that whatever has one has its own. A copy is made
 * with everything that's in the template then, and nothing done to the template later changes it.
 */
import { type Held, blanksOf, filledIn, goesWith, hasIn, inNone, picksIn } from "./held-by-world.ts";
import { lineage } from "./kinds.ts";

type System = { kinds?: Record<string, { kindOf?: string; template?: boolean } | undefined> };
/** Whether an entity is a template: as it says itself, or else as the nearest one it's a kind of that says. */
export const isTemplate = (bundle: object, entity: string): boolean => { const kinds = (bundle as System).kinds ?? {}; return lineage((k) => kinds[k]?.kindOf, entity).map((k) => kinds[k]?.template).find((t) => t !== undefined) ?? false; };

/** One to make, under a name to be told by until it has an id: `from` is what it's a copy of. */
export type Copy = { id: string; from: string; is: string; values: Record<string, unknown> };
/** The same values, with another thing at one place in a field, or nothing there. */
function put(values: Record<string, unknown>, p: { key: string; at: string | null; asks?: true }, id: string | null): Record<string, unknown> {
  const was = values[p.key] as Record<string, unknown>;
  if (p.at === null) return { ...values, [p.key]: id };
  if (p.asks) return { ...values, [p.key]: { ...was, with: { ...(was.with as object), [p.at]: id } } };
  return { ...values, [p.key]: Array.isArray(was) ? was.map((x, i) => (String(i) === p.at ? id : x)) : { ...was, [p.at]: id } };
}
/** The same values with what's picked in them called by other ids. */
export const renamed = (bundle: object, is: string, values: Record<string, unknown>, ids: Map<string, string>): Record<string, unknown> =>
  picksIn(bundle, is, values).reduce((v, p) => (ids.has(p.id) ? put(v, p, ids.get(p.id)!) : v), values);

/**
 * What there is to do before a thing is kept: the copies to make, in the order to make them, and its values with those
 * in them. A template is copied unless it's already this thing's own: in none of World's lists, and no other thing's.
 */
export function copiesFor(bundle: object, held: Held[], h: Held): { values: Record<string, unknown>; copies: Copy[] } {
  const by = new Map(held.map((x) => [x.id, x])), loose = new Set(inNone(bundle, held).map((x) => x.id)), copies: Copy[] = [];
  const others = new Set(held.filter((x) => x.id !== h.id).flatMap((x) => hasIn(bundle, x.is, x.values).filter((p) => !p.asks).map((p) => p.id)));
  let values = h.values;
  const mine = new Set<string>();
  for (const p of hasIn(bundle, h.is, h.values)) {
    const t = by.get(p.id);
    if (p.asks || !t || !isTemplate(bundle, t.is)) continue; // what a condition is asked about is that very thing
    if (loose.has(t.id) && !others.has(t.id) && !mine.has(t.id)) { mine.add(t.id); continue; }
    values = put(values, p, copy(t));
  }
  return { values, copies };

  /** Copies one with the templates it has, and whatever else is only in it. */
  function copy(root: Held): string {
    const inside = new Set(goesWith(bundle, held, root.id)), done = new Map<string, string | null>();
    const make = (t: Held): string => {
      done.set(t.id, null); // one that has itself, in the end, has nothing there
      let v: Record<string, unknown> = filledIn(bundle, t.is, t.values, held);
      const picks = picksIn(bundle, t.is, v), has = new Set(hasIn(bundle, t.is, v).map((p) => p.key));
      for (const p of [...picks.filter((x) => !x.asks), ...picks.filter((x) => x.asks)]) {
        const u = by.get(p.id);
        if (u && (done.has(u.id) || (!p.asks && (inside.has(u.id) || (isTemplate(bundle, u.is) && has.has(p.key)))))) v = put(v, p, done.has(u.id) ? done.get(u.id)! : make(u));
      }
      const id = `copy:${copies.length}`;
      copies.push({ id, from: t.id, is: t.is, values: v });
      done.set(t.id, id);
      return id;
    };
    return make(root);
  }
}
/** What goes once a thing is kept as it is now: the copies it had, or what was placed on it, it granted or carried, or set it off or gave it away, that it hasn't any more, and all that's only in them. */
export function leftBy(bundle: object, held: Held[], was: Held, now: Held): string[] {
  const after = [...held.filter((x) => x.id !== now.id), now], loose = new Set(inNone(bundle, after).map((x) => x.id)), has = new Set(after.flatMap((x) => hasIn(bundle, x.is, x.values).filter((p) => !p.asks).map((p) => p.id))), by = new Map(after.map((x) => [x.id, x]));
  const placed = new Set(blanksOf(bundle, was.is).filter((b) => b.place === "placed" || ["grants", "trigger", "discoveries", "cues"].includes(b.find ?? "")).map((b) => b.key));
  return [...new Set(hasIn(bundle, was.is, was.values).filter((p) => !p.asks && !has.has(p.id) && loose.has(p.id) && (placed.has(p.key) || isTemplate(bundle, by.get(p.id)!.is))).flatMap((p) => goesWith(bundle, after, p.id)))];
}
