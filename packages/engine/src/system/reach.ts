/**
 * How far an area gets before a line stops it. It goes straight out from where the area is: a cone's point, a line's start,
 * the middle of a circle or a rectangle. A line that lies along a longer one takes its place there, so an open door lets
 * through what its wall would stop.
 */
import { type Area, sizesOf } from "./area.ts";

type Spot = { x: number; y: number };
export type Side = [Spot, Spot];
/** A line on a level, and whether it stops what's asked about. */
export type Barrier = { line: Spot[]; stops: boolean };

/** How near one line has to be to another to lie along it: a spot is kept to a tenth. */
const ALONG = 0.15, NEAR = 1e-6, BESIDE = 1e-5;
const apart = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y), sides = (line: Spot[]): Side[] => line.slice(1).map((p, i) => [line[i]!, p]), long = (line: Spot[]) => sides(line).reduce((n, [a, b]) => n + apart(a, b), 0);
const between = ([a, b]: Side, t: number): Spot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** What's left of a side where another doesn't lie along it. */
function without(side: Side, other: Side): Side[] {
  const [a, b] = side, far = apart(a, b), x = (b.x - a.x) / far, y = (b.y - a.y) / far;
  if (!far) return [];
  const at = other.map((p) => ({ along: (p.x - a.x) * x + (p.y - a.y) * y, off: Math.abs((p.x - a.x) * y - (p.y - a.y) * x) }));
  const from = Math.min(at[0]!.along, at[1]!.along), to = Math.max(at[0]!.along, at[1]!.along);
  if (at.some((p) => p.off > ALONG) || to - from <= ALONG || to <= 0 || from >= far) return [side];
  return [...(from > NEAR ? [[a, between(side, from / far)] as Side] : []), ...(to < far - NEAR ? [[between(side, to / far), b] as Side] : [])];
}
/** What's left of a line where none of these lies along it. */
export const leftOf = (line: Spot[], others: Spot[][]): Side[] => others.flatMap(sides).reduce((left, o) => left.flatMap((s) => without(s, o)), sides(line));
/** The sides that stop it, with a gap wherever a line that doesn't lies along a longer one that does. */
export function stopping(lines: Barrier[]): Side[] {
  const through = lines.filter((l) => !l.stops);
  return lines.filter((l) => l.stops).flatMap((l) => leftOf(l.line, through.filter((o) => long(o.line) <= long(l.line) + ALONG).map((o) => o.line)));
}

/** The sides of ground that stops it, given its corners, or its middle and how far it goes when it's round. What's in it gets no farther than its edge, and what isn't doesn't get in. */
export const around = (edge: Spot[] | { x: number; y: number; radius: number }): Side[] => { const all = Array.isArray(edge) ? edge : Array.from({ length: 48 }, (_, i) => ({ x: edge.x + edge.radius * Math.cos((i * Math.PI) / 24), y: edge.y + edge.radius * Math.sin((i * Math.PI) / 24) })); return all.map((p, i) => [p, all[(i + 1) % all.length]!]); };

/** How far along a ray it meets a side, if it does. One right where the ray starts is behind it. */
function meets(from: Spot, x: number, y: number, [a, b]: Side): number | null {
  const sx = b.x - a.x, sy = b.y - a.y, across = x * sy - y * sx;
  if (Math.abs(across) < 1e-12) return null;
  const t = ((a.x - from.x) * sy - (a.y - from.y) * sx) / across, u = ((a.x - from.x) * y - (a.y - from.y) * x) / across;
  return t > NEAR && u >= -1e-9 && u <= 1 + 1e-9 ? t : null;
}
/**
 * The outline of what an area reaches, or for a line where it starts and ends; null when nothing stops it, so it's all of
 * itself, or when it isn't anywhere or its sizes aren't said.
 */
