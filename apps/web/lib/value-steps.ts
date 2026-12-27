import type { Diagram } from "@wanderlust/contracts";
import { goesAs } from "@wanderlust/contracts/diagram";
import { mapInWords } from "@wanderlust/engine/system/maps";
import { ENDS, LOOK_UP, OR_DEFAULT, PICK, picksOf, TESTS, YES } from "@wanderlust/engine/system/value-steps";
import { listWords } from "./field-types";

type Card = Diagram["cards"][number];
type Row = Card["rows"][number];

// The blocks a value is worked out with on a rule, whose ports follow what's connected to them.
const OWN = new Set([LOOK_UP, OR_DEFAULT, PICK, ...TESTS, ...ENDS]);
export const isValueStep = (c: Card) => OWN.has(c.operation ?? "");

const wireAt = (doc: Diagram, card: Card, input: Row) => doc.wires.find((w) => w.target === card.id && w.targetHandle === input.id);
const from = (doc: Diagram, card: Card, input: Row) => { const w = wireAt(doc, card, input); return doc.cards.find((c) => c.id === w?.source)?.rows.find((r) => r.id === w?.sourceHandle)?.type; };
const blank = (name: string, type: string, pick?: string): Row => ({ id: crypto.randomUUID(), group: "Inputs", name, type, ...(pick ? { pick } : {}) });
const ins = (c: Card) => c.rows.filter((r) => r.group === "Inputs");
const enums = (doc: Diagram) => doc.cards.filter((c) => c.kind === "enum");
/** The key and the value of a map, by its type's words. */
const mapHeld = (doc: Diagram, type = "") => mapInWords(type, enums(doc).map((c) => c.name));
const alike = (doc: Diagram, a: string, b: string) => a === b || a === "Any" || b === "Any" || goesAs(doc.cards.filter((c) => c.kind === "entity"), a, b) || goesAs(doc.cards.filter((c) => c.kind === "entity"), b, a);
/** What several of the same thing are: the one all the others are kinds of. */
const common = (doc: Diagram, types: string[]) => types.find((t) => types.every((o) => o === t || (o !== "Boolean" && goesAs(doc.cards, o, t)))) ?? types[0] ?? "Any";

type Case = { is?: Row; gives: Row };
function setCases(card: Card, cases: Case[]) {
  const { value, otherwise } = picksOf(ins(card));
  cases.forEach((c, i) => { if (c.is) { c.is.name = "case " + (i + 1); c.gives.name = "when case " + (i + 1); } });
  card.rows = [value, otherwise, ...cases.flatMap((c) => [...(c.is ? [c.is] : []), c.gives]), ...card.rows.filter((r) => r.group === "Outputs")];
}
/** Whether its cases are connected one by one, and not an enum's values or yes. */
export const ownCases = (card: Card) => (card.operation === PICK ? picksOf(ins(card)).cases.flatMap((c) => (c.is ? [c.is.id] : [])) : []);
export const addPick = (card: Card) => setCases(card, [...picksOf(ins(card)).cases, { is: blank("", "Any"), gives: blank("", "Any") }]);
/** The others keep their ports, so what's connected to them stays. The last one can't go. */
export const removePick = (card: Card, id: string) => { const { cases } = picksOf(ins(card)); if (cases.length > 1) setCases(card, cases.filter((c) => c.is?.id !== id)); };
/** A case for each of its enum's values, one for yes, or the ones that are connected, by what its value is. */
function fillPicks(doc: Diagram, card: Card) {
  const { value, cases } = picksOf(ins(card)), type = from(doc, card, value), known = type === "Any" ? undefined : type;
  const list = enums(doc).find((c) => (known ? c.name === known : c.rows.some((r) => cases.some((x) => x.gives.pick === r.id))));
  const had = (pick: string, name: string) => { const c = cases.find((x) => x.gives.pick === pick); return { gives: c ? { ...c.gives, name } : blank(name, "Any", pick) }; };
  if (list?.rows.length) setCases(card, list.rows.map((r) => had(r.id, "when " + r.name)));
  else if (known === "Boolean") setCases(card, [had(YES, "when yes")]);
  else if (known && cases.some((c) => !c.is)) setCases(card, [{ is: blank("", "Any"), gives: blank("", "Any") }]);
}

