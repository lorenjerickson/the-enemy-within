/**
 * The one entity every system has: Platform, where the app and the system meet. It has users, one of them its admin,
 * systems and worlds, and it creates and starts worlds. What a user, a system and a world are is the system's to say: the
 * designer chooses an entity of their own for each. When a world is started, everyone in it is there and its own rules are
 * told it's ready. When a run is played there's one campaign instance, and it's told of each character that joins it.
 */
type Type = { kind: string; id?: string; of?: { kind: string; id?: string } | string[] };
type Row = { id: string; group: string; name: string; type: string; fieldType?: Type; event?: string };
type Card = { id: string; name: string; kind: string; app?: string; kindOf?: string; stands?: string; position: { x: number; y: number }; rows: Row[] };

export const PLATFORM = "platform", WORLD_READY = "platform-worldReady", INSTANCES = "platform-campaignInstances";
/** What the designer says which of their entities is, by the field of Platform's that holds them. */
export const PICKS = [{ field: "platform-users", what: "User" }, { field: "platform-systems", what: "System" }, { field: "platform-worlds", what: "World" }, { field: INSTANCES, what: "Campaign Instance" }] as const;
export type Picking = (typeof PICKS)[number];

const rows = (): Row[] => [
  { id: "platform-users", group: "Fields", name: "users", type: "User[]" }, { id: "platform-admin", group: "Fields", name: "admin", type: "User" },
  { id: "platform-systems", group: "Fields", name: "systems", type: "System[]" }, { id: "platform-worlds", group: "Fields", name: "worlds", type: "World[]" },
  { id: INSTANCES, group: "Fields", name: "campaignInstances", type: "Campaign Instance[]" },
  { id: WORLD_READY, group: "Publishes", name: "worldReady", type: "" },
  { id: "platform-createWorld", group: "Commands", name: "createWorld", type: "system:System, gmUser:User" }, { id: "platform-startWorld", group: "Commands", name: "startWorld", type: "world:World" },
];
/** The drawing with Platform in it. A system that already calls something else Platform keeps that, and this has another name. */
export function withPlatform<D extends { cards: object[] }>(diagram: D): D {
  const cards = diagram.cards as Card[];
  const had = cards.find((c) => c.app === PLATFORM);
  // One from before has what's new put where it goes.
  if (had) return rows().every((r) => had.rows.some((x) => x.id === r.id)) ? diagram : { ...diagram, cards: cards.map((c) => (c === had ? { ...c, rows: rows().map((r) => c.rows.find((x) => x.id === r.id) ?? r) } : c)) };
  const taken = new Set(cards.map((c) => c.name.trim().toLowerCase())), at = cards.filter((c) => c.kind !== "step").map((c) => c.position);
  let name = "Platform";
  for (let i = 2; taken.has(name.toLowerCase()); i++) name = "Platform " + i;
  const position = at.length ? { x: Math.min(...at.map((p) => p.x)) - 405, y: Math.min(...at.map((p) => p.y)) } : { x: 0, y: 0 };
  return { ...diagram, cards: [...cards, { id: PLATFORM, name, kind: "entity", app: PLATFORM, position, rows: rows() }] };
}
/** The entity chosen for one of them, by its card. */
export function picked(diagram: { cards: object[] } | undefined, what: Picking["what"]): string | undefined {
  const cards = (diagram?.cards ?? []) as Card[], t = cards.find((c) => c.app === PLATFORM)?.rows.find((r) => r.id === PICKS.find((p) => p.what === what)!.field)?.fieldType;
  const id = t?.of && !Array.isArray(t.of) ? t.of.id : undefined;
  return cards.some((c) => c.id === id && c.kind === "entity") ? id : undefined;
}
/** An entity's events, its own and those of what it's a kind of. */
export function eventsOf(diagram: { cards: object[] } | undefined, entity: string | undefined): { id: string; name: string; type: string }[] {
  const cards = (diagram?.cards ?? []) as Card[], out: Row[] = [], seen = new Set<string>();
  for (let c = cards.find((x) => x.id === entity); c && !seen.has(c.id); c = cards.find((x) => x.id === c!.kindOf)) { seen.add(c.id); out.push(...c.rows.filter((r) => r.group === "Publishes")); }
  return out;
}
/** The event of the chosen campaign instance's that says a character joined it, when one is chosen. */
export function joinedEvent(diagram: { cards: object[] } | undefined): string | undefined {
  const id = ((diagram?.cards ?? []) as Card[]).find((c) => c.app === PLATFORM)?.rows.find((r) => r.id === INSTANCES)?.event;
  return eventsOf(diagram, picked(diagram, "Campaign Instance")).some((r) => r.id === id) ? id : undefined;
}
