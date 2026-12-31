/**
 * What there is to find on a level, in every system because the engine puts it there: a Placement says what and where, one of
 * an Item, some Loot or a Discovery (Loren, 2026-12-31). A world has the items there are, and one that's put down is a copy of
 * its own, unless the designer says Item isn't a template. Loot and a discovery are made where they are. What's said about
 * any of them is a Disclosed Description: what anyone sees, what only the game master knows, and what a closer look says.
 */
import { type Card, holdsOne, maker, plainType, type Row } from "./made-built-in.ts";

export type Found = "placement" | "item" | "loot" | "discovery" | "disclosedDescription" | "lootType";
export const FOUND_NAMES: Record<Found, string> = { placement: "Placement", item: "Item", loot: "Loot", discovery: "Discovery", disclosedDescription: "Disclosed Description", lootType: "Loot Type" };
/** What can be put on a level to be found. */
export const FIND_KINDS = ["item", "loot", "discovery"] as const;
export type FindKind = (typeof FIND_KINDS)[number];

/** `had`, what a field that was drawn for it is: one of several entities, or of one of these. */
const thingRow = (c: Card, three: Card[]) => { const rows = c.rows.filter((r) => ["Fields", "Attributes", "Relationships"].includes(r.group)); return rows.find((r) => r.app && r.find === "thing") ?? rows.find((r) => r.name.trim().toLowerCase() === "thing" && (r.fieldType?.kind === "oneOf" || three.some((x) => x.id === (r.fieldType?.id ?? r.ref)))); };

export function putFinds(cards: Card[], world: Card, level: Card, ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { up, get, read, list } = maker(cards, ...how), one = (is: Found, more: Partial<Card> = {}) => get(is, FOUND_NAMES[is], more).card;
  const placement = one("placement"), item = one("item", { template: true }), loot = one("loot"), discovery = one("discovery"), words = one("disclosedDescription"), three = [item, loot, discovery];
  for (const is of ["public", "private", "revealed"] as const) read(words, { id: is, name: is, is: plainType("Text"), marks: { find: is } });
  for (const c of [item, discovery]) if (!up(c).some((x) => x.rows.some((r) => ["Fields", "Attributes"].includes(r.group) && r.name.trim().toLowerCase() === "name" && (r.fieldType?.name ?? r.type) === "Text"))) read(c, { id: "name", name: "name", is: plainType("Text") });
  read(loot, { id: "value", name: "value", is: plainType("Number"), had: /^(amount|worth)$/, marks: { find: "value" } });
  // What kinds of loot there are is the designer's: theirs when they had some, or these to start with.
  const theirs = loot.rows.find((r) => r.app && r.find === "type") ?? loot.rows.find((r) => r.name.trim().toLowerCase() === "type" && r.fieldType?.kind === "enum"), kinds = cards.find((c) => c.id === theirs?.fieldType?.id) ?? (() => {
    const { card, made } = get("lootType", FOUND_NAMES.lootType, { kind: "enum" });
    if (made) card.rows.push(...["copper", "silver", "gold"].map((name): Row => ({ id: `${card.id}-${name}`, group: "Values", name, type: "" })));
    return card;
  })();
  read(loot, { id: "type", name: "type", is: { type: kinds.name, fieldType: { kind: "enum", id: kinds.id } }, marks: { find: "type" } });
  for (const c of three) read(c, { id: "description", name: "description", is: holdsOne(words), marks: { find: "description" } });
  // One the designer drew keeps what else they said it can be.
  const had = thingRow(placement, three), of = [...new Set([...(had?.fieldType?.kind === "oneOf" ? (had.fieldType.of as string[]) : []), ...three.map((c) => c.id)])], is = { type: `One of ${of.map((id) => cards.find((c) => c.id === id)?.name ?? id).join(", ")}`, fieldType: { kind: "oneOf", of } };
  if (had) Object.assign(had, is);
  read(placement, { id: "thing", name: "thing", is, marks: { find: "thing" } });
  read(placement, { id: "position", name: "position", is: plainType("Position"), had: /./, marks: { find: "position" } });
  list(world, "items", item);
  const from = world.rows.find((r) => r.app && r.fieldType?.kind === "list" && (r.fieldType.of as { id?: string } | undefined)?.id === item.id);
  if (from) from.find = "from";
  list(level, "placements", placement);
}
