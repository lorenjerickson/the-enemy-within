/**
 * Drawing a level's structures (F4b, D3): walls, doors and windows are lines, a level link is the rectangle between
 * its two corners; everything is in feet from the map's top-left corner. An end dropped near another piece's end joins
 * it, near a piece's line lands on it, else lines up with nearby ends across or up and down (the frozen app's
 * wallSnap, in feet, with no grid). Pure: no screen, no data.
 */

export type Point = { x: number; y: number };
export type Line = { a: Point; b: Point };
export type Piece = Line & { id: string; kind: "wall" | "door" | "window" | "link" };
import { blocks, insidePolygon, visibilityPolygon, type Blocked, type Blocking } from "./visibility.ts";
export { blocks, type Blocked, type Blocking };

/** Feet kept to a twentieth. */
export const toFeet = (v: number) => Math.round(v * 20) / 20;
const pointOf = (p: Point): Point => ({ x: toFeet(p.x), y: toFeet(p.y) });

/** The point of a line nearest `p`. */
export function project(p: Point, { a, b }: Line): Point {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return { x: a.x + t * dx, y: a.y + t * dy };
}

const gap = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

/**
 * Where an end lands, within `tol` feet of what's there: another line's end; else on a line (squared up along a
 * straight one); else lined up with an end (`also`: the new line's own start, so it comes out straight) on x and/or y.
 * Otherwise the point itself, to a twentieth of a foot.
 */
export function snapEnd(p: Point, lines: Line[], tol: number, also: Point[] = []): Point {
  const ends = lines.flatMap((s) => [s.a, s.b]);
  const end = ends.map((e) => ({ e, d: gap(e, p) })).filter(({ d }) => d < tol).sort((x, y) => x.d - y.d)[0];
  if (end) return { ...end.e };
  const lined = (v: number, of: "x" | "y") =>
    [...ends, ...also].map((e) => ({ v: e[of], d: Math.abs(e[of] - v) })).filter(({ d }) => d < tol).sort((x, y) => x.d - y.d)[0]?.v;
  const on = lines.map((s) => ({ s, q: project(p, s) })).map((o) => ({ ...o, d: gap(o.q, p) })).filter(({ d }) => d < tol).sort((x, y) => x.d - y.d)[0];
  if (on) {
    const { s, q } = on;
    if (s.a.x === s.b.x) return pointOf({ x: s.a.x, y: lined(p.y, "y") ?? q.y });
    if (s.a.y === s.b.y) return pointOf({ x: lined(p.x, "x") ?? q.x, y: s.a.y });
    return pointOf(q);
  }
  return pointOf({ x: lined(p.x, "x") ?? p.x, y: lined(p.y, "y") ?? p.y });
}

/** A line kept straight across or up and down (Shift while drawing): whichever is nearer. */
export function straighten(a: Point, b: Point): Point {
  return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
}

/** Where a line breaks for a point near it: the nearest point on it, or null at (or within a tenth of a foot of) an end. */
export function breakPoint(line: Line, p: Point): Point | null {
  const q = pointOf(project(p, line));
  return gap(q, line.a) < 0.1 || gap(q, line.b) < 0.1 ? null : q;
}

/** The two lines a break makes. */
export function breakLine(line: Line, at: Point): [Line, Line] {
  return [{ a: line.a, b: at }, { a: at, b: line.b }];
}

/** Whether a point is inside a link's rectangle. */
export function inArea({ a, b }: Line, p: Point): boolean {
  return p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
}

/** The piece under a point: the nearest line within `tol` feet, else a link whose rectangle holds it. */
export function pieceAt(pieces: Piece[], p: Point, tol: number): Piece | null {
  const line = pieces.filter((x) => x.kind !== "link").map((x) => ({ x, d: gap(project(p, x), p) })).filter(({ d }) => d <= tol).sort((m, n) => m.d - n.d)[0];
  if (line) return line.x;
  return pieces.find((x) => x.kind === "link" && inArea(x, p)) ?? null;
}

/** A piece's end under a point, within `tol` feet: which piece, and which end. */
export function endAt(pieces: Piece[], p: Point, tol: number): { id: string; end: "a" | "b" } | null {
  const hit = pieces.flatMap((x) => (["a", "b"] as const).map((end) => ({ id: x.id, end, d: gap(x[end], p) }))).filter(({ d }) => d <= tol).sort((m, n) => m.d - n.d)[0];
  return hit ? { id: hit.id, end: hit.end } : null;
}

/** The lines on a level that stop `what` (F4c; F4b2: by their flags). Light by default. */
export function blockers(pieces: (Line & Blocking)[], what: Blocked = "light"): Line[] {
  return pieces.filter((p) => blocks(p, what)).map(({ a, b }) => ({ a, b }));
}

/**
 * The area a light lights, in feet (F4c, D5): all round within its radius, or a cone `spread` degrees wide facing
 * `angle` (clockwise from east), stopped by walls and closed doors. A polygon to draw or test points against.
 */
export function litArea(l: { kind: "point" | "cone"; at: Point; radius: number; angle: number; spread: number }, walls: Line[]): Point[] {
  const all = visibilityPolygon(l.at, l.radius, walls);
  if (l.kind === "point" || l.spread >= 360) return all;
  const facing = (l.angle * Math.PI) / 180, half = (l.spread * Math.PI) / 360;
  const off = (p: Point) => { const d = Math.atan2(p.y - l.at.y, p.x - l.at.x) - facing; return Math.atan2(Math.sin(d), Math.cos(d)); };
  const edge = (side: number) => {
    const a = facing + side * half, dx = Math.cos(a), dy = Math.sin(a);
    const t = Math.min(l.radius, ...walls.map((w) => rayTo(l.at, dx, dy, w)).filter((d): d is number => d !== null));
    return { x: l.at.x + dx * t, y: l.at.y + dy * t };
  };
  const inside = all.filter((p) => Math.abs(off(p)) <= half).sort((p, q) => off(p) - off(q));
  return [{ ...l.at }, edge(-1), ...inside, edge(1)];
}

