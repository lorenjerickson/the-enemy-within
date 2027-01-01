/**
 * Puts what every system has for its levels on a drawing: entities that the GM makes, with the fields the engine reads. The
 * designer adds what they like to them, and kinds of their own; what the engine reads stays. One the designer had drawn by
 * the same name is that one, with all that's on it (lights-built-in.ts, structures-built-in.ts).
 */
import type { EffectField, LightField } from "./light.ts";
import type { FxField } from "./effect-fields.ts";
import type { LeadsField } from "./transitions.ts";
/** What Campaign has a field for: the level the party starts on, or the area on it. */
export type PartyField = "level" | "area";
/** What a creature has its token in, and on a token where it is and its picture; and on a character, who controls it. On World, those that copies are made from. */
export type TokenField = "token" | "position" | "art" | "control" | "from";
/** On a placement what's there and where; on that, what's said about it, how much it is and of what; on what's said, who it's for. On a discovery what it grants, on a grant what that is, who it goes to and, for a modifier, which of theirs it's attached to; on what's granted, its title and how true it is. On World, the items that copies are made from. */
/* On a discovery: what sets it off, what happens to the item it's in that reveals it, and to whom, and what gives it away, and on one of those the effect it sets off; and on an item, the discoveries in it. */
export type FindField = "thing" | "position" | "description" | "public" | "private" | "revealed" | "value" | "type" | "from" | "grants" | "granted" | "recipient" | "target" | "title" | "veracity" | "trigger" | "discoveries" | "when" | "audience" | "cues" | "effect";
export type Type = { kind: string; id?: string; name?: string; key?: string; value?: unknown; of?: unknown };
export type Row = { id: string; group: string; name: string; type: string; fieldType?: Type; app?: true; ref?: string; comes?: string; opens?: true; stopsArea?: true; light?: LightField; effect?: EffectField; leads?: LeadsField; ground?: true; cast?: true; party?: PartyField; token?: TokenField; find?: FindField; fx?: FxField; /** Another field it was once drawn beside, that's this one now. */ was?: string };
export type Card = { id: string; name: string; kind: string; app?: string; kindOf?: string; template?: boolean; list?: string; values?: Record<string, unknown>; position: { x: number; y: number }; rows: Row[] };
/** A field the engine reads. `had`: what else one that was drawn for it could be called; `starts`: what it starts as when it wasn't drawn. */
export type Reads = { id: string; name: string; is: { type: string; fieldType: Type }; had?: RegExp; marks?: Pick<Row, "light" | "effect" | "opens" | "leads" | "ground" | "cast" | "party" | "token" | "find" | "fx">; starts?: Record<string, unknown> };

const plain = (s: string) => s.trim().toLowerCase(), bare = (s: string) => plain(s).replace(/[^a-z]/g, "");
const isField = (r: Row) => ["Fields", "Attributes", "Relationships"].includes(r.group);
const same = (a: Type | undefined, b: Type) => !!a && JSON.stringify([a.kind, a.name, a.id, a.key, a.value, a.of]) === JSON.stringify([b.kind, b.name, b.id, b.key, b.value, b.of]);
/** What a field holds: a relationship says it by what it's to, and one that's never had its type changed by the word for it. */
const holdsOf = (r: Row): Type => r.fieldType ?? (r.group === "Relationships" && r.ref ? (r.type.endsWith("[]") ? { kind: "list", of: { kind: "entity", id: r.ref } } : { kind: "entity", id: r.ref }) : { kind: "primitive", name: r.type });
export const plainType = (name: string): Reads["is"] => ({ type: name, fieldType: { kind: "primitive", name } });
export const holdsOne = (c: Card): Reads["is"] => ({ type: c.name, fieldType: { kind: "entity", id: c.id } });

