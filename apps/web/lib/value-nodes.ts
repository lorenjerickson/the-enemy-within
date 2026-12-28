import { COMPARISONS } from "@wanderlust/engine/system/comparisons";
import type { GraphNode, In } from "@wanderlust/engine/system/condition-graph";
import { IF_ELSE } from "./cases";

// Everything a value is worked out with, once: its name, its hint and the words it's looked for by are the same on a
// rule, a condition, a filter and a formula. The last three are drawn on the same canvas, so they have the same list.

type Template = Omit<GraphNode, "id" | "x" | "y">;
export type ValueNode = {
  title: string; group: string; hint: string;
  /** Other words it's looked for by, such as what it was called before. */
  also?: string;
  /** What it adds to a condition, a filter or a formula. `block` is one the platform hands over with the system's own. */
  graph?: Template | { block: string };
  /** What it adds to a rule: a step, and what's set on it. */
  rule?: { step: string; math?: "+" | "-" | "*" | "/"; hint?: string };
  /** Why it isn't on all four. */
  why?: string;
};
const open: In = { open: true };
const g = (n: Omit<Template, "in">, ins: number): Template => ({ ...n, in: Array.from({ length: ins }, () => open) });
const on = (group: string, title: string, hint: string, graph: ValueNode["graph"], step: string | ValueNode["rule"] = title, also?: string): ValueNode =>
  ({ group, title, hint, graph, rule: typeof step === "string" ? { step } : step, ...(also ? { also } : {}) });

export const VALUE_NODES: ValueNode[] = [
  on("Combine", "All of", "Yes when every test is yes", g({ kind: "all" }, 0), undefined, "and"),
  on("Combine", "At least one of", "Yes when any test is yes", g({ kind: "any" }, 0), undefined, "or any of"),
  on("Combine", "None of", "Yes when no test is yes. With one test, it means not", g({ kind: "none" }, 0)),
  ...COMPARISONS.map((c) => on("Compare", c.title, c.hint, g({ kind: "compare", op: c.op }, 2), c.title, c.also)),
  on("Branch", IF_ELSE, "Branch on a value: a yes or no for each of an enum's values, or for each case", g({ kind: "cases" }, 2)),
  on("Branch", "Pick by value", "A different answer for each value", g({ kind: "branch", cases: [true] }, 3)),
  on("Branch", "Is set", "Whether there's a value: yes or no, and the value itself", g({ kind: "isset" }, 1)),
  on("Branch", "Use a default", "What to use if not set", g({ kind: "else" }, 2)),
  on("Math", "Add", "first + second: numbers or Dice formulae", g({ kind: "calc", op: "+" }, 2), { step: "Calculate", math: "+" }, "calculate plus sum"),
  on("Math", "Subtract", "first − second: numbers or Dice formulae", g({ kind: "calc", op: "-" }, 2), { step: "Calculate", math: "-" }, "calculate minus"),
  on("Math", "Multiply", "first × second", g({ kind: "calc", op: "*" }, 2), { step: "Calculate", math: "*" }, "calculate times"),
  on("Math", "Divide", "first ÷ second", g({ kind: "calc", op: "/" }, 2), { step: "Calculate", math: "/" }, "calculate"),
  on("Math", "Round", "A whole number: down, up or nearest", g({ kind: "round", pick: "down" }, 1), undefined, "floor ceiling whole integer"),
  on("Math", "Total", "Adds up a list of numbers or of Dice formulae", g({ kind: "total" }, 1), undefined, "sum"),
  on("Math", "Make dice", "count, sides → Dice formula", { block: "diceFrom" }),
  on("Values", "Constant", "A value you type: a number, dice, text, or yes or no", g({ kind: "constant", value: 0 }, 0)),
  on("Values", "Select", "One value of an enum", g({ kind: "select" }, 1)),
  on("Values", "Read property", "One thing a creature, area or item holds", g({ kind: "read", path: [] }, 1)),
  on("Values", "Is a", "Which entity something is, and that entity to read", g({ kind: "isa" }, 1)),
  on("Values", "Look up", "The value a map holds for a key", g({ kind: "lookup" }, 2)),
  on("Collections", "For each", "Takes a collection one item at a time", g({ kind: "each", item: "it" }, 1)),
  on("Collections", "At least one item", "Ends a For each: yes when any item passes", g({ kind: "some" }, 2)),
  on("Collections", "Every item", "Ends a For each: yes when all items pass", g({ kind: "every" }, 2)),
  on("Collections", "No item", "Ends a For each: yes when none pass", g({ kind: "no" }, 2)),
  { group: "Collections", title: "Filter", hint: "Ends a For each: a list of the items that pass", graph: g({ kind: "filter" }, 2), why: "A rule does this with Filter one and Collect, since steps can also run for each item that passes." },
  { group: "Collections", title: "Filter one, inside a For each", hint: "item, condition → passed", rule: { step: "Filter" }, also: "filter", why: "In a condition, a filter or a formula nothing runs for each item: a For each ends in Filter or First match." },
  on("Collections", "First match", "Ends a For each: the first item that passes, or nothing", g({ kind: "first" }, 2)),
  on("Collections", "Collect", "Ends a For each: a list of what each item comes to", g({ kind: "collect" }, 2)),
  on("Collections", "How many", "Counts a collection", g({ kind: "count" }, 1), undefined, "count length"),
  on("Collections", "Combine lists", "One collection from several places", g({ kind: "list" }, 0), { step: "Join lists", hint: "One list from two" }, "join lists"),
  on("From the map", "Position of", "thing → Position", { block: "positionOf" }),
  on("From the map", "Feet between", "from, to → Number", { block: "feetBetween" }, undefined, "distance"),
  on("From the map", "Point toward", "from, toward, feet → Position", { block: "pointToward" }),
  on("From the map", "Point away", "from, away from, feet → Position", { block: "pointAway" }),
];

/** What only a rule has: it says when something happens, or makes it happen. */
export const RULE_ONLY: Record<string, string> = {
  "Request save": "It asks for a roll.", "Change value": "It changes something.", "Apply effect": "It changes something.", "Ask player": "It asks someone.", "Publish event": "It publishes something.", Create: "It makes something new.", "Give command": "It gives a command.", Refuse: "It refuses a command.",
  "Roll dice": "It rolls.", "Only if": "It says when steps run.", "Ask to move": "It moves something.", "Request Roll": "It has someone roll.", "Interrupt Action": "It ends an action.", "Set Order": "It says who comes first.", End: "It ends steps.",
};
