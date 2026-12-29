/** What a rule's value blocks are called and how their ports read, for the canvas that draws them and the engine that runs them. */

import { comparisonCalled } from "./comparisons.ts";

const MATH: Record<string, string> = { "+": "Add", "-": "Subtract", "*": "Multiply", "/": "Divide" };
/** What a rule has the platform or the system do. */
export const COMMANDS: Record<string, string> = { "Ask to move": "Move Token", "Change value": "Change Value", "Publish event": "Publish Event", "Give command": "Give Command", Refuse: "Refuse", "Request Roll": "Request Roll", "Interrupt Action": "Interrupt Action", "Set Order": "Set Order" };
/** A block's name on every canvas, where it's saved under another one. */
export const stepTitle = (operation: string, math?: string) => (operation === "Calculate" ? MATH[math ?? "+"] ?? operation : operation === "Join lists" ? "Combine lists" : COMMANDS[operation] ?? operation);

/** Any number of tests, and one yes or no. */
export const TESTS = ["All of", "At least one of", "None of"];
/** What ends a For each on a value: a yes or no, or the one that's found. */
export const ENDS = ["At least one item", "Every item", "No item", "First match"];
/** The output that's yes when a step's one yes or no is a no. */
export const NO = "false";
type Step = { operation?: string; condition?: string; formula?: string; conditionId?: string };
type Out = { id: string; name: string; group: string; type: string };
/** What the one yes or no a step gives is saved as: every canvas calls it true. Nothing when it gives none, or several. */
const answerName = (c: Step) => (c.condition || c.formula || comparisonCalled(c.operation) || TESTS.includes(c.operation ?? "") || (ENDS.includes(c.operation ?? "") && c.operation !== "First match") ? "result" : ({ "Is a": "is", "Is set": "is set" } as Record<string, string>)[c.operation ?? ""]);
export function answersOf<R extends Out>(c: Step & { rows: R[] }): { yes?: R; no?: R } {
  const name = c.conditionId ? undefined : answerName(c), called = (n: string) => c.rows.find((r) => r.group === "Outputs" && r.name === n);
  return name && called(name)?.type === "Boolean" ? { yes: called(name), no: called(NO) } : {};
}
export const PICK = "Pick by value", OR_DEFAULT = "Use a default", LOOK_UP = "Look up", HOW_MANY = "How many";
/** What a Pick by value has a case for when its value is a yes or no. */
export const YES = "yes";

type Port = { pick?: string };
/** A Pick by value's inputs: its value, what it gives otherwise, and each case: a value of an enum's (or yes), or one that's connected (`is`). */
export function picksOf<P extends Port>(inputs: P[]) {
  const [value, otherwise, ...rest] = inputs, cases: { is?: P; gives: P }[] = [];
  for (let i = 0; i < rest.length; i++) cases.push(rest[i]!.pick || !rest[i + 1] ? { gives: rest[i]! } : { is: rest[i]!, gives: rest[++i]! });
  return { value: value!, otherwise: otherwise!, cases };
}
