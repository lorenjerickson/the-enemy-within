/** How a system keeps what it comes with (library.ts): drawn by the rows of its fields, and read by their keys. */
import { fieldsOf } from "./kinds.ts";

type Value = string | number | boolean | (string | number)[];
/** One as it's drawn: `values` by the row of each field, or by that and one of a map's keys (`row/key`). */
export type Drawn = { id: string; is: string; values: Record<string, Value> };
export type Sound = { id: string; name: string; contentType: string };
export type Library = { things: Drawn[]; media: Sound[] };
export type Kept = { things: { id: string; is: string; values: Record<string, unknown> }[]; media: Sound[] };
type System = { kinds?: Record<string, { name?: string; kindOf?: string; fields?: Record<string, { type: string; row?: string }> }>; library?: Kept };
type Card = { id: string; list?: string; rows: { id: string; name: string }[] };

/** What the library has by the keys its fields are read by. A field that's gone from the system isn't kept. */
export function keptLibrary(bundle: object, library: Library, cards: Card[]): Kept {
  const b = bundle as System & { lists?: Record<string, { values?: unknown[] }> }, rows = new Map(cards.flatMap((c) => c.rows.map((r) => [r.id, { c, r }] as const)));
  /** An enum's value is its row on the drawing, and its word in the system's list. */
  const word = (v: unknown) => { const at = typeof v === "string" ? rows.get(v) : undefined, all = at?.c.list ? b.lists?.[at.c.list]?.values : undefined; return at && all ? all.map(String).find((x) => x.toLowerCase() === at.r.name.trim().toLowerCase()) : undefined; };
  const things = library.things.map((t) => {
    const values: Record<string, unknown> = {}, fields = Object.entries(fieldsOf(b.kinds ?? {}, t.is));
    for (const [at, v] of Object.entries(t.values)) {
      const [key, f] = fields.find(([, f]) => f.row === at || at.startsWith(f.row + "/")) ?? [];
      if (!key || !f) continue;
      if (at === f.row) values[key] = b.lists?.[f.type] ? word(v) ?? null : v;
      else { const under = word(at.slice(f.row!.length + 1)); if (under !== undefined) values[key] = { ...(values[key] as object | undefined), [under]: v }; }
    }
    return { id: t.id, is: t.is, values };
  });
  return { things, media: library.media };
}
