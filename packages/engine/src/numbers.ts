/**
 * Numbers in a system can be fractions (Loren, 2026-12-27). Two rules, each in this one place: what a computer adds to a
 * fraction by itself (0.1 + 0.2 is 0.30000000000000004) is gone after six decimals, and what has to be whole, such as how
 * many dice, is rounded down.
 */
const near = (n: number, to: (x: number) => number) => (Number.isInteger(n) || !Number.isFinite(n) ? n : to(n));
/** A number without a computer's own noise; anything else as it is. */
export const tidy = <T>(v: T): T => (typeof v === "number" ? (near(v, (n) => Math.round(n * 1e6) / 1e6 || 0) as T) : v);
/** Where a whole number is needed: rounded down, toward the smaller number. */
export const whole = (n: number) => Math.floor(tidy(Number(n)));
/** Whether two things are the same, numbers without their noise. */
export const same = (a: unknown, b: unknown) => tidy(a) == tidy(b);

/** The ways a Round block rounds. Halfway between two, nearest goes up. */
export const ROUNDS = ["down", "up", "nearest"] as const;
export type RoundTo = (typeof ROUNDS)[number];
export const rounded = (to: RoundTo, n: unknown) => (n == null ? null : to === "up" ? Math.ceil(tidy(Number(n))) || 0 : to === "nearest" ? whole(tidy(Number(n)) + 0.5) : whole(Number(n)));

/** A drawing from when a number was an Integer, read as it's called now. What's saved stays as it is until it's saved again. */
export function numbered<T>(drawing: T): T {
  if (!/\bInteger\b/.test(JSON.stringify(drawing) ?? "")) return drawing;
  const go = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(go);
    if (!v || typeof v !== "object") return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "type" && typeof x === "string" ? x.replace(/\bInteger\b/g, "Number") : k === "name" && x === "Integer" && (v as { kind?: string }).kind === "primitive" ? "Number" : go(x)]));
  };
  return go(drawing) as T;
}
