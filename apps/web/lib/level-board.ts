import type { HeldBlank, HeldList, HeldThing, HeldValue } from "@wanderlust/contracts";
import { nameIn, picksFor, type Choice } from "./held";

export type Spot = { x: number; y: number };
/** What can be put on a level: one of an entity that has a position, in a field of the level's. `what`: its one field that says what's there, and what that can be. */
export type Tool = { field: string; is: string; name: string; position: string; what: { key: string; label: string; choices: Choice[] } | null };
/** Something that's put on it: `at` is null when it has no position, so it isn't on the picture. */
export type Placed = { thing: HeldThing; name: string; position: string; at: Spot | null };
export type Board = { id: string; tools: Tool[]; placed: Placed[] };

type Can = HeldList["can"][number];
const spotOf = (v: HeldValue | undefined): Spot | null => { const { x, y } = (v ?? {}) as Partial<Spot>; return typeof v === "object" && typeof x === "number" && typeof y === "number" ? { x, y } : null; };
/** The one field that says what's there, when there's just one that could. */
export const whatIn = (blanks: HeldBlank[]): HeldBlank | undefined => { const ones = blanks.filter((b) => b.type === "pick" && !b.many && !b.keys); return ones.length === 1 ? ones[0] : undefined; };
/** What's on a level and what can be put there, from everything the world has. */
export function boardOf(lists: HeldList[], can: Can[], level: HeldThing): Board {
  const all = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const))), of = (is: string) => can.find((c) => c.id === is), fields = (of(level.is)?.blanks ?? []).filter((b) => b.place === "placed");
  const spot = (c: Can | undefined) => c?.blanks.find((b) => b.type === "position")?.key;
  const tools = fields.flatMap((b) => b.of.flatMap((is): Tool[] => {
    const c = of(is), position = spot(c), what = c && whatIn(c.blanks), full = !b.many && !b.keys && !!level.values[b.key];
    return !c || !position || b.keys || full ? [] : [{ field: b.key, is, name: c.name, position, what: what ? { key: what.key, label: what.label, choices: picksFor(lists, [what])[what.key]! } : null }];
  }));
  const placed = fields.flatMap((b) => { const v = level.values[b.key]; return v && typeof v === "object" ? Object.values(v) : [v]; }).flatMap((id): Placed[] => {
    const thing = all.get(String(id)), position = spot(thing && of(thing.is));
    return thing && position ? [{ thing, name: nameIn(lists, thing), position, at: spotOf(thing.values[position]) }] : [];
  });
  return { id: level.id, tools, placed };
}
/** A spot on a level this far across and down, to a tenth. */
export const within = (p: Spot, across: number, down: number): Spot => { const to = (n: number, most: number) => Math.round(Math.min(Math.max(n, 0), most) * 10) / 10; return { x: to(p.x, across), y: to(p.y, down) }; };
