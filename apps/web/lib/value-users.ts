import type { Diagram } from "@wanderlust/contracts";
import { casesOf, IF_ELSE } from "./cases";

type Card = Diagram["cards"][number];

/** What on the canvas uses an enum's value, in words: rules that pick it or do something for it, and entities that start with it or with something under it. */
export function valueUsers(doc: Diagram, id: string): string[] {
  const wired = (row?: string) => !!row && doc.wires.some((w) => w.sourceHandle === row || w.targetHandle === row);
  const uses = (c: Card) => c.pick === id || c.rows.some((r) => r.pick === id && wired(r.id)) || (c.operation === IF_ELSE && casesOf(c).cases.some((k) => k.is.pick === id && wired(k.then?.id)));
  /** The rule a step is part of: what it's connected to, back to where that rule starts. */
  function ruleOf(step: Card) {
    const near = new Set([step.id]);
    for (const at of near) for (const w of doc.wires) if (w.source === at) near.add(w.target); else if (w.target === at) near.add(w.source);
    const steps = doc.cards.filter((c) => c.kind === "step" && near.has(c.id));
    return steps.find((c) => c.rule)?.name;
  }
  const rules = new Set(doc.cards.filter((c) => c.kind === "step" && uses(c)).map((c) => ruleOf(c)).map((name) => (name ? "the rule " + name : "a rule")));
  const starts = doc.cards.filter((c) => Object.entries(c.values ?? {}).some(([key, v]) => v === id || key.endsWith("/" + id))).map((c) => c.name);
  return [...rules, ...starts.map((name) => name + "'s starting values")];
}
