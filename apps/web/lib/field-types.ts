import type { Diagram } from "@wanderlust/contracts";
import type { FieldType } from "@wanderlust/contracts/diagram";

type Card = Diagram["cards"][number];
type Row = Card["rows"][number];

export const PRIMITIVES = ["Integer", "Text", "Boolean"] as const;

/** The card a field's type points to, if it uses one. */
export function typeTarget(row: Row) {
  return row.fieldType && row.fieldType.kind !== "primitive" ? row.fieldType.id : undefined;
}

export function setFieldType(doc: Diagram, row: Row, type: FieldType) {
  row.fieldType = type;
  row.type = type.kind === "primitive" ? type.name : doc.cards.find((c) => c.id === type.id)?.name ?? row.type;
}

// Uses follow the card's identity. Only its words change when it is renamed.
export function syncFieldTypes(doc: Diagram) {
  const cards = new Map(doc.cards.map((c) => [c.id, c]));
  for (const c of doc.cards) for (const r of c.rows) {
    const id = typeTarget(r);
    if (!id) continue;
    const target = cards.get(id);
    if (target?.kind === r.fieldType!.kind) r.type = target.name;
    else delete r.fieldType;
  }
}

export function typeUsers(doc: Diagram, id: string) {
  return doc.cards.flatMap((c) => c.rows.filter((r) => typeTarget(r) === id).map((r) => c.name + "." + r.name));
}

/** Why a card can't be removed, or nothing. */
export function removalProblem(doc: Diagram, card: Card) {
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

export function typeLines(cards: Card[]) {
  return cards.flatMap((c) => c.rows.flatMap((r) => {
    const target = typeTarget(r);
    return target ? [{ id: r.id + ":type", source: c.id, sourceHandle: r.id, target, targetHandle: "entity" }] : [];
  }));
}
