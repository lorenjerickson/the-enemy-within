import type { HeldLine, HeldValue } from "@wanderlust/contracts";
import type { Spot } from "./level-board";

const tenth = (n: number) => Math.round(n * 10) / 10, same = (a: Spot, b: Spot) => a.x === b.x && a.y === b.y, apart = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y);

/** The points of the line in a field, when there's one. */
export const lineIn = (v: HeldValue | undefined): Spot[] | null => (v && typeof v === "object" && "points" in v && Array.isArray(v.points) && v.points.length > 1 ? (v as HeldLine).points : null);
/** The nearest point of a line's pieces to this one. */
function onto(p: Spot, a: Spot, b: Spot): Spot {
  const x = b.x - a.x, y = b.y - a.y, all = x * x + y * y, t = all ? Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y) / all)) : 0;
  return { x: a.x + x * t, y: a.y + y * t };
}
/** Where a point goes when it's this close to another line: to that one's corner, or else onto it, so that walls meet and a door is in its wall. */
export function snapped(p: Spot, lines: Spot[][], reach: number): Spot {
  const nearest = (all: Spot[]) => all.map((q) => ({ q, far: apart(p, q) })).filter((x) => x.far <= reach).sort((a, b) => a.far - b.far)[0]?.q;
  const at = nearest(lines.flat()) ?? nearest(lines.flatMap((l) => l.slice(1).map((b, i) => onto(p, l[i]!, b)))) ?? p;
  return { x: tenth(at.x), y: tenth(at.y) };
}
/** Without a corner that's in the same place as the one before it. */
export const joined = (points: Spot[]): Spot[] => points.filter((p, i) => !i || !same(p, points[i - 1]!));
/** Where a line can be taken hold of: at each corner, and between two, where pulling makes another. */
export const cornersAndMiddles = (points: Spot[]): { grip: string; at: Spot; does: string }[] => [
  ...points.slice(1).map((b, i) => ({ grip: `between ${i}`, at: { x: (points[i]!.x + b.x) / 2, y: (points[i]!.y + b.y) / 2 }, does: "Add a corner" })),
  ...points.map((at, i) => ({ grip: `corner ${i}`, at, does: "Move this corner; onto the next one to take it away" }))];
/** The line with that corner there, or with a new one. One left with a single point is as it was. */
export function bent(points: Spot[], grip: string, to: Spot): Spot[] {
  const [what, n] = grip.split(" "), i = Number(n), next = joined(what === "corner" ? points.with(i, to) : points.toSpliced(i + 1, 0, to));
  return next.length > 1 ? next : points;
}
/** The line moved this far, and no farther than keeps all of it on the picture. */
export function shifted(points: Spot[], by: Spot, across: number, down: number): Spot[] {
  const held = (d: number, all: number[], most: number) => Math.min(Math.max(d, -Math.min(...all)), most - Math.max(...all)), dx = held(by.x, points.map((p) => p.x), across), dy = held(by.y, points.map((p) => p.y), down);
  return points.map((p) => ({ x: tenth(p.x + dx), y: tenth(p.y + dy) }));
}
/** Halfway along it, where its name goes. */
export function halfway(points: Spot[]): Spot {
  let left = points.slice(1).reduce((sum, p, i) => sum + apart(points[i]!, p), 0) / 2;
  for (const [i, b] of points.slice(1).entries()) { const a = points[i]!, d = apart(a, b); if (d >= left && d) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d }; left -= d; }
  return points[0]!;
}
