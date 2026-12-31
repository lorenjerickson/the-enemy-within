/**
 * What there is to find on a level, in every system because the engine puts it there: a Placement says what and where, one of
 * an Item, some Loot or a Discovery (Loren, 2026-12-31). A world has the items there are, and one that's put down is a copy of
 * its own, unless the designer says Item isn't a template. Loot and a discovery are made where they are. What's said about
 * any of them is a Disclosed Description: what anyone sees, what only the game master knows, and what a closer look says.
 * A discovery grants things when it's revealed: a Grant says what, one of some Knowledge, an Item, a Modifier, an Objective
 * or some Loot. Who receives it is the discovery's to say, not Grant's, because wherever else something is granted it's
 * implied: so what a discovery has is a kind of Grant that says it, a Discovery Grant (Loren, 2026-12-31).
 */
import { type Card, holdsOne, maker, plainType, type Row } from "./made-built-in.ts";

export type Found = "placement" | "item" | "loot" | "discovery" | "disclosedDescription" | "lootType" | "grant" | "discoveryGrant" | "knowledge" | "objective" | "modifier" | "recipient" | "veracityType" | "modifierType";
export const FOUND_NAMES: Record<Found, string> = { placement: "Placement", item: "Item", loot: "Loot", discovery: "Discovery", disclosedDescription: "Disclosed Description", lootType: "Loot Type", grant: "Grant", discoveryGrant: "Discovery Grant", knowledge: "Knowledge", objective: "Objective", modifier: "Modifier", recipient: "Recipient", veracityType: "Veracity Type", modifierType: "Modifier Type" };
/** What can be put on a level to be found, and what else a discovery can grant. */
export const FIND_KINDS = ["item", "loot", "discovery", "knowledge", "objective", "modifier"] as const;
export type FindKind = (typeof FIND_KINDS)[number];

/** Who a discovery's grant can go to, as it's kept. */
export const RECIPIENTS = ["discoverer", "everyone revealed to", "party"] as const;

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
  const grant = one("grant"), knowledge = one("knowledge"), objective = one("objective"), modifier = one("modifier"), whose = get("discoveryGrant", FOUND_NAMES.discoveryGrant, {}, grant).card, who = one("recipient", { kind: "enum" });
  for (const c of [knowledge, objective]) read(c, { id: "title", name: "title", is: plainType("Text"), had: /^name$/, marks: { find: "title" } });
  choice(knowledge, "veracity", "veracityType", ["truth", "belief", "rumor", "falsehood"]);
  read(modifier, { id: "value", name: "value", is: plainType("Number"), had: /^(amount|modifier)$/, marks: { find: "value" } });
  // What a modifier changes is only the designer's to say.
  choice(modifier, "type", "modifierType", []);
  for (const c of [knowledge, objective]) read(c, { id: "description", name: "description", is: holdsOne(words), marks: { find: "description" } });
  either(grant, "granted", [knowledge, item, modifier, objective, loot]);
  for (const name of RECIPIENTS) { const had = who.rows.find((r) => r.name.trim().toLowerCase() === name); if (had) had.app = true; else who.rows.push({ id: `${who.id}-${name.split(" ")[0]}`, group: "Values", name, type: "", app: true }); }
  read(whose, { id: "recipient", name: "recipient", is: { type: who.name, fieldType: { kind: "enum", id: who.id } }, marks: { find: "recipient" } });
  // A list of grants the designer drew on Discovery is the one it has.
  const ofGrant = (r: Row) => ["Fields", "Attributes", "Relationships"].includes(r.group) && (r.fieldType ? r.fieldType.kind === "list" && (r.fieldType.of as { id?: string } | undefined)?.id === grant.id : r.ref === grant.id && r.type.endsWith("[]")), drawn = discovery.rows.some((r) => r.app && r.find === "grants") ? undefined : discovery.rows.find(ofGrant);
  if (drawn) Object.assign(drawn, { type: "List of " + whose.name, fieldType: { kind: "list", of: { kind: "entity", id: whose.id } }, find: "grants", app: true });
  list(discovery, "grants", whose, { find: "grants" });
}
