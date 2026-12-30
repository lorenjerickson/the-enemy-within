import type { HeldBlank, HeldList, HeldThing, HeldValue } from "@wanderlust/contracts";
import { type Drawn, areaIn, drawnIn } from "./level-areas";
import type { Shape } from "@wanderlust/engine/system/area";
import { nameIn, picksFor, type Choice } from "./held";

export type Spot = { x: number; y: number };
/** What can be put on a level: one of an entity that has a position or an area, in a field of the level's. `key`: which field of its that is; `area`, the shape it starts as, or "" when that's still to be chosen, and nothing when it's only at a spot. `what`: its one field that says what's there, and what that can be. */
export type Tool = { field: string; is: string; name: string; key: string; area?: Shape | ""; what: { key: string; label: string; choices: Choice[] } | null };
/** Something that's put on it: `at` is null when it has no position, so it isn't on the picture; `area` is all it takes up, when it has one. */
export type Placed = { thing: HeldThing; name: string; key: string; at: Spot | null; area?: Drawn };
export type Board = { id: string; tools: Tool[]; placed: Placed[] };

type Can = HeldList["can"][number];
const spotOf = (v: HeldValue | undefined): Spot | null => { const { x, y } = (v ?? {}) as Partial<Spot>; return typeof v === "object" && typeof x === "number" && typeof y === "number" ? { x, y } : null; };
/** The one field that says what's there, when there's just one that could. Something with an area is there itself. */
export const whatIn = (blanks: HeldBlank[]): HeldBlank | undefined => { const ones = blanks.filter((b) => b.type === "pick" && !b.many && !b.keys); return ones.length === 1 && !blanks.some((b) => b.type === "area") ? ones[0] : undefined; };
/** What's on a level and what can be put there, from everything the world has. */
export function boardOf(lists: HeldList[], can: Can[], level: HeldThing): Board {
  const all = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const))), of = (is: string) => can.find((c) => c.id === is), fields = (of(level.is)?.blanks ?? []).filter((b) => b.place === "placed");
  const spot = (c: Can | undefined) => c?.blanks.find((b) => b.type === "area") ?? c?.blanks.find((b) => b.type === "position");
  const tools = fields.flatMap((b) => b.of.flatMap((is): Tool[] => {
    const c = of(is), position = spot(c), what = c && whatIn(c.blanks), full = !b.many && !b.keys && !!level.values[b.key];
    return !c || !position || b.keys || full ? [] : [{ field: b.key, is, name: c.name, key: position.key, ...(position.type === "area" ? { area: areaIn(position.starts)?.shape ?? ("" as const) } : {}), what: what ? { key: what.key, label: what.label, choices: picksFor(lists, [what])[what.key]! } : null }];
  }));
  const placed = fields.flatMap((b) => { const v = level.values[b.key]; return v && typeof v === "object" ? Object.values(v) : [v]; }).flatMap((id): Placed[] => {
    const thing = all.get(String(id)), position = spot(thing && of(thing.is));
    if (!thing || !position) return [];
    const area = position.type === "area" ? drawnIn(thing.values[position.key]) : null, name = nameIn(lists, thing);
    // It's on this level, so that needn't be said.
    return [{ thing, name: name === `${thing.name} (${level.name})` ? thing.name : name, key: position.key, ...(area ? { area, at: { x: area.x, y: area.y } } : { at: position.type === "area" ? null : spotOf(thing.values[position.key]) }) }];
  });
  return { id: level.id, tools, placed };
}
/** A spot on a level this far across and down, to a tenth. */
export const within = (p: Spot, across: number, down: number): Spot => { const to = (n: number, most: number) => Math.round(Math.min(Math.max(n, 0), most) * 10) / 10; return { x: to(p.x, across), y: to(p.y, down) }; };
