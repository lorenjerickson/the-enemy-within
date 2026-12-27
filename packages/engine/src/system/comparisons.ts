import { same, tidy } from "../numbers.ts";

/** The six ways two things are compared (Loren, 2026-12-27), each a block of its own on every canvas: what goes in, a yes or no out, and both operands passed on. */
export type CompareOp = "==" | "!=" | ">" | ">=" | "<" | "<=" | "in" | "not in";
export type Comparison = { op: CompareOp; title: string; /** What it is with "or equal to". */ inclusive?: CompareOp; inputs: [string, string]; hint: string; /** Other words it's looked for by. */ also: string };
export const COMPARISONS: Comparison[] = [
  { op: ">", inclusive: ">=", title: "Greater than", inputs: ["first", "second"], hint: "Yes when first is more than second", also: "compare > >= at least" },
  { op: "<", inclusive: "<=", title: "Less than", inputs: ["first", "second"], hint: "Yes when first is less than second", also: "compare < <= at most" },
  { op: "==", title: "Equal to", inputs: ["first", "second"], hint: "Yes when both are the same", also: "compare equals = ==" },
  { op: "!=", title: "Not equal to", inputs: ["first", "second"], hint: "Yes when they differ", also: "compare equals is not !=" },
  { op: "in", title: "In", inputs: ["item", "collection"], hint: "Yes when the collection has the item", also: "compare contains is one of list" },
  { op: "not in", title: "Not in", inputs: ["item", "collection"], hint: "Yes when the collection doesn't have the item", also: "compare contains is not one of list" },
];
export const comparisonOf = (op: string | undefined) => COMPARISONS.find((c) => c.op === op || c.inclusive === op);
export const isInclusive = (op: string | undefined) => COMPARISONS.some((c) => c.inclusive === op);
export const comparisonCalled = (title: string | undefined) => COMPARISONS.find((c) => c.title === title);
export const isIn = (c: Comparison) => c.op === "in" || c.op === "not in";

/** Whether it's so. With either side missing, it never is. */
export function compared(op: CompareOp, a: unknown, b: unknown): boolean {
  if (a == null || b == null) return false;
  const x = tidy(a as number), y = tidy(b as number);
  switch (op) {
    case ">": return x > y; case ">=": return x >= y; case "<": return x < y; case "<=": return x <= y;
    case "==": return same(a, b); case "!=": return !same(a, b);
    case "in": case "not in": return Array.isArray(b) && b.some((i) => i != null && same(i, a)) === (op === "in");
  }
}
