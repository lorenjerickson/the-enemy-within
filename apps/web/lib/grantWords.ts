import { RECIPIENT_LABELS, type DeadlineUnit, type Grant, type Veracity } from "@wanderlust/contracts";
import { isModifierTarget, targetLabel } from "@wanderlust/engine/modifiers";

// A grant's words, shared by the server pages and the client forms (a "use client" module's plain functions can't
// be called from the server).
export const VERACITY_LABELS: Record<Veracity, string> = { truth: "The truth", belief: "A belief (sincerely held)", rumor: "A rumour", falsehood: "A falsehood (a lie)" };
const lasting = (g: { lasts: { amount: number; unit: DeadlineUnit } | null }) => (g.lasts ? `for ${g.lasts.amount} ${g.lasts.unit}` : "for good");

/** One grant in a line, as the GM reads it. */
export function grantLine(g: Grant, names: Record<string, string>): string {
  const n = (id: string) => names[id] ?? "Gone";
  const to = RECIPIENT_LABELS[g.to].toLowerCase();
  switch (g.kind) {
    case "item": return `${g.quantity > 1 ? `${g.quantity} × ` : ""}${n(g.item)}, to ${to}`;
    case "modifier": return `${isModifierTarget(g.target) ? targetLabel(g.target) : g.target} ${g.value} ${lasting(g)}, to ${to}`;
    case "knowledge": return `Knowing ${n(g.place.id)}${g.area ? ` (part of it, ${g.area.a.x},${g.area.a.y} to ${g.area.b.x},${g.area.b.y} ft)` : ""}, to ${to}`;
    case "assertion": return `"${g.statement}"${g.holder ? `, from ${g.holder}` : ""}${g.subject ? `, about ${n(g.subject.id)}` : ""} (${VERACITY_LABELS[g.veracity].toLowerCase()}), to ${to}`;
    case "objective": return `The objective ${n(g.objective)}, to ${to}`;
  }
}