/** Its ports after something was connected, let go of or changed. */
export function typeValueStep(doc: Diagram, card: Card) {
  if (TESTS.includes(card.operation!)) {
    // The tests that are connected, and always one more to connect.
    const wired = ins(card).filter((r) => wireAt(doc, card, r)), spare = ins(card).find((r) => !wired.includes(r)) ?? blank("", "Boolean");
    card.rows = [...[...wired, spare].map((r, i) => ({ ...r, name: "test " + (i + 1) })), ...card.rows.filter((r) => r.group === "Outputs")];
    return;
  }
  if (card.operation === PICK) fillPicks(doc, card);
  const rows = ins(card), out = card.rows.find((r) => r.group === "Outputs")!, given = rows.map((r) => from(doc, card, r));
  if (card.operation === LOOK_UP) {
    const map = mapHeld(doc, given[0]);
    rows[0].type = given[0] ?? "Any";
    rows[1].type = given[1] ?? map?.key ?? "Any";
    out.type = map?.value ?? "Any";
  } else if (card.operation === OR_DEFAULT) {
    const all = given.filter((t): t is string => !!t), one = common(doc, all);
    rows.forEach((r, i) => { r.type = given[i] ?? one; });
    out.type = one;
  } else if (card.operation === PICK) {
    const { value, otherwise, cases } = picksOf(rows), answers = [otherwise, ...cases.map((c) => c.gives)];
    value.type = from(doc, card, value) ?? "Any";
    for (const { is } of cases) if (is) is.type = from(doc, card, is) ?? value.type;
    out.type = common(doc, answers.map((r) => from(doc, card, r)).filter((t): t is string => !!t));
    for (const r of answers) r.type = from(doc, card, r) ?? out.type;
  } else {
    rows[0].type = given[0] ?? "Any";
    if (card.operation === "First match") out.type = rows[0].type;
  }
}

/** Why something can't be connected to one of these, or nothing. */
export function valueStepProblem(doc: Diagram, source: Card | undefined, out: Row, t: Card, input: Row): string | undefined {
  const words = listWords(out.type), rows = ins(t), at = rows.findIndex((r) => r.id === input.id);
  if (out.type === "Signal") return "A signal says when something happens. Connect a value here.";
  if (TESTS.includes(t.operation!) || (ENDS.includes(t.operation!) && at === 1)) return out.type === "Boolean" || out.type === "Any" ? undefined : `${t.operation} takes a yes or no, not ${words}.`;
  if (ENDS.includes(t.operation!)) return source?.each ? undefined : `Connect a For each’s current to item.`;
  if (t.operation === LOOK_UP) {
    if (out.type === "Any") return undefined;
    const other = from(doc, t, rows[1 - at]), map = mapHeld(doc, at ? other : out.type), by = at ? out.type : other;
    if (!at && !map) return `Look up takes a map, not ${words}.`;
    if (at && !["Text", ...enums(doc).map((c) => c.name)].includes(out.type)) return `Look up looks for one of an enum’s values, not ${words}.`;
    return map && by && ![map.key, "Text", "Any"].includes(by) ? `This map’s keys are ${map.key}, not ${listWords(by)}.` : undefined;
  }
  const differs = (others: Row[], what: string) => { const o = others.filter((r) => r.id !== input.id).map((r) => from(doc, t, r)).find((x) => x && !alike(doc, x, out.type)); return o && `${what}: ${listWords(o)} and ${words} differ.`; };
  if (t.operation === OR_DEFAULT) return differs(rows, "Use a default takes two of the same type");
  const { value, otherwise, cases } = picksOf(rows), tested = [value, ...cases.flatMap((c) => c.is ?? [])];
  // Another value brings its own cases, so only cases of its own have to go with it.
  return tested.some((r) => r.id === input.id) ? differs(tested, "The value and its cases are the same kind of thing") : differs([otherwise, ...cases.map((c) => c.gives)], "Pick by value gives one type");
}
