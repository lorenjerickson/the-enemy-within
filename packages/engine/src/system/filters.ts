/**
 * Filters: a system's named picks from a list (Loren, 2026-12-24). Each is a formula of the system: a list, the test
 * each thing in it is put to, and whether every match comes back or only the first.
 */
import { parse, type Node } from "./expr.ts";
import type { Bundle } from "./interpreter.ts";
import { answerOf, blank, blankValue, canvasType, conditionUsers, formulas, inputsOf, metaOf, names, outputOf, parts, pickOf, rowsOf, sigsOf, testNode, testOf, valueNode, valueOf, withPiece, withoutPiece, words, yesnoOf, listOf,
  type Fact, type Input, type Need, type Saved, type Test, type Value } from "./conditions.ts";

export type FilterExample = { name: string; facts: Record<string, Fact>; keep: string[] };
export type FilterDraft = { name: string; inputs: Input[]; list: Value; item: string; test: Test | null; first: boolean; examples: FilterExample[] };
export type FilterResult = { got: string[] | null; passes: boolean; items: { key: string; words: string }[]; need: Need | null; asked: Need[]; why?: string };

export function filtersOf(b: Bundle) {
  const called = names(b), yes = yesnoOf(b);
  return sigsOf(b, "filter").map((sig) => {
    const { id } = parts(sig), meta = metaOf(b, sig, "filter")!, n = pickOf(parse(formulas(b)[sig]!.expr))!, inputs = inputsOf(b, sig), as = Object.fromEntries(inputs.map((i) => [i.id, i.name]));
    const list = valueOf(n.list), test = testOf(n.test, yes);
    return {
      id, name: meta.name, inputs: inputs.map((i) => ({ ...i, canvas: canvasType(b, i.type) })), output: outputOf(b, sig), item: n.item, first: n.first,
      ...(list && test ? { list, test } : { list: null, test: null }),
      rows: [{ depth: 0, text: `From ${words(n.list, called, as)}` }, { depth: 0, text: n.first ? "The first where" : "Every one where" }, ...rowsOf(n.test, called, { ...as, [n.item]: "it" }, 1)],
      usedBy: conditionUsers(b, id),
      examples: ((meta.examples ?? []) as unknown as FilterExample[]).map((example) => ({ example, result: runFilterExample(b, id, example) })),
    };
  });
}

/** The system with this filter added (no id), or changed. */
export function withFilter(b: Bundle, draft: FilterDraft, id?: string): Saved {
  const node: Node | "blank" | null = !draft.test ? null : blankValue(draft.list) || blank(draft.test) ? "blank"
    : { t: "call", opt: false, f: { t: "get", o: valueNode(draft.list), k: draft.first ? "find" : "filter", opt: false }, args: [{ t: "arrow", params: [draft.item], body: testNode(draft.test) }] };
  const was = id ? filtersOf(b).find((f) => f.id === id) : undefined, next = withPiece(b, "filter", draft, node, (n) => { const p = pickOf(n); return !!p && !!valueOf(p.list) && !!testOf(p.test, () => true); }, id);
  // What uses it was built for what it gives: a list of these, or one.
  if (next.ok && was?.usedBy.length) {
    const now = filtersOf(next.bundle).find((f) => f.id === id)!;
    if (now.output.type !== was.output.type) return { ok: false, problems: [`${was.name} is used by ${was.usedBy.join("; ")}, so what it gives can't change.`] };
  }
  return next;
}
export const withoutFilter = (b: Bundle, id: string) => withoutPiece(b, "filter", id);

/** A filter run on an example: which of the things in its list it keeps. */
export function runFilterExample(b: Bundle, id: string, ex: Pick<FilterExample, "facts" | "keep">): FilterResult {
  const sig = Object.keys(formulas(b)).find((s) => parts(s).id === id)!, n = pickOf(parse(formulas(b)[sig]!.expr))!;
  const r = answerOf(b, id, ex.facts, listOf(b, n.list, inputsOf(b, sig)));
  const got = r.need || r.why ? null : (n.first ? (r.got ? [r.got] : []) : r.got as unknown[]).map(r.keyOf);
  return { got, passes: !!got && got.length === ex.keep.length && got.every((k) => ex.keep.includes(k)), items: r.items, need: r.need, asked: r.asked, ...(r.why ? { why: r.why } : {}) };
}
export function tryFilter(b: Bundle, draft: FilterDraft, ex: Pick<FilterExample, "facts" | "keep">, id?: string): { ok: true; result: FilterResult } | { ok: false; problems: string[] } {
  const next = withFilter(b, draft, id);
  return next.ok ? { ok: true, result: runFilterExample(next.bundle, next.id, ex) } : next;
}
