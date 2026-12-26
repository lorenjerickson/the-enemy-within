/**
 * Formulas (Loren, 2026-12-26): what something comes to, worked out from named inputs, as one closed block a rule can use.
 * Each is a formula of the system, drawn as a graph like a condition or a filter, that ends in one result of any type.
 * It never rolls, changes or publishes anything. The formulas a system was written with have no drawing and stay as they are.
 */
import { graphOf, withLayout, type Graph } from "./condition-graph.ts";
import { calledIn, canvasType, conditionUsers, formulas, inputsOf, metaOf, outputOf, parts, rowsOf, sigsOf, withGraph, withoutPiece, type Input, type Saved } from "./conditions.ts";
import { parse } from "./expr.ts";
import type { Bundle } from "./interpreter.ts";

export type FormulaDraft = { name: string; inputs: Input[]; graph: Graph | null };

export function drawnFormulasOf(b: Bundle) {
  const called = calledIn(b);
  return sigsOf(b, "formula").map((sig) => {
    const { id } = parts(sig), meta = metaOf(b, sig, "formula")!, n = parse(formulas(b)[sig]!.expr), inputs = inputsOf(b, sig), drawn = graphOf(n, inputs.map((i) => i.id), meta.enums);
    return { id, name: meta.name, inputs: inputs.map((i) => ({ ...i, canvas: canvasType(b, i.type) })), output: outputOf(b, sig), graph: drawn && withLayout(drawn, meta.layout),
      rows: rowsOf(n, called, Object.fromEntries(inputs.map((i) => [i.id, i.name]))), usedBy: conditionUsers(b, id), examples: [] };
  });
}

/** The system with this formula added (no id), or changed. What uses it was built for what it gives. */
export function withFormula(b: Bundle, draft: FormulaDraft, id?: string): Saved {
  const was = id ? drawnFormulasOf(b).find((f) => f.id === id) : undefined, next = withGraph(b, "formula", { ...draft, examples: [] }, id);
  return next.ok && was?.usedBy.length && drawnFormulasOf(next.bundle).find((f) => f.id === id)!.output.type !== was.output.type
    ? { ok: false, problems: [`${was.name} is used by ${was.usedBy.join("; ")}, so what it gives can't change.`] } : next;
}
export const withoutFormula = (b: Bundle, id: string) => withoutPiece(b, "formula", id);