export function reached(area: Area, stops: Side[]): Spot[] | null {
  if (area.x == null || area.y == null || sizesOf(area.shape).some((k) => area[k] == null)) return null;
  const from = { x: area.x, y: area.y }, faces = ((area.facing ?? 0) * Math.PI) / 180, l = area.length ?? 0, w = area.width ?? 0, r = area.radius ?? 0, open = area.shape === "cone" ? Math.atan2(w / 2, l) : Math.PI;
  /** How far the area goes, that much of a turn from the way it faces. */
  const goes = (turn: number) => (area.shape === "circle" ? r : area.shape === "line" ? l : area.shape === "cone" ? l / Math.cos(turn) : Math.min(l / 2 / Math.abs(Math.cos(turn)), w / 2 / Math.abs(Math.sin(turn))));
  const most = area.shape === "circle" ? r : area.shape === "line" ? l : area.shape === "cone" ? Math.hypot(l, w / 2) : Math.hypot(l, w) / 2;
  const near = stops.filter(([a, b]) => { const far = apart(a, b), t = far ? Math.min(Math.max(((from.x - a.x) * (b.x - a.x) + (from.y - a.y) * (b.y - a.y)) / (far * far), 0), 1) : 0; return apart(from, between([a, b], t)) < most; });
  const turnTo = (p: Spot) => { const t = Math.atan2(p.y - from.y, p.x - from.x) - faces; return Math.atan2(Math.sin(t), Math.cos(t)); };
  const spot = (turn: number, far: number): Spot => ({ x: from.x + far * Math.cos(faces + turn), y: from.y + far * Math.sin(faces + turn) });
  let cut = false;
  const ray = (turn: number): Spot => {
    const all = goes(turn);
    let far = all;
    for (const s of near) { const t = meets(from, Math.cos(faces + turn), Math.sin(faces + turn), s); if (t !== null && t < far) far = t; }
    if (far < all - NEAR) cut = true;
    return spot(turn, far);
  };
  if (area.shape === "line") { const end = ray(0); return cut ? [from, end] : null; }
  // Wherever its outline can turn: its own corners, the ends of what stops it, and where that crosses its edge or another.
  const corner = Math.atan2(w, l), own = area.shape === "circle" ? Array.from({ length: 180 }, (_, i) => -Math.PI + (i * Math.PI) / 90) : area.shape === "cone" ? [-open, open] : [corner, -corner, Math.PI - corner, corner - Math.PI];
  const edge: Side[] = area.shape === "circle" ? [] : area.shape === "cone" ? [[spot(-open, goes(open)), spot(open, goes(open))]] : own.slice(0).sort((a, b) => a - b).map((t, i, all) => [spot(t, goes(t)), spot(all[(i + 1) % 4]!, goes(all[(i + 1) % 4]!))]);
  const crossing = near.flatMap((s, i): Spot[] => {
    const [a, b] = s, far = apart(a, b), x = (b.x - a.x) / far, y = (b.y - a.y) / far;
    const others = [...edge, ...near.slice(i + 1)].flatMap((o) => { const t = meets(a, x, y, o); return t !== null && t <= far ? [between(s, t / far)] : []; });
    if (area.shape !== "circle") return others;
    const mid = (from.x - a.x) * x + (from.y - a.y) * y, off = r * r - (apart(from, a) ** 2 - mid * mid), half = Math.sqrt(Math.max(off, 0));
    return [...others, ...[mid - half, mid + half].filter((t) => t >= 0 && t <= far).map((t) => between(s, t / far))];
  });
  const turns = [...own, ...[...near.flat(), ...crossing].flatMap((p) => { const t = turnTo(p); return [t - BESIDE, t, t + BESIDE]; })].filter((t) => Math.abs(t) <= open + 1e-12).sort((a, b) => a - b);
  const points = turns.map(ray).filter((p, i, all) => !i || apart(p, all[i - 1]!) > 1e-3);
  return cut ? [...(area.shape === "cone" ? [from] : []), ...points] : null;
}
