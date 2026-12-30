/**
 * What goes when a thing is removed: whatever lives in it, and in that, unless something that stays has it too. By id, the
 * thing itself first. `has`: for each thing, what it has of those in `loose`, the ones that are in none of World's lists.
 */
export function goes(has: Map<string, Iterable<string>>, loose: Set<string>, id: string): string[] {
  const from = (start: string[], not?: string) => { const seen = new Set(start); for (const x of seen) for (const y of has.get(x) ?? []) if (loose.has(y) && y !== not) seen.add(y); return seen; };
  const under = from([id]), stays = from([...has.keys()].filter((x) => !under.has(x)), id);
  return [...under].filter((x) => x === id || !stays.has(x));
}
