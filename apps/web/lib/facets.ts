import type { Diagram } from "@wanderlust/contracts/diagram";

/** The parts of a node on the domain canvas that can be shown or hidden: everything but its name and what it's a kind of. */
export const FACETS = { Fields: "Fields", Relationships: "Relationships", Grants: "Granted Actions", Publishes: "Publishes", Handles: "Handles", Commands: "Commands", Starts: "Starts with", Map: "On a map", Values: "Values" } as const;
export type Facet = keyof typeof FACETS;
export const everyFacet = Object.keys(FACETS) as Facet[];

/** Those some node of this diagram has a place for. */
export function facetsOf(cards: Diagram["cards"]): Facet[] {
  const entities = cards.filter((c) => c.kind === "entity"), enums = cards.some((c) => c.kind === "enum");
  return everyFacet.filter((f) => (f === "Values" ? enums : f === "Starts" ? entities.some((c) => c.rows.some((r) => r.group === "Fields" || r.group === "Attributes")) : entities.length > 0));
}

/** What's hidden once this one is shown or hidden: nothing when all it offers shows, everything when none does. */
export function toggled(hidden: readonly Facet[], f: Facet, offered: readonly Facet[]): Facet[] {
  const next = hidden.includes(f) ? hidden.filter((x) => x !== f) : [...hidden, f], left = offered.filter((x) => next.includes(x));
  return !left.length ? [] : left.length === offered.length ? [...everyFacet] : next;
}

/** The wires to draw: each goes with the part it comes from, an event's with either of its ends. What an entity is a kind of always shows, and so does everything of the chosen one, which nothing is hidden on. */
export function wiresShown<W extends { source: string; target?: string; sourceHandle?: string | null }>(cards: Diagram["cards"], wires: readonly W[], hidden: readonly Facet[], chosen?: string): W[] {
  if (!hidden.length) return [...wires];
  const groups = new Map(cards.flatMap((c) => c.rows.map((r) => [c.id + " " + r.id, r.group as string])));
  return wires.filter((w) => {
    const group = groups.get(w.source + " " + w.sourceHandle);
    if (w.source === chosen || (group === "Publishes" && w.target === chosen)) return true;
    return group === "Publishes" ? !hidden.includes("Publishes") || !hidden.includes("Handles") : !hidden.includes((group === "Attributes" ? "Fields" : group) as Facet);
  });
}

const key = (systemId: string) => "wanderlust:studio:hidden:v1:" + systemId;
/** What's hidden is this browser's, not the system's. */
export function readHidden(systemId: string): Facet[] {
  try {
    const was: unknown = JSON.parse(localStorage.getItem(key(systemId)) ?? "[]");
    return Array.isArray(was) ? everyFacet.filter((f) => was.includes(f)) : [];
  } catch {
    return [];
  }
}
export function writeHidden(systemId: string, hidden: readonly Facet[]) {
  try {
    if (hidden.length) localStorage.setItem(key(systemId), JSON.stringify(hidden));
    else localStorage.removeItem(key(systemId));
  } catch {
    // Storage may be disabled or full. The filter works without it.
  }
}
