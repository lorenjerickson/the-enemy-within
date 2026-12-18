/**
 * F6b3: where a free-movement walk is first cut short, for the GM to settle (docs/spec/f6-tasks.md). Nothing new is
 * decided here: it walks the route in short steps and asks the rules already in the engine at each one: a trigger or
 * hazard it comes into (traps.ts `firedByStep`, with who it's for and how often), a level link it reaches
 * (levelLinks.ts `linkEntered`), or someone coming into view (the caller's sight, from visibility.ts and light.ts).
 * The route is in feet; zones and links are in grid units (1 = 5 ft), as those rules have them.
 */
import { firedByStep, type Zone } from "./traps.ts";
import { linkEntered, type LevelLink } from "./levelLinks.ts";
import type { Allegiance } from "./sides.ts";
import type { Point } from "./visibility.ts";

const FEET = 5; // a grid unit
const STEP = 2.5; // how far apart, in feet, the walk is checked (half a square; zones check in between themselves)

export type WalkStop<Z> = {
  /** Where the walker stops (feet). */
  at: Point;
  /** The walk up to there (its first point where it started) and the rest of it (its first point the stop). */
  done: Point[];
  rest: Point[];
  cause: { kind: "zone"; zone: Z } | { kind: "link"; link: LevelLink } | { kind: "seen"; who: string[] };
};

/**
 * The first place along `path` a walk is cut short, or null when it gets there. `sees` (a party token's) gives who it
 * sees from a spot; someone it didn't see where it started, coming into view, stops it.
 */
export function firstStop<Z extends Zone>(path: Point[], o: {
  zones: Z[]; links: LevelLink[]; token: number; side: Allegiance; sees?: (at: Point) => string[];
}): WalkStop<Z> | null {
  if (path.length < 2) return null;
  const grid = (p: Point) => ({ x: p.x / FEET, y: p.y / FEET });
  const corner = (p: Point) => ({ x: p.x / FEET - 0.5, y: p.y / FEET - 0.5 }); // levelLinks takes a token's corner
  const known = new Set(o.sees?.(path[0]!) ?? []);
  let from = path[0]!;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / STEP));
    for (let k = 1; k <= n; k++) {
      const to = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
      const stop = (cause: WalkStop<Z>["cause"]): WalkStop<Z> => ({
        at: to, done: [...path.slice(0, i), to], rest: k === n ? [to, ...path.slice(i + 1)] : [to, ...path.slice(i)], cause,
      });
      const zone = firedByStep(o.zones, o.token, o.side, grid(from), grid(to))[0];
      if (zone) return stop({ kind: "zone", zone });
      const link = linkEntered(o.links, corner(from), corner(to));
      if (link) return stop({ kind: "link", link });
      if (o.sees) {
        const now = o.sees(to).filter((x) => !known.has(x));
        if (now.length) return stop({ kind: "seen", who: now });
      }
      from = to;
    }
  }
  return null;
}
