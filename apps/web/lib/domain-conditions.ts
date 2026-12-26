import type { ConditionView, Diagram } from "@wanderlust/contracts";
import { type Card, entity, type Row } from "./diagram";

type Input = { id: string; name: string; type: string; canvas?: string };
const PLAIN: Record<string, "Integer" | "Text" | "Boolean"> = { int: "Integer", text: "Text", bool: "Boolean" };
const and = (xs: string[], word = "and") => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${word} ${xs.at(-1)}`);

/** An input as its row on a node. The row keeps which input it is, so a new name changes nothing drawn inside. */
function inputRow(doc: Diagram, card: string, i: Input): Row {
  const many = i.type === "creatures" || i.type.endsWith("[]"), of = i.type === "creatures" ? "creature" : i.type.replace(/\[\]$/, "");
  const plain = PLAIN[of], target = doc.cards.find((c) => (c.kind === "enum" ? c.list === of : c.kind === "entity" && c.id === of));
  return { id: card + ":" + i.id, group: "Inputs", name: i.name, type: (plain ?? target?.name ?? i.canvas?.replace(/\[\]$/, "") ?? of) + (many ? "[]" : ""),
    ...(plain ? { fieldType: { kind: "primitive" as const, name: plain } } : target ? { fieldType: { kind: target.kind as "enum" | "entity", id: target.id } } : {}) };
}
/** One of the system's conditions, or a new one, beside the entities: what it's given, and nothing about how it's used. */
export function conditionNode(doc: Diagram, x: number, y: number, c?: Pick<ConditionView, "id" | "name" | "inputs">): Card {
  const taken = doc.cards.map((o) => o.name.trim().toLowerCase());
  let name = "New condition";
  for (let i = 2; taken.includes(name.toLowerCase()); i++) name = "New condition " + i;
  const card: Card = { ...entity(c?.name ?? name, x, y), kind: "condition", ...(c ? { condition: c.id } : {}) };
  card.rows = (c?.inputs ?? []).map((i) => inputRow(doc, card.id, i));
  return card;
}
export function newInput(card: Card): Row {
  const taken = (s: string) => card.rows.some((r) => r.id === card.id + ":" + s), called = (s: string) => card.rows.some((r) => r.name.toLowerCase() === s);
  let id = "input", name = "input";
  for (let i = 2; taken(id); i++) id = "input" + i;
  for (let i = 2; called(name); i++) name = "input " + i;
  return { id: card.id + ":" + id, group: "Inputs", name, type: "Integer", fieldType: { kind: "primitive", name: "Integer" } };
}
/** The node of a condition that was changed where it's drawn. */
export const withInputs = (doc: Diagram, id: string, inputs: Input[]): Diagram => (doc.cards.some((c) => c.kind === "condition" && c.condition === id)
  ? { ...doc, cards: doc.cards.map((c) => (c.kind === "condition" && c.condition === id ? { ...c, rows: inputs.map((i) => inputRow(doc, c.id, i)) } : c)) } : doc);

const kindOf = (r: Row) => (r.type.endsWith("[]") ? "Many " + r.type.slice(0, -2) : r.type);
export { kindOf as inputType };
/** A field that is a condition, in words: what it's given. */
export function givenWords(doc: Diagram, field: Row) {
  const t = field.fieldType, card = t?.kind === "condition" ? doc.cards.find((c) => c.id === t.id) : undefined;
  return card ? "Condition" + (card.rows.length ? ", given " + and(card.rows.map((r) => `${r.name} (${kindOf(r)})`)) : "") : "";
}
/** What a node with nothing drawn inside stands for. */
export function bringsWords(doc: Diagram, card: Card) {
  const owners = doc.cards.filter((c) => c.rows.some((r) => r.fieldType?.kind === "condition" && r.fieldType.id === card.id)).map((c) => c.name);
  return owners.length ? `Each ${and(owners, "or")} brings its own condition${card.rows.length ? " with these inputs" : ""}.` : "Nothing is drawn inside yet.";
}
/** Whether the condition is as the last save left it, so opening it shows what's on the node. */
export const asSaved = (saved: Diagram, card: Card) => { const was = saved.cards.find((c) => c.id === card.id), key = (c?: Card) => c && JSON.stringify([c.name, c.rows]); return !!card.condition && key(was) === key(card); };
