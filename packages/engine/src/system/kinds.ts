/**
 * An entity can be a kind of one other: it has everything that one has, with its own beside it, and goes wherever that
 * one is taken. Only its own are kept with it; this adds up the rest.
 */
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
/** Whether an entity, or one it's a kind of, is a token, so that the platform says where it is. A field of that name is its own. */
export const onMap = (kinds: Record<string, { kindOf?: string; stands?: string; fields?: Record<string, unknown> } | undefined>, id: string): boolean =>
  lineage((k) => kinds[k]?.kindOf, id).some((k) => kinds[k]?.stands) && !(POSITION in fieldsOf(kinds, id));
