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
