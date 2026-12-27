import { tidy, whole } from "./numbers.ts";

/** Min/max of a dice formula like "2d6", "d8-1" or "3d4+2" (also plain numbers like "+2"). */
export function diceRange(formula: string): { min: number; max: number } {
  const m = formula.replace(/\s/g, "").match(/^([+-]?)(\d*)d(\d+)([+-]\d+)?$/i);
  if (!m) {
    const n = Number(formula) || 0;
    return { min: n, max: n };
  }
  const sign = m[1] === "-" ? -1 : 1;
  const count = Number(m[2] || 1);
  const sides = Number(m[3]);
  const flat = Number(m[4] ?? 0);
  const [lo, hi] = [count + flat, count * sides + flat].map((v) => v * sign);
  return { min: Math.min(lo, hi), max: Math.max(lo, hi) };
}

/** Combined formula and range of several formulas, e.g. "3d4 + 2d6" = 5–24. */
export function sumDice(formulas: string[]): { formula: string; min: number; max: number } {
  const ranges = formulas.map(diceRange);
  return {
    formula: formulas.join(" + ").replace(/\+ -/g, "- "),
    min: ranges.reduce((s, r) => s + r.min, 0),
    max: ranges.reduce((s, r) => s + r.max, 0),
  };
}

// Dice a player has already thrown (in order), used by rollDice before any random ones: a planned attack's dice
// rolled with the plan are spent when the attack lands. A die that doesn't fit (wrong sides) is rolled afresh.
let thrown: number[] | null = null;

/** Runs `f` with these dice to draw on first (any left over are ignored). */
export function usingDice<T>(dice: number[] | undefined, f: () => T): T {
  const before = thrown;
  thrown = dice ? [...dice] : null;
  try {
    return f();
  } finally {
    thrown = before;
  }
}

const die = (sides: number) => {
  if (thrown?.length && Number.isInteger(thrown[0]) && thrown[0] >= 1 && thrown[0] <= sides) return thrown.shift()!;
  thrown = null; // out of step: the rest are random
  return 1 + Math.floor(rng() * sides);
};

// Where random dice come from: Math.random, or a seeded sequence so a round can be worked out again (after the GM
// settles a contested move) with exactly the same dice.
let rng: () => number = Math.random;

/** Runs `f` with random dice drawn from a sequence fixed by `seed` (mulberry32). */
export function withSeed<T>(seed: number, f: () => T): T {
  const before = rng;
  let a = seed >>> 0;
  rng = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return f();
  } finally {
    rng = before;
  }
}

/** Rolls a dice formula such as "1d20+2" or "3d4 + 2d6 - 1" and returns the total. */
export function rollDice(formula: string): number {
  const terms = formula.replace(/\s/g, "").match(/[+-]?[^+-]+/g);
  if (!terms) throw new Error(`Not a dice formula: ${formula}`);
  return terms.reduce((total, term) => {
    const m = term.match(/^([+-]?)(?:(\d*)d(\d+)|(\d+))$/i);
    if (!m) throw new Error(`Not a dice formula: ${formula}`);
    const sign = m[1] === "-" ? -1 : 1;
    if (m[4]) return total + sign * Number(m[4]);
    let sum = 0;
    for (let i = 0; i < Number(m[2] || 1); i++) sum += die(Number(m[3]));
    return total + sign * sum;
  }, 0);
}

/**
 * F3c2: rolls a dice formula die by die, for showing each die as it lands (a player's health roll): the dice in order
 * with their sides, the number added (or taken), and the total (never below 1: a maximum is never zero or negative).
 */
