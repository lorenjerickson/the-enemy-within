import type { Diagram } from "@wanderlust/contracts";
import { goesAs } from "@wanderlust/contracts/diagram";
import { listWords } from "./field-types";

type Card = Diagram["cards"][number];
type Row = Card["rows"][number];

// If / else: a value, the cases it's compared with from the top, and a yes or no for each, with one more for none of them.
export const IF_ELSE = "If / else";

/** Its ports as they're read: the value, each case beside its own "then", and "else". */
export function casesOf(card: Card) {
  const [value, ...cases] = card.rows.filter((r) => r.group === "Inputs"), outs = card.rows.filter((r) => r.group === "Outputs");
  return { value, cases: cases.map((is, i) => ({ is, then: outs[i] })), otherwise: outs[cases.length] };
}
function setCases(card: Card, cases: { is: Row; then: Row }[]) {
  const { value, otherwise } = casesOf(card);
  cases.forEach(({ is, then }, i) => { if (!is.pick) is.name = "case " + (i + 1); then.name = is.pick ? is.name : "then " + (i + 1); });
  card.rows = [value, ...cases.map((c) => c.is), ...cases.map((c) => c.then), otherwise];
}
export function addCase(card: Card) {
  const { value, cases } = casesOf(card);
  setCases(card, [...cases, blank(value.type)]);
}
/** The others keep their ports, so what's connected to them stays. The last one can't go. */
export function removeCase(card: Card, id: string) {
  const { cases } = casesOf(card);
  if (cases.length > 1) setCases(card, cases.filter((c) => c.is.id !== id));
}

const from = (doc: Diagram, card: Card, input: Row) => {
  const w = doc.wires.find((w) => w.target === card.id && w.targetHandle === input.id);
  return doc.cards.find((c) => c.id === w?.source)?.rows.find((r) => r.id === w?.sourceHandle)?.type;
};
const blank = (type: string, of?: Row) => ({
  is: { id: crypto.randomUUID(), group: "Inputs" as const, name: of?.name ?? "", type, ...(of ? { pick: of.id } : {}) },
  then: { id: crypto.randomUUID(), group: "Outputs" as const, name: "", type: "Boolean" } });
/** A value that's an enum has a case for each of the enum's values, unless cases were connected by hand. They follow the
 *  enum, and stay while nothing is connected. */
function fillCases(doc: Diagram, card: Card) {
  const { value, cases } = casesOf(card), given = from(doc, card, value), type = given === "Any" ? undefined : given;
  const list = doc.cards.find((c) => c.kind === "enum" && (type ? c.name === type : c.rows.some((r) => cases.some((x) => x.is.pick === r.id))));
  if (cases.some((c) => from(doc, card, c.is))) return;
  if (list?.rows.length) setCases(card, list.rows.map((r) => {
    const had = cases.find((c) => c.is.pick === r.id);
    return had ? { is: { ...had.is, name: r.name }, then: had.then } : blank(list.name, r);
  }));
  else if (type && cases.some((c) => c.is.pick)) setCases(card, [blank("Any")]);
}
/** Each port shows what's connected to it; one with nothing connected, what the value or the other cases are. */
export function typeCases(doc: Diagram, card: Card) {
  fillCases(doc, card);
  const { value, cases } = casesOf(card), given = [value, ...cases.map((c) => c.is)].map((r) => ({ r, type: from(doc, card, r) }));
  const one = given.find((g) => g.type && g.type !== "Any")?.type ?? "Any";
  for (const { r, type } of given) if (!r.pick) r.type = type ?? one;
}
/** Why something can't be connected to a value or a case, or nothing. */
export function caseProblem(doc: Diagram, card: Card, input: Row, type: string): string | undefined {
  if (type === "Signal") return "A signal says when something happens. Connect a value here.";
  const { value, cases } = casesOf(card);
  const other = (input === value ? cases.map((c) => c.is) : [value]).map((r) => from(doc, card, r)).find((t) => t && t !== "Any" && type !== "Any" && !goesAs(doc.cards, t, type) && !goesAs(doc.cards, type, t));
  return other && `The value and its cases are the same kind of thing: ${listWords(other)} and ${listWords(type)} differ.`;
}

// ── An enum on a rule, and the one of its values that's picked ──

const every = (name: string) => "Every value of " + name;
export const enumStep = (list: Card, step: Card): Card => ({ ...step, name: list.name, enum: list.id, rows: step.rows.map((r) => ({ ...r, type: every(list.name) })) });
/** The enum connected to a Select. */
export function selectFrom(doc: Diagram, select: Card) {
  const w = doc.wires.find((w) => w.target === select.id), step = doc.cards.find((c) => c.id === w?.source);
  return doc.cards.find((c) => c.kind === "enum" && c.id === step?.enum);
}
/** An enum's block follows the enum, and a Select gives one of its values: none once the enum is gone or another one is connected. */
export function typeEnums(doc: Diagram) {
  for (const c of doc.cards.filter((c) => c.enum)) {
    const list = doc.cards.find((e) => e.kind === "enum" && e.id === c.enum);
    if (list) Object.assign(c, enumStep(list, c));
  }
  for (const c of doc.cards.filter((c) => c.operation === "Select")) {
    const list = selectFrom(doc, c);
    if (!list?.rows.some((r) => r.id === c.pick)) delete c.pick;
    c.rows[0].type = list ? every(list.name) : "Enum";
    c.rows[1].type = list?.name ?? "Any";
  }
}
/** An enum goes only to a Select, and a Select takes only an enum. */
export const enumProblem = (from: Card, to: Card): string | undefined =>
  from.operation === "Enum" && to.operation !== "Select" ? "An enum is all of its values. Connect it to a Select to choose one."
    : to.operation === "Select" && from.operation !== "Enum" ? "Connect an enum to Select." : undefined;
