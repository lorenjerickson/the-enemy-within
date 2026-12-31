import { fieldLabel } from "./field-labels";
import type { Diagram } from "@wanderlust/contracts";
import { lineage, writeTarget } from "@wanderlust/contracts/diagram";
import type { Card } from "./diagram-types";

export type EffectDraft = NonNullable<Diagram["effects"]>[number];
export function blankEffect(name = ""): EffectDraft {
  return { id: crypto.randomUUID(), name, applySaveAttr: "", applySaveDc: null,
    applySaveOutcome: "negates", modifiers: [], duration: null };
}
export function poisonDraft(library: EffectDraft[]) {
  let name = "Poisoned";
  for (let i = 2; library.some((d) => d.name.toLowerCase() === name.toLowerCase()); i++) name = "Poisoned (" + i + ")";
  return { ...blankEffect(name), applySaveAttr: "fortitude" as const };
}
export function modifierText(m: EffectDraft["modifiers"][number]) {
  return m.kind === "boost" ? m.target + " " + (Number(m.value) > 0 ? "+" : "") + m.value : m.roll + " · " + m.mode;
}
export function effectText(def: EffectDraft) {
  const duration = def.duration;
  const time = !duration ? "duration unset" : typeof duration === "string" ? duration : duration.n + " " + duration.unit;
  const save = (def.applySaveAttr || "attribute unset") + " DC " + (def.applySaveDc ?? "unset");
  const incomplete = !duration || !def.modifiers.length || !def.applySaveAttr || def.applySaveDc === null;
  return (incomplete ? "Incomplete · " : "") + save + " · " + time + " · " +
    (def.modifiers.map(modifierText).join(", ") || "modifiers unset");
}
export function effectFor(doc: Diagram, card: Card) {
  const port = card.rows.find((r) => r.name === "effect" && r.group === "Inputs");
  const wire = doc.wires.find((w) => w.target === card.id && w.targetHandle === port?.id);
  const id = card.effectId ?? doc.cards.find((c) => c.id === wire?.source)?.effectId;
  return doc.effects?.find((d) => d.id === id);
}
export function actionDetail(doc: Diagram, card: Card) {
  if (card.action === "write") {
    const m = card.mutation, target = writeTarget(doc, card);
    const field = target && lineage(doc.cards, target).flatMap((c) => c.rows).find((r) => r.id === m?.field);
    if (m && "held" in m && field && target) return `${target.name}.${fieldLabel(target, field)} ${m.way === "nothing" ? "becomes nothing" : (m.way === "becomes" ? "becomes" : m.way + "s") + " the connected value"}`;
    return m && !("held" in m) && field && target ? target.name + "." + fieldLabel(target, field) + " " + m.way + " " + (doc.wires.some((w) => w.target === card.id && w.targetHandle === card.rows.find((r) => r.name === "value")?.id) ? "the connected value" : m.value) : "Choose a field and value";
  }
  const def = effectFor(doc, card);
  if (!def) return "Connect an Effect";
  return (card.effectId ? "" : def.name + " · ") + effectText(def);
}
