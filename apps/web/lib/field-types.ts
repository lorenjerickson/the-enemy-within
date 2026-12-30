import { isBuiltIn } from "@wanderlust/engine/system/platform";
import { oneOfWords, partsIn } from "@wanderlust/engine/system/maps";
import type { Diagram } from "@wanderlust/contracts";
import { type FieldType, lineage, type PlainType, typeUses } from "@wanderlust/contracts/diagram";

type Card = Diagram["cards"][number];
type Row = Card["rows"][number];

export const PRIMITIVES = ["Number", "Text", "Boolean", "Dice formula", "Position", "Area", "Line"] as const;
/** A picture, sound or video of the world's, which a field can hold; no event carries one. */
export const MEDIA = "Media", COLOR = "Color";
/** What a field or an event can be one of: the entities, and a position. */
export const ONE_OF_POSITION = { id: "position", name: "Position" };

/** The cards a field's type points to. */
export function typeTargets(row: Row): string[] {
  return [...new Set(typeUses(row.fieldType).map((u) => u.id))];
}

/** The cards a part of an entity has a line to, but for an event, whose lines go to what handles it. */
export const linesFrom = (row: Row): string[] => ((row.group === "Relationships" || row.group === "Grants") && row.ref ? [row.ref] : typeTargets(row));

export function typeWords(doc: Diagram, t: FieldType): string {
  const named = (id: string) => doc.cards.find((c) => c.id === id)?.name ?? (id === ONE_OF_POSITION.id ? ONE_OF_POSITION.name : "");
  if (t.kind === "condition") return "Condition";
  if (t.kind === "list") return "List of " + typeWords(doc, t.of);
  return t.kind === "primitive" ? t.name : t.kind === "map" ? `Map of ${named(t.key)} to ${typeWords(doc, t.value)}` : t.kind === "oneOf" ? "One of " + (t.of.map(named).join(", ") || "…") : named(t.id);
}

export function setFieldType(doc: Diagram, row: Row, type: FieldType) {
  row.fieldType = type;
  row.type = typeWords(doc, type) || row.type;
}

/** What a map's key can have to match: the fields of what it holds that are the same enum. */
export function matchChoices(doc: Diagram, key: string, value: PlainType) {
  const holds = value.kind === "entity" ? doc.cards.find((c) => c.id === value.id) : undefined;
  return holds ? lineage(doc.cards, holds).flatMap((c) => c.rows).filter((r) => r.fieldType?.kind === "enum" && r.fieldType.id === key) : [];
}

/** A map from an enum to something; when just one field can match its key, it has to. */
export function mapType(doc: Diagram, key: string, value: PlainType): FieldType {
  const choices = matchChoices(doc, key, value);
  return { kind: "map", key, value, ...(choices.length === 1 ? { match: choices[0].id } : {}) };
}

/** A map's match in words: the field of what it holds that has to be the key. */
export function matchWords(doc: Diagram, row: Row) {
  const t = row.fieldType;
  if (t?.kind !== "map" || !t.match || t.value.kind !== "entity") return "";
  const { id } = t.value, card = doc.cards.find((c) => c.id === id);
  return `key must match ${card?.name}'s ${doc.cards.flatMap((c) => c.rows).find((r) => r.id === t.match)?.name}`;
}

/** The maps whose keys have to match this field. */
export function matchUsers(doc: Diagram, field: string) {
  return doc.cards.flatMap((c) => c.rows.filter((r) => r.fieldType?.kind === "map" && r.fieldType.match === field).map((r) => c.name + "." + r.name));
}

// Uses follow the card's identity. Only its words change when it is renamed.
export function syncFieldTypes(doc: Diagram) {
  const cards = new Map(doc.cards.map((c) => [c.id, c]));
  for (const c of doc.cards) for (const r of c.rows) {
    const t = r.fieldType;
    if (!t || t.kind === "primitive") continue;
    const uses = typeUses(t);
    if (uses.every((u) => cards.get(u.id)?.kind === u.kind)) r.type = typeWords(doc, t);
    else delete r.fieldType;
  }
}

/** The fields, and other entities' events, that use an enum or entity as a type. */
export function typeUsers(doc: Diagram, id: string) {
  const name = doc.cards.find((c) => c.id === id)?.name;
  const carries = (r: Row) => r.group === "Publishes" && partsIn(r.type).some((p) => (oneOfWords(p.type) ?? [p.type.replace(/\[\]$/, "")]).includes(name ?? ""));
  return doc.cards.flatMap((c) => c.rows.filter((r) => typeTargets(r).includes(id) || (c.id !== id && carries(r))).map((r) => c.name + "." + r.name));
}
/** A type as it's read: the canvas writes a list as "Item[]". */
export const listWords = (type: string) => type.replace(/([^,:]+?)\[\]/g, (_, of: string) => (of.startsWith(" ") ? " " : "") + "List of " + of.trim());

/** Without the fields that hold this entity only because the app fills them in: nobody drew those, so they go with it. */
const withoutFilled = (doc: Diagram, card: Card): Diagram =>
  card.app ? { ...doc, cards: doc.cards.map((c) => ({ ...c, rows: c.rows.filter((r) => c.app === "platform" || !r.app || !typeUses(r.fieldType).some((u) => u.id === card.id)) })) } : doc;
/** The drawing without this card. */
export function removeCard(doc: Diagram, card: Card) {
  doc.cards = withoutFilled(doc, card).cards.filter((c) => c.id !== card.id);
  // Who gives a command is still known, just not as an entity of the system.
  if (card.app === "player") for (const c of doc.cards) if (c.operation === "Implementation") for (const r of c.rows) if (r.group === "Outputs" && r.name === "player" && r.type === card.name) r.type = "Any";
}
/** Why a card can't be removed, or nothing. */
export function removalProblem(doc: Diagram, card: Card) {
  if (isBuiltIn(card)) return `${card.name} is the app’s own, so it can’t be removed.`;
  const kinds = doc.cards.filter((c) => c.kindOf === card.id).map((c) => c.name);
  if (kinds.length) return `${kinds.join(" and ")} ${kinds.length > 1 ? "are kinds" : "is a kind"} of ${card.name}, so it can't be removed.`;
  const filled = withoutFilled(doc, card), users = typeUsers({ ...filled, cards: filled.cards.filter((c) => c.app !== "platform") }, card.id);
  if (users.length)
    return card.name + " is the type of " + users.join(", ") + ", so it can't be removed. Choose another type there first.";
  if (doc.cards.some((c) => c.enum === card.id)) return card.name + " is on a rule, so it can't be removed. Remove it there first.";
}

export function valueProblem(card: Card) {
  const names = card.rows.map((r) => r.name.trim().toLowerCase());
  const twice = names.find((n, i) => n && names.indexOf(n) !== i);
  if (twice) return twice + " is there twice.";
  if (names.some((n) => !n)) return "A value needs a name.";
  if (names.some((n) => !/^[a-z][a-z ]{0,29}$/.test(n))) return "A value is letters and spaces, up to 30.";
}

/** From each entity to the one it's a kind of. */
export const kindLines = (cards: Card[]) => cards.flatMap((c) => (c.kindOf ? [{ id: c.id + ":kind", source: c.id, sourceHandle: "kind", target: c.kindOf, targetHandle: "entity" }] : []));

export function typeLines(cards: Card[]) {
  return cards.flatMap((c) => c.rows.flatMap((r) => {
    return typeTargets(r).map((target, i) => ({ id: r.id + (i ? ":" + i : "") + ":type", source: c.id, sourceHandle: r.id, target, targetHandle: "entity" }));
  }));
}