export function rollEach(formula: string): { dice: { sides: number; value: number }[]; plus: number; total: number } {
  const terms = formula.replace(/\s/g, "").match(/[+-]?[^+-]+/g);
  if (!terms) throw new Error(`Not a dice formula: ${formula}`);
  const dice: { sides: number; value: number }[] = [];
  let total = 0, plus = 0;
  for (const term of terms) {
    const m = term.match(/^([+-]?)(?:(\d*)d(\d+)|(\d+))$/i);
    if (!m) throw new Error(`Not a dice formula: ${formula}`);
    const sign = m[1] === "-" ? -1 : 1;
    if (m[4]) { plus += sign * Number(m[4]); total += sign * Number(m[4]); continue; }
    for (let i = 0; i < Number(m[2] || 1); i++) {
      const value = die(Number(m[3]));
      dice.push({ sides: Number(m[3]), value: sign * value });
      total += sign * value;
    }
  }
  return { dice, plus, total: Math.max(1, total) };
}

/** F3c2: the total of dice already rolled for a formula (its number added on), never below 1. */
export function totalOf(formula: string, rolled: number[]): number {
  const plus = (formula.replace(/\s/g, "").match(/[+-]?[^+-]+/g) ?? []).filter((t) => /^[+-]?\d+$/.test(t)).reduce((a, t) => a + Number(t), 0);
  return Math.max(1, rolled.reduce((a, v) => a + v, 0) + plus);
}

// ── A dice formula as a value: a list of terms, each dice or a flat number, written "2d6 + 1d4 + 1 + 2". ──

type Term = { minus: boolean; count?: number; sides?: number; flat?: number };
function termsOf(formula: unknown): Term[] | undefined {
  const text = String(tidy(formula) ?? 0).replace(/\s/g, "");
  if (!/^[+-]?(\d*d[1-9]\d*|\d+(\.\d+)?)([+-](\d*d[1-9]\d*|\d+(\.\d+)?))*$/i.test(text)) return undefined;
  return [...text.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+(?:\.\d+)?))/gi)].map(([, sign, count, sides, flat]) =>
    ({ minus: sign === "-", ...(flat === undefined ? { count: Number(count || 1), sides: Number(sides) } : { flat: Number(flat) }) }));
}
const known = (formula: unknown): Term[] => { const t = termsOf(formula); if (!t) throw new Error(`Not a dice formula: ${String(formula)}`); return t; };
const said = (t: Term) => (t.flat === undefined ? `${t.count}d${t.sides}` : String(t.flat));
/** The terms as one formula, each kept as it is. One that's nothing is left out. */
const written = (terms: Term[]) => terms.filter((t) => t.flat ?? t.count).map((t, i) => (i ? (t.minus ? " - " : " + ") : t.minus ? "-" : "") + said(t)).join("") || "0";

/** Whether something is a dice formula, as a field holds one. */
export const isDice = (v: unknown): v is string => typeof v === "string" && !!termsOf(v);
/** One with dice in it, not only a number. */
export const hasDice = (v: unknown): v is string => isDice(v) && /d/i.test(v);
/** Formulas and numbers put together into one formula, every term its own. None is 0. */
export const addDice = (all: unknown[]): string => written(all.flatMap(known));
/** One formula or number less another. */
export const takeDice = (from: unknown, less: unknown): string => written([...known(from), ...known(less).map((t) => ({ ...t, minus: !t.minus }))]);
/** So many dice of so many sides, both whole. */
export const diceFrom = (count: number, sides: number): string => (whole(count) > 0 && whole(sides) > 0 ? `${whole(count)}d${whole(sides)}` : "0");
/** A formula thrown: what each term came to, with its dice, and what they come to together, whatever that is. */
export function throwDice(formula: unknown) {
  const text = addDice([formula]);
  const terms = known(text).map((t) => {
    const faces = t.flat === undefined ? Array.from({ length: t.count! }, () => die(t.sides!)) : undefined;
    const value = faces ? faces.reduce((a, v) => a + v, 0) : t.flat!;
    return { term: (t.minus ? "-" : "") + said(t), ...(faces ? { faces } : {}), value: t.minus && value ? -value : value };
  });
  return { formula: text, terms, total: tidy(terms.reduce((a, t) => a + t.value, 0)) };
}
