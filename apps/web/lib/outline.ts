import { alphabetical } from "@wanderlust/contracts";
/** What the outline needs of a canvas: its nodes, and its connections in the direction they're drawn. */
export type OutlineNode = { id: string; title: string; detail?: string };
export type OutlineLink = { source: string; target: string; label?: string };
/** One line of the tree. A node reached by several ways has a line for each, told apart by the way there. */
export type OutlineRow = OutlineNode & { key: string; parent?: string; depth: number; via: string; repeats: boolean; open?: boolean };

/** More lines than this and the tree starts folded, so many paths through one diagram can't swamp the panel. */
export const FULL = 300;

export function outlineOf(nodes: OutlineNode[], links: OutlineLink[]) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const children = new Map(nodes.map((n) => [n.id, new Map<string, string[]>()]));
  for (const { source, target, label } of links) {
    const of = children.get(source);
    if (!of || !byId.has(target)) continue;
    const via = of.get(target) ?? [];
    if (label && !via.includes(label)) via.push(label);
    of.set(target, via);
  }
  const reach = new Map(nodes.map((n) => {
    const seen = new Set([n.id]);
    for (const id of seen) for (const next of children.get(id)!.keys()) seen.add(next);
    return [n.id, seen];
  }));
  // A root is what nothing leads into, or the first of a loop that nothing outside it leads into.
  const roots = nodes.filter((n, i) => nodes.every((o, j) => !reach.get(o.id)!.has(n.id) || (reach.get(n.id)!.has(o.id) && i <= j)));

  /** The lines to show. `folds` holds the ones opened or closed by hand; the rest follow `open`. */
  function walk(query: string, folds: ReadonlyMap<string, boolean>, open: boolean, limit: number) {
    const q = query.trim().toLowerCase(), found = new Set(nodes.filter((n) => (n.title + " " + (n.detail ?? "")).toLowerCase().includes(q)).map((n) => n.id));
    // A search keeps the way down to each match.
    const kept = (id: string) => !q || [...reach.get(id)!].some((r) => found.has(r));
    const keep = new Set(nodes.map((n) => n.id).filter(kept)), rows: OutlineRow[] = [];
    let more = false;
    (function visit(ids: [string, string[]][], depth: number, above: string[], parent?: string) {
      for (const [id, via] of alphabetical(ids, ([x]) => byId.get(x)!.title)) {
        if (!keep.has(id)) continue;
        if (rows.length >= limit) { more = true; return; }
        const key = (parent ?? "") + "/" + id, repeats = above.includes(id), below = [...children.get(id)!].filter(([c]) => keep.has(c));
        const unfolded = repeats || !below.length ? undefined : folds.get(key) ?? (open || !!q);
        rows.push({ ...byId.get(id)!, key, parent, depth, via: via.join(", "), repeats, open: unfolded });
        if (unfolded) visit(below, depth + 1, [...above, id], key);
      }
    })(roots.map((n) => [n.id, []]), 0, []);
    return { rows, more };
  }
  const small = !walk("", new Map(), true, FULL).more;
  return (query: string, folds: ReadonlyMap<string, boolean>) => walk(query, folds, small, query.trim() ? FULL : Infinity);
}
