import type { Diagram } from "@wanderlust/contracts";
import { type FieldType, lineage, type PlainType } from "@wanderlust/contracts/diagram";

type Card = Diagram["cards"][number];
type Row = Card["rows"][number];
export type ConditionShape = Extract<FieldType, { kind: "condition" }>;

export const PRIMITIVES = ["Integer", "Text", "Boolean"] as const;

/** The cards a field's type points to: an enum or an entity, or a map's enum and what it holds. */
export function typeTargets(row: Row): string[] {
  const t = row.fieldType, one = (x: PlainType) => (x.kind === "primitive" ? [] : [x.id]);
  return !t ? [] : t.kind === "map" ? [...new Set([t.key, ...one(t.value)])] : t.kind === "oneOf" ? t.of : t.kind === "condition" ? [...new Set(t.inputs.flatMap((i) => one(i.type)))] : one(t);
}

const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
export function typeWords(doc: Diagram, t: FieldType): string {
  const named = (id: string) => doc.cards.find((c) => c.id === id)?.name ?? "";
  if (t.kind === "condition") return "Condition" + (t.inputs.length ? ", given " + and(t.inputs.map((i) => `${i.name} (${i.many ? "Many " : ""}${typeWords(doc, i.type)})`)) : "");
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

/** Another thing a condition there is given, to be named. */
export function newInput(inputs: ConditionShape["inputs"]): ConditionShape["inputs"][number] {
  const free = (stem: string, gap: string, taken: string[]) => { let s = stem; for (let i = 2; taken.includes(s); i++) s = stem + gap + i; return s; };
  return { id: free("input", "", inputs.map((i) => i.id)), name: free("input", " ", inputs.map((i) => i.name.toLowerCase())), type: { kind: "primitive", name: "Integer" } };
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
    const uses = t.kind === "map" ? [{ kind: "enum", id: t.key }, ...(t.value.kind === "primitive" ? [] : [t.value])] : t.kind === "oneOf" ? t.of.map((id) => ({ kind: "entity", id })) : t.kind === "condition" ? t.inputs.flatMap((i) => (i.type.kind === "primitive" ? [] : [i.type])) : [t];
    if (uses.every((u) => cards.get(u.id)?.kind === u.kind)) r.type = typeWords(doc, t);
    else delete r.fieldType;
  }
}

export function typeUsers(doc: Diagram, id: string) {
  return doc.cards.flatMap((c) => c.rows.filter((r) => typeTargets(r).includes(id)).map((r) => c.name + "." + r.name));
}

/** Why a card can't be removed, or nothing. */
export function removalProblem(doc: Diagram, card: Card) {
  const kinds = doc.cards.filter((c) => c.kindOf === card.id).map((c) => c.name);
  if (kinds.length) return `${kinds.join(" and ")} ${kinds.length > 1 ? "are kinds" : "is a kind"} of ${card.name}, so it can't be removed.`;
  const users = typeUsers(doc, card.id);
  if (users.length)
    return card.name + " is the type of " + users.join(", ") + ", so it can't be removed. Choose another type there first.";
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
