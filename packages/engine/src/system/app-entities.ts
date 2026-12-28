/**
 * The entities every system has because the app has them outside any system: worlds, campaigns, one group's playing of a
 * campaign, and players. A card says which of them it is, so its name is the designer's. The app fills in the fields
 * marked here, so those stay as they are; everything else on the entity is the designer's.
 */
export type AppEntity = "world" | "campaign" | "instance" | "player";
type FieldType = { kind: "primitive"; name: "Text" } | { kind: "entity"; id: string } | { kind: "list"; of: { kind: "entity"; id: string } };
type Row = { id: string; name: string; type: string; group: string; app?: true; fieldType?: unknown };
type Card = { id: string; name: string; kind: string; app?: AppEntity; position: { x: number; y: number }; rows: Row[] };

const PARTS: { is: AppEntity; name: string; fields: [name: string, of: "text" | AppEntity | AppEntity[]][] }[] = [
  { is: "world", name: "World", fields: [["name", "text"], ["owner", "player"]] },
  { is: "campaign", name: "Campaign", fields: [["name", "text"], ["world", "world"]] },
  { is: "instance", name: "Campaign Instance", fields: [["campaign", "campaign"], ["gm", "player"], ["players", ["player"]]] },
  { is: "player", name: "Player", fields: [["name", "text"]] },
];
const plain = (s: string) => s.trim().toLowerCase();

/** The drawing with all of them on it. One the designer already drew under that name is that one. The same drawing when nothing is missing. */
export function withAppEntities<D extends { cards: unknown[] }>(diagram: D): D {
  const before = JSON.stringify(diagram.cards), cards = structuredClone(diagram.cards) as Card[], had = [...cards];
  const top = Math.min(0, ...had.map((c) => c.position.y)) - (had.length ? 420 : 0), left = Math.min(0, ...had.map((c) => c.position.x));
  for (const [i, p] of PARTS.entries()) {
    if (cards.some((c) => c.app === p.is)) continue;
    const mine = cards.find((c) => c.kind === "entity" && !c.app && plain(c.name) === plain(p.name));
    if (mine) mine.app = p.is;
    else cards.push({ id: "app-" + p.is, name: p.name, kind: "entity", app: p.is, position: { x: left + i * 390, y: top }, rows: [] });
  }
  const of = (is: AppEntity) => cards.find((c) => c.app === is)!;
  for (const p of PARTS) {
    const card = of(p.is);
    for (const [name, is] of p.fields) {
      const one = (x: AppEntity) => ({ kind: "entity" as const, id: of(x).id });
      const fieldType: FieldType = is === "text" ? { kind: "primitive", name: "Text" } : Array.isArray(is) ? { kind: "list", of: one(is[0]!) } : one(is);
      const type = is === "text" ? "Text" : Array.isArray(is) ? "List of " + of(is[0]!).name : of(is).name;
      let r = card.rows.find((x) => x.app && x.name === name) ?? card.rows.find((x) => ["Fields", "Attributes", "Relationships"].includes(x.group) && plain(x.name) === name);
      if (!r) card.rows.push((r = { id: `app-${p.is}-${name}`, name, type, group: "Fields" }));
      const { id } = r;
      for (const k of Object.keys(r)) delete (r as Record<string, unknown>)[k];
      Object.assign(r, { id, name, type, group: "Fields", app: true, fieldType });
    }
  }
  return JSON.stringify(cards) === before ? diagram : { ...diagram, cards };
}

/** The app's own words for what an entity of it is, by the field each is read by. */
export const appEntityOf = (b: object, is: AppEntity): string | undefined => (b as { diagram?: { cards: Card[] } }).diagram?.cards.find((c) => c.app === is)?.id;
