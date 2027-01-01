/**
 * What there is to find on a level, in every system because the engine puts it there: a Placement says what and where, one of
 * an Item, some Loot or a Discovery (Loren, 2026-12-31). A world has the items there are, and one that's put down is a copy of
 * its own, unless the designer says Item isn't a template. Loot and a discovery are made where they are. What's said about
 * any of them is a Disclosed Description: what anyone sees, what only the game master knows, and what a closer look says.
 * A discovery grants things when it's revealed: a Grant says what, one of some Knowledge, an Item, a Modifier, an Objective
 * or some Loot, and who receives it. It starts as the default, for where that's implied, like an item that grants an action
 * to whoever equips it; a discovery says who (Loren, 2026-12-31).
 * A discovery is revealed by a finite set of things, the first of them to happen: a character entering its trigger's area, or
 * taking or using the item it's in; and whenever the game master says, which is always so and isn't kept. It says who it's
 * revealed to. It's on a level or in an item, and only ever one of those (Loren, 2026-12-31).
 * It can give itself away: a Cue is a trigger with the effect that sets off, one of those the world has, like a floorboard
 * that creaks (Loren, 2027-01-01). It can have any number of them.
 */
import { type Card, type FindField, holdsOne, maker, plainType, type Row } from "./made-built-in.ts";

export type Found = "placement" | "item" | "loot" | "discovery" | "disclosedDescription" | "lootType" | "grant" | "knowledge" | "objective" | "modifier" | "recipient" | "veracityType" | "modifierType" | "itemUse" | "audience" | "cue";
export const FOUND_NAMES: Record<Found, string> = { placement: "Placement", item: "Item", loot: "Loot", discovery: "Discovery", disclosedDescription: "Disclosed Description", lootType: "Loot Type", grant: "Grant", knowledge: "Knowledge", objective: "Objective", modifier: "Modifier", recipient: "Recipient", veracityType: "Veracity Type", modifierType: "Modifier Type", itemUse: "Item Use", audience: "Audience", cue: "Cue" };
/** What can be put on a level to be found, and what else a discovery can grant. */
export const FIND_KINDS = ["item", "loot", "discovery", "knowledge", "objective", "modifier"] as const;
export type FindKind = (typeof FIND_KINDS)[number];

/** Who a discovery's grant can go to, as it's kept; and what one is when who gets it is implied. How true some knowledge is, is only ever the GM's to see: players find that out in play. */
export const RECIPIENTS = ["discoverer", "everyone revealed to", "party"] as const, IMPLIED = "default";

/** What can happen to an item that reveals a discovery in it, and who a discovery can be revealed to, each as it's kept (Loren, 2026-12-31). */
export const ITEM_USES = ["taken", "used"] as const, AUDIENCES = ["discoverer", "visible range", "party", "anyone"] as const;

/** What can be modified: every entity that has modifiers, which are attached to what they modify, by what Modifier Type calls it (Loren, 2026-12-31). */
export function modifiable(cards: { id: string; name: string; kind: string; rows?: { group: string; type?: string; ref?: string; fieldType?: { kind: string; of?: unknown } }[] }[], modifier: string): { id: string; called: string }[] {
  const holds = (r: { group: string; type?: string; ref?: string; fieldType?: { kind: string; of?: unknown } }) => ["Fields", "Attributes", "Relationships"].includes(r.group) && (r.fieldType ? r.fieldType.kind === "list" && (r.fieldType.of as { id?: string } | undefined)?.id === modifier : r.ref === modifier && !!r.type?.endsWith("[]"));
  return cards.filter((c) => c.kind === "entity" && c.rows?.some(holds)).map((c) => ({ id: c.id, called: c.name.toLowerCase().replace(/[^a-z ]+/g, " ").replace(/ +/g, " ").trim().slice(0, 30).trim() })).filter((x, i, all) => x.called && all.findIndex((y) => y.called === x.called) === i);
}

