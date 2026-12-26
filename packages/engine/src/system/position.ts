/**
 * Where things are: a position is a point on the map, in feet, and needn't be a whole number. It says what it is under
 * `$is`, as every thing that can be one of several does. The platform says where a thing is under `$at`, a name no
 * field can have. Working out a route, and what's in the way of one, is the platform's.
 */
export type Position = { $is: "position"; x: number; y: number };
type Point = { x: number; y: number };

const point = (p: unknown): Point | undefined => { const { x, y } = (p ?? {}) as Partial<Point>; return typeof p === "object" && Number.isFinite(x) && Number.isFinite(y) ? { x: x!, y: y! } : undefined; };
const tidy = (n: number) => Math.round(n * 1e6) / 1e6;
const at = (x: number, y: number): Position => ({ $is: "position", x: tidy(x), y: tidy(y) });
export const isPosition = (x: unknown) => !!point(x) && (x as Partial<Position>).$is === "position";

/** Where something is, or nothing when it isn't on the map. */
export const positionOf = (thing: unknown): Position | null => { const p = point((thing as { $at?: unknown } | null)?.$at); return p ? at(p.x, p.y) : null; };
/** The feet between two positions in a straight line, rounded up: what's within 5 is never more than 5 away. */
export const feetBetween = (a: unknown, b: unknown): number | null => { const p = point(a), q = point(b); return p && q ? Math.ceil(tidy(Math.hypot(q.x - p.x, q.y - p.y))) : null; };

const along = (from: unknown, other: unknown, feet: unknown, away: boolean): Position | null => {
  const p = point(from), q = point(other), far = Math.max(0, Number(feet ?? 0));
  if (!p || !q) return null;
  const apart = Math.hypot(q.x - p.x, q.y - p.y), go = away ? -far : Math.min(far, apart);
  return apart ? at(p.x + ((q.x - p.x) * go) / apart, p.y + ((q.y - p.y) * go) / apart) : at(p.x, p.y); // no direction: it stays
};
/** So many feet from one position toward another, never past it. */
export const pointToward = (from: unknown, to: unknown, feet: unknown) => along(from, to, feet, false);
/** So many feet from one position, straight away from another. */
export const pointAway = (from: unknown, other: unknown, feet: unknown) => along(from, other, feet, true);