/**
 * W3: how a light fades across a directional light's beam, from its middle (`t` = 0) to its edge (`t` = 1): one
 * smooth curve, (1 − t²)², with no knee and no slope at the edge, so the beam has no hard sides.
 */
export function lightFade(t: number): number {
  if (!(t < 1)) return 0;
  if (t <= 0) return 1;
  const u = 1 - t * t;
  return u * u;
}

/** How quickly a light falls off near its middle, if it doesn't say: the inverse square's strength (B, k = 8, a lamp). */
export const FALLOFF_K = 8;

/**
 * W3: how a light fades with distance, from its middle (`t` = 0) to its range (`t` = 1) (Loren, 2026-12-22: "i wonder
 * if the brightness falloff should be an asymptotic curve"; "can we try B instead?"; "include falloff in this slice"):
 * the inverse square, as real light falls off, 1 / (1 + k·t²), softly cut by (1 − t⁴)² so it ends at exactly 0 at the
 * range with no slope there (no rim). `k` is the light's falloff: 0 is soft (an even glow), 24 sharp (a candle).
 */
export function distanceFade(t: number, k: number = FALLOFF_K): number {
  if (!(t < 1)) return 0;
  if (t <= 0) return 1;
  // At 0 the cut is (1 − t²)², A, which Loren liked as a soft lantern: the cut alone, (1 − t⁴)², drew a disc with an edge.
  // Between 0 and 8 the cut eases from A's to B's; from 8 up it's B's, as Loren chose.
  const k_ = Math.max(0, k), m = Math.min(1, k_ / FALLOFF_K), a = (1 - t * t) ** 2, w = (1 - t ** 4) ** 2;
  return (a + (w - a) * m) / (1 + k_ * t * t);
}

type Lamp = { kind: "point" | "cone"; at: Point; radius: number; angle: number; spread: number; falloff?: number; on?: boolean; strength?: number; reach?: number };

/**
 * W3: how much one light lights a spot, 0 to 1 (Loren, 2026-12-22: "no hard edges, even for directional lights …
 * a flashlight beam attenuates across its width"): it fades with distance to nothing at its range and, for a cone,
 * across its width to nothing at the edge of its spread; walls and closed doors stop it. `area` is its litArea.
 */
export function lightAt(l: Lamp, p: Point, area: Point[]): number {
  if (l.on === false) return 0;
  return lightNowAt(l, lightBase(l, p, area));
}

/**
 * W3b: the part of how much a light lights a spot that doesn't change as it flickers: how far out it is (a share of the
 * light's set range; Infinity where walls or its beam's sides keep it out) and how much its beam's width lets through.
 * Worked out once per spot, so a flickering light can be drawn many times a second.
 */
export function lightBase(l: Lamp, p: Point, area: Point[]): { t: number; across: number } {
  const dx = p.x - l.at.x, dy = p.y - l.at.y, d = Math.hypot(dx, dy);
  if (d >= l.radius) return { t: Infinity, across: 0 };
  let across = 1;
  if (l.kind === "cone" && l.spread < 360 && d > 1e-9) {
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - (l.angle * Math.PI) / 180), Math.cos(Math.atan2(dy, dx) - (l.angle * Math.PI) / 180)));
    across = lightFade(off / ((l.spread * Math.PI) / 360));
  }
  return across > 0 && insidePolygon(p, area) ? { t: d / l.radius, across } : { t: Infinity, across: 0 };
}

/** W3b: a spot's light from its base and the light as it is now: dimmer, and reaching less far; never more than set. */
export function lightNowAt(l: { falloff?: number; strength?: number; reach?: number }, base: { t: number; across: number }): number {
  const reach = Math.min(1, l.reach ?? 1), strength = Math.min(1, l.strength ?? 1);
  if (reach <= 0 || strength <= 0 || base.across <= 0) return 0;
  return strength * base.across * distanceFade(base.t / reach, l.falloff ?? FALLOFF_K);
}

/** W3b: how bright a spot is from its lights' values now (each 0 to 1): as brightness, for a drawing that caches bases. */
export function brightnessOf(illumination: number, values: number[]): number {
  let dark = 1 - Math.min(1, Math.max(0, illumination));
  for (const v of values) dark *= 1 - v;
  return 1 - dark;
}

/**
 * W3: how bright a spot is, 0 (dark) to 1 (bright): the level's overall light and each light that reaches it.
 * The platform's (Loren, 2026-12-22: light behaves as sound and movement do); what dim light means is a system's rule.
 */
export function brightness(p: Point, illumination: number, lights: { l: Lamp; area: Point[] }[]): number {
  // Lights add as screens do (1 − the product of what each leaves dark), so bright places saturate smoothly
  // instead of clipping at 1, which drew a flat plateau with a visible edge.
  let dark = 1 - Math.min(1, Math.max(0, illumination));
  for (const { l, area } of lights) dark *= 1 - lightAt(l, p, area);
  return 1 - dark;
}

function rayTo(o: Point, dx: number, dy: number, s: Line): number | null {
  const sx = s.b.x - s.a.x, sy = s.b.y - s.a.y, den = dx * sy - dy * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((s.a.x - o.x) * sy - (s.a.y - o.y) * sx) / den, u = ((s.a.x - o.x) * dy - (s.a.y - o.y) * dx) / den;
  return t >= 0 && u >= 0 && u <= 1 ? t : null;
}