/** `mine`: whether an entity is something else in the game, like an action called Light. */
export function maker(cards: Card[], at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean) {
  let x = at.x;
  const up = (c: Card): Card[] => { const out: Card[] = []; for (let k: Card | undefined = c; k && !out.includes(k); k = cards.find((o) => o.id === k!.kindOf)) out.push(k); return out; };
  const hasIn = (c: Card) => cards.filter((k) => up(c).includes(k) || up(k).includes(c)).flatMap((k) => k.rows).filter(isField);
  /** The one there is, or the one that was drawn for it, or a new one. A kind of something else isn't it. */
  const get = (is: string, name: string, more: Partial<Card> = {}, of?: Card): { card: Card; made: boolean } => {
    const had = cards.find((c) => c.app === is) ?? cards.find((c) => c.kind === (more.kind ?? "entity") && !c.app && !mine(c) && plain(c.name) === plain(name) && (!of || !c.kindOf || up(c).includes(of)));
    const card = had ?? { id: "app-" + is, name: [name, "Map " + name].find((n) => !taken(n)) ?? name + " on a map", kind: "entity", position: { x, y: at.y }, rows: [], ...more };
    if (!had) { x += 390; cards.push(card); }
    card.app = is;
    if (of && !up(card).includes(of)) card.kindOf = of.id;
    return { card, made: !had };
  };
  const put = (c: Card, f: Pick<Reads, "id" | "name" | "is" | "marks" | "starts">, had: Row | undefined) => {
    const id = `app-${c.app}-${f.id}`, names = hasIn(c).filter((r) => r !== had).map((r) => plain(r.name));
    if (had) {
      // One the app had to number, because the name was taken, gets its name when that's free again.
      const { ref: _, ...rest } = had, numbered = had.id === id && had.name.startsWith(f.name + " ") && /^\d+$/.test(had.name.slice(f.name.length + 1)) && !names.includes(plain(f.name));
      c.rows[c.rows.indexOf(had)] = { ...rest, ...(numbered ? { name: f.name } : {}), group: "Fields", ...f.is, ...f.marks, app: true }; return;
    }
    let name = f.name; for (let i = 2; names.includes(plain(name)); i++) name = f.name + " " + i;
    c.rows.push({ id, group: "Fields", name, ...f.is, ...f.marks, app: true });
    if (f.starts) c.values = { ...Object.fromEntries(Object.entries(f.starts).map(([k, v]) => [id + k, v])), ...c.values };
  };
  const read = (c: Card, f: Reads) => {
    let fits = c.rows.filter((r) => isField(r) && same(holdsOf(r), f.is.fieldType));
    // One that was put beside the designer's own, with a number because the name was taken, is theirs: what they've drawn reads that.
    const beside = fits.find((r) => r.app && r.id === `app-${c.app}-${f.id}` && r.name.startsWith(f.name + " ") && /^\d+$/.test(r.name.slice(f.name.length + 1))), theirs = beside && fits.find((r) => !r.app && plain(r.name) === plain(f.name));
    if (beside && theirs) {
      theirs.was = beside.id;
      c.rows.splice(c.rows.indexOf(beside), 1);
      fits = fits.filter((r) => r !== beside);
    }
    const says = (r: Row) => !!f.marks && Object.entries(f.marks).every(([k, v]) => r[k as "light"] === v);
    put(c, f, fits.find((r) => r.app && r.id === `app-${c.app}-${f.id}`) ?? fits.find((r) => r.app && says(r)) ?? fits.find(says) ?? fits.find((r) => bare(r.name) === bare(f.name)) ?? fits.find((r) => f.had?.test(bare(r.name))));
  };
  /** A list of one of the others, from a relationship to many of it too. With `marks`, there can be more of them, and it's the one that has those or its name. */
  const list = (c: Card, id: string, of: Card, marks?: Reads["marks"]) => {
    const holds = (r: Row) => isField(r) && (r.fieldType ? r.fieldType.kind === "list" && (r.fieldType.of as Type | undefined)?.id === of.id : r.ref === of.id && r.type.endsWith("[]"));
    put(c, { id, name: id, is: { type: "List of " + of.name, fieldType: { kind: "list", of: { kind: "entity", id: of.id } } }, ...(marks ? { marks } : {}) }, marks ? c.rows.find((r) => r.app && holds(r) && Object.entries(marks).every(([k, v]) => r[k as "light"] === v)) ?? c.rows.find((r) => holds(r) && bare(r.name) === bare(id)) : c.rows.find((r) => r.app && holds(r)) ?? c.rows.find(holds));
  };
  return { up, get, read, list };
}
