import type { SystemView } from "@wanderlust/contracts";
import { COMPARISONS } from "@wanderlust/engine/system/comparisons";
import { shapes, type Card } from "./diagram";
import type { Kind } from "./condition-graph";
import { heading, KINDS, piecesOf, type Piece } from "./piece-flow";

/** Something a rule's list adds to its canvas: an enum of the diagram's, one of the system's own pieces, or a step. */
export type RuleOffer = { key: string; group: string; label: string; hint: string; also?: string; enum?: Card; piece?: { kind: Kind; of: Piece }; step?: string };

/** The same words a condition's list has for it. */
const LOOK_UP = "The value a map holds for a key";
/** What a step is called where it's called something else than it's saved as. */
const CALLED: Record<string, string> = { "Change value": "Mutation", Filter: "Filter one, inside a For each" };
const names = (spec: string) => spec.split(",").filter(Boolean).map((p) => p.slice(0, p.lastIndexOf(":"))).join(", ");
const flow = (from: string, to: string) => [from, to && "→ " + to].filter(Boolean).join(" ");

/** Everything a rule can use, by group, with what's looked for. */
export function ruleOffers(system: Pick<SystemView, "conditions" | "filters" | "formulas">, cards: Card[], query = ""): [string, RuleOffer[]][] {
  const q = query.trim().toLowerCase(), byName = <T extends { name: string }>(xs: T[]) => [...xs].sort((a, b) => a.name.localeCompare(b.name));
  const pieces = (kind: Kind) => byName(piecesOf(system, kind)).map((p): RuleOffer => ({ key: kind + ":" + p.id, group: heading(kind), label: p.name, piece: { kind, of: p }, hint: flow(p.inputs.map((i) => i.name).join(", "), "output" in p ? p.output.name : "result") }));
  const all: RuleOffer[] = [
    ...cards.filter((c) => c.kind === "enum").map((c) => ({ key: "enum:" + c.id, group: "Enums", label: c.name || "Untitled", hint: c.rows.map((r) => r.name).join(", "), enum: c })),
    ...KINDS.flatMap(pieces),
    ...Object.entries(shapes).filter(([op]) => !["Enum", "Condition", "Effect"].includes(op)).map(([op, [a, b]]) => {
      const c = COMPARISONS.find((x) => x.title === op);
      return { key: "step:" + op, group: "Steps", label: CALLED[op] ?? op, hint: c?.hint ?? (op === "Look up" ? LOOK_UP : undefined) ?? flow(names(a), names(b)), also: c?.also ?? op, step: op };
    }),
  ];
  const out = new Map<string, RuleOffer[]>();
  for (const o of all) if ([o.label, o.hint, o.group, o.also ?? ""].some((s) => s.toLowerCase().includes(q))) out.set(o.group, [...(out.get(o.group) ?? []), o]);
  return [...out];
}
