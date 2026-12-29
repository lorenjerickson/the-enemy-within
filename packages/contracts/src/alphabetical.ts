/** Things as a list shows them: by name (Loren, 2026-12-29). What has an order of its own, like an enum's values, turns or versions, keeps it. */
export const alphabetical = <T>(xs: Iterable<T>, name: (x: T) => string): T[] => [...xs].sort((a, b) => name(a).localeCompare(name(b)));
/** The same for things with a name. */
export const byName = <T extends { name: string }>(xs: Iterable<T>): T[] => alphabetical(xs, (x) => x.name);