/** `had`, what a field that was drawn for it is: one of several entities, or of one of these. */
const thingRow = (c: Card, name: string, these: Card[]) => { const rows = c.rows.filter((r) => ["Fields", "Attributes", "Relationships"].includes(r.group)); return rows.find((r) => r.app && r.find === name) ?? rows.find((r) => r.name.trim().toLowerCase() === name && (r.fieldType?.kind === "oneOf" || these.some((x) => x.id === (r.fieldType?.id ?? r.ref)))); };

export function putFinds(cards: Card[], world: Card, level: Card, ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { up, get, read, list } = maker(cards, ...how), one = (is: Found, more: Partial<Card> = {}) => get(is, FOUND_NAMES[is], more).card;
  const placement = one("placement"), item = one("item", { template: true }), loot = one("loot"), discovery = one("discovery"), words = one("disclosedDescription"), three = [item, loot, discovery];
  for (const is of ["public", "private", "revealed"] as const) read(words, { id: is, name: is, is: plainType("Text"), marks: { find: is } });
  for (const c of [item, discovery]) if (!up(c).some((x) => x.rows.some((r) => ["Fields", "Attributes"].includes(r.group) && r.name.trim().toLowerCase() === "name" && (r.fieldType?.name ?? r.type) === "Text"))) read(c, { id: "name", name: "name", is: plainType("Text") });
  read(loot, { id: "value", name: "value", is: plainType("Number"), had: /^(amount|worth)$/, marks: { find: "value" } });
  // What kinds there are of something is the designer's: theirs when they had some, or these to start with.
  const choice = (c: Card, name: "type" | "veracity", is: Found, starts: string[]) => {
    const theirs = c.rows.find((r) => r.app && r.find === name) ?? c.rows.find((r) => r.name.trim().toLowerCase() === name && r.fieldType?.kind === "enum"), kinds = cards.find((k) => k.id === theirs?.fieldType?.id) ?? (() => {
      const { card, made } = get(is, FOUND_NAMES[is], { kind: "enum" });
      if (made) card.rows.push(...starts.map((name): Row => ({ id: `${card.id}-${name}`, group: "Values", name, type: "" })));
      return card;
    })();
    read(c, { id: name, name, is: { type: kinds.name, fieldType: { kind: "enum", id: kinds.id } }, marks: { find: name } });
    return kinds;
  };
  choice(loot, "type", "lootType", ["copper", "silver", "gold"]);
  for (const c of three) read(c, { id: "description", name: "description", is: holdsOne(words), marks: { find: "description" } });
  // One the designer drew keeps what else they said it can be.
  const either = (c: Card, name: "thing" | "granted", these: Card[]) => {
    const had = thingRow(c, name, these), of = [...new Set([...(had?.fieldType?.kind === "oneOf" ? (had.fieldType.of as string[]) : []), ...these.map((x) => x.id)])], is = { type: `One of ${of.map((id) => cards.find((x) => x.id === id)?.name ?? id).join(", ")}`, fieldType: { kind: "oneOf", of } };
    if (had) Object.assign(had, is);
    read(c, { id: name, name, is, marks: { find: name } });
  };
  either(placement, "thing", three);
  read(placement, { id: "position", name: "position", is: plainType("Position"), had: /./, marks: { find: "position" } });
  list(world, "items", item);
  const from = world.rows.find((r) => r.app && r.fieldType?.kind === "list" && (r.fieldType.of as { id?: string } | undefined)?.id === item.id);
  if (from) from.find = "from";
  list(level, "placements", placement);
  // What a discovery grants, and to whom.
  const grant = one("grant"), knowledge = one("knowledge"), objective = one("objective"), modifier = one("modifier"), who = one("recipient", { kind: "enum" });
  for (const c of [knowledge, objective]) read(c, { id: "title", name: "title", is: plainType("Text"), had: /^name$/, marks: { find: "title" } });
  choice(knowledge, "veracity", "veracityType", ["truth", "belief", "rumor", "falsehood"]);
  read(modifier, { id: "value", name: "value", is: plainType("Number"), had: /^(amount|modifier)$/, marks: { find: "value" } });
  // What kinds of things a modifier can change isn't typed in: the engine couldn't know what a word means.
  const types = choice(modifier, "type", "modifierType", []), can = modifiable(cards, modifier.id), says = (r: Row) => can.some((x) => x.called === r.name.trim().toLowerCase());
  types.rows = types.rows.filter((r) => r.group !== "Values" || !r.app || says(r));
  for (const x of can) { const had = types.rows.find((r) => r.group === "Values" && r.name.trim().toLowerCase() === x.called); if (had) had.app = true; else types.rows.push({ id: `${types.id}-${x.id}`, group: "Values", name: x.called, type: "", app: true }); }
  for (const c of [knowledge, objective]) read(c, { id: "description", name: "description", is: holdsOne(words), marks: { find: "description" } });
  either(grant, "granted", [knowledge, item, modifier, objective, loot]);
  // One the engine knows each value of, which starts as one of them.
  const known = (c: Card, field: { id: string; name: string; find: FindField }, kinds: Card, values: readonly string[], starts?: string) => {
    for (const name of values) { const had = kinds.rows.find((r) => r.name.trim().toLowerCase() === name); if (had) had.app = true; else kinds.rows.push({ id: `${kinds.id}-${name.split(" ")[0]}`, group: "Values", name, type: "", app: true }); }
    read(c, { id: field.id, name: field.name, is: { type: kinds.name, fieldType: { kind: "enum", id: kinds.id } }, marks: { find: field.find }, ...(starts ? { starts: { "": kinds.rows.find((r) => r.name.trim().toLowerCase() === starts)!.id } } : {}) });
  };
  known(grant, { id: "recipient", name: "recipient", find: "recipient" }, who, [IMPLIED, ...RECIPIENTS], IMPLIED);
  read(grant, { id: "target", name: "target", is: plainType("Text"), marks: { find: "target" } });
  // A list of them that the designer drew is the one it has.
  const has = (c: Card, find: "grants" | "discoveries", of: Card) => {
    const holds = (r: Row) => ["Fields", "Attributes", "Relationships"].includes(r.group) && (r.fieldType ? r.fieldType.kind === "list" && (r.fieldType.of as { id?: string } | undefined)?.id === of.id : r.ref === of.id && r.type.endsWith("[]")), drawn = c.rows.some((r) => r.app && r.find === find) ? undefined : c.rows.find(holds);
    if (drawn) Object.assign(drawn, { type: "List of " + of.name, fieldType: { kind: "list", of: { kind: "entity", id: of.id } }, find, app: true });
    list(c, find, of, { find });
  };
  has(discovery, "grants", grant);
  // An item has the discoveries that go where it goes.
  has(item, "discoveries", discovery);
  // What reveals one, and to whom. Its trigger is the same as a hazard's. What happens to the item it's in says nothing until it's chosen.
  read(discovery, { id: "trigger", name: "trigger", is: holdsOne(cards.find((c) => c.app === "trigger")!), marks: { find: "trigger" } });
  known(discovery, { id: "when", name: "revealed when", find: "when" }, one("itemUse", { kind: "enum" }), ITEM_USES);
  known(discovery, { id: "audience", name: "revealed to", find: "audience" }, one("audience", { kind: "enum" }), AUDIENCES, "party");
}
/** What gives a discovery away: as many as there are, each with a trigger of its own, and one of the effects there are. It's put after those. */
export function putCues(cards: Card[], ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { get, read, list } = maker(cards, ...how), the = (app: string) => cards.find((c) => c.app === app)!, cue = get("cue", FOUND_NAMES.cue).card;
  for (const is of ["trigger", "effect"] as const) read(cue, { id: is, name: is, is: holdsOne(the(is)), marks: { find: is } });
  list(the("discovery"), "cues", cue, { find: "cues" });
}
