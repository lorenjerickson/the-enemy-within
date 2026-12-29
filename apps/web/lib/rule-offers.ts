import { alphabetical, byName } from "@wanderlust/contracts";
import type { SystemView } from "@wanderlust/contracts";
import { shapes, type Card } from "./diagram";
import { COMMANDS, stepTitle } from "@wanderlust/engine/system/value-steps";
import type { Kind } from "./condition-graph";
import { heading, KINDS, piecesOf, type Piece } from "./piece-flow";
import { RULE_ONLY, VALUE_NODES, type ValueNode } from "./value-nodes";

/** Something a rule's list adds to its canvas: an enum of the diagram's, one of the system's own pieces, or a step. */
export type RuleOffer = { key: string; group: string; label: string; hint: string; also?: string; enum?: Card; piece?: { kind: Kind; of: Piece }; step?: string; math?: NonNullable<ValueNode["rule"]>["math"] };

const names = (spec: string) => spec.split(",").filter(Boolean).map((p) => p.slice(0, p.lastIndexOf(":"))).join(", ");
const flow = (from: string, to: string) => [from, to && "→ " + to].filter(Boolean).join(" ");

/** Everything a rule can use, by group, with what's looked for: what it can do first, then what every canvas has. */
export function ruleOffers(system: Pick<SystemView, "conditions" | "filters" | "formulas">, cards: Card[], query = ""): [string, RuleOffer[]][] {
  const q = query.trim().toLowerCase();
  const pieces = (kind: Kind) => byName(piecesOf(system, kind)).map((p): RuleOffer => ({ key: kind + ":" + p.id, group: heading(kind), label: p.name, piece: { kind, of: p }, hint: flow(p.inputs.map((i) => i.name).join(", "), "output" in p ? p.output.name : "result") }));
  const all: RuleOffer[] = [
    ...cards.filter((c) => c.kind === "enum").map((c) => ({ key: "enum:" + c.id, group: "Enums", label: c.name || "Untitled", hint: c.rows.map((r) => r.name).join(", "), enum: c })),
    ...KINDS.flatMap(pieces),
    ...[...Object.keys(COMMANDS), ...Object.keys(RULE_ONLY).filter((op) => !(op in COMMANDS))].map((op) => ({ key: "step:" + op, group: op in COMMANDS ? "Commands" : "Steps", label: stepTitle(op), hint: flow(names(shapes[op][0]), names(shapes[op][1])), also: op + (op === "Create" ? " new make" : op === "Change value" ? " mutation" : ""), step: op })),
    ...VALUE_NODES.flatMap(({ title, group, hint, also, rule }) => (rule ? [{ key: "step:" + title, group, label: title, hint: rule.hint ?? hint, ...(also ? { also } : {}), step: rule.step, ...(rule.math ? { math: rule.math } : {}) }] : [])),
  ];
  const out = new Map<string, RuleOffer[]>();
  for (const o of all) if ([o.label, o.hint, o.group, o.also ?? ""].some((s) => s.toLowerCase().includes(q))) out.set(o.group, [...(out.get(o.group) ?? []), o]);
  return [...out].map(([group, of]) => [group, alphabetical(of, (o) => o.label)]);
}
