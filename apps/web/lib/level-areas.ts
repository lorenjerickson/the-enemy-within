import { type Area, type Shape, type Size, SHAPES, sizesOf } from "@wanderlust/engine/system/area";
import type { HeldValue } from "@wanderlust/contracts";
import type { Spot } from "./level-board";

/** An area drawn on a level: it's somewhere, and as big as it says. */
export type Drawn = Area & Spot;
/** What an area is changed by on the picture: how far it goes, how wide it is, or which way it faces. */
export type Grip = "end" | "side" | "corner" | "turn";
export const SHAPE_NAMES: [Shape, string][] = (Object.keys(SHAPES) as Shape[]).map((s) => [s, s.slice(0, 1).toUpperCase() + s.slice(1)]);

const tenth = (n: number) => Math.round(n * 10) / 10, turn = (deg: number) => ((Math.round(deg) % 360) + 360) % 360, apart = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y);
const facing = (from: Spot, to: Spot) => turn((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI);
/** A point given along the way the area faces and across it, on the level; and the other way about. */
const onLevel = (a: Drawn, along: number, across: number): Spot => { const r = (a.facing * Math.PI) / 180; return { x: a.x + along * Math.cos(r) - across * Math.sin(r), y: a.y + along * Math.sin(r) + across * Math.cos(r) }; };
const onArea = (a: Drawn, p: Spot): { along: number; across: number } => { const r = (-a.facing * Math.PI) / 180, x = p.x - a.x, y = p.y - a.y; return { along: x * Math.cos(r) - y * Math.sin(r), across: x * Math.sin(r) + y * Math.cos(r) }; };
const least = (n: number) => Math.max(tenth(n), 0.5);

/** The area in a field, when there's one. */
export const areaIn = (v: HeldValue | undefined): Area | null => (v && typeof v === "object" && "shape" in v ? (v as unknown as Area) : null);
/** The same, when it can be drawn: it's somewhere, and all of its sizes are said. */
export const drawnIn = (v: HeldValue | undefined): Drawn | null => { const a = areaIn(v); return a && a.x != null && a.y != null && sizesOf(a.shape).every((k) => a[k] != null) ? ({ ...a, facing: a.facing ?? 0 } as Drawn) : null; };

/** The shape as it's dragged from one point to another; nothing until it's big enough to be meant. A rectangle goes from corner to corner, a circle from its middle, a cone from its point and a line from one end. */
export function dragged(shape: Shape, from: Spot, to: Spot): Drawn | null {
  const far = tenth(apart(from, to)), at = { x: tenth(from.x), y: tenth(from.y) };
  if (shape === "rectangle") {
    const length = tenth(Math.abs(to.x - from.x)), width = tenth(Math.abs(to.y - from.y));
    return length < 0.5 || width < 0.5 ? null : { shape, length, width, x: tenth((from.x + to.x) / 2), y: tenth((from.y + to.y) / 2), facing: 0 };
  }
  if (far < 0.5) return null;
  return shape === "circle" ? { shape, radius: far, ...at, facing: 0 } : { shape, length: far, ...(shape === "cone" ? { width: far } : {}), ...at, facing: facing(from, to) };
}
/** Where each of an area's grips is. `gap`: how far beyond its edge the one that turns a rectangle is. */
export function gripsOf(a: Drawn, gap: number): { grip: Grip; at: Spot; does: string }[] {
  const l = a.length ?? 0, w = a.width ?? 0;
  if (a.shape === "circle") return [{ grip: "end", at: { x: a.x + a.radius!, y: a.y }, does: "Resize" }];
  if (a.shape === "rectangle") return [{ grip: "corner", at: onLevel(a, l / 2, w / 2), does: "Resize" }, { grip: "turn", at: onLevel(a, l / 2 + gap, 0), does: "Turn" }];
  return [{ grip: "end", at: onLevel(a, l, 0), does: "Turn and resize" }, ...(a.shape === "cone" ? [{ grip: "side" as const, at: onLevel(a, l, w / 2), does: "Widen or narrow" }] : [])];
}
/** The area once one of its grips is pulled to a point. It stays where it is. */
export function pulled(a: Drawn, grip: Grip, to: Spot): Drawn {
  const { along, across } = onArea(a, to);
  if (grip === "turn") return { ...a, facing: facing(a, to) };
  if (grip === "corner") return { ...a, length: least(Math.abs(along) * 2), width: least(Math.abs(across) * 2) };
  if (grip === "side") return { ...a, width: least(Math.abs(across) * 2) };
  return a.shape === "circle" ? { ...a, radius: least(apart(a, to)) } : { ...a, length: least(apart(a, to)), facing: facing(a, to) };
}
/** The points of its outline, but for a circle, which has none. */
export function cornersOf(a: Drawn): Spot[] {
  const l = a.length ?? 0, w = (a.width ?? 0) / 2;
  return a.shape === "circle" ? [] : a.shape === "line" ? [onLevel(a, 0, 0), onLevel(a, l, 0)] : a.shape === "cone" ? [onLevel(a, 0, 0), onLevel(a, l, -w), onLevel(a, l, w)] : [onLevel(a, -l / 2, -w), onLevel(a, l / 2, -w), onLevel(a, l / 2, w), onLevel(a, -l / 2, w)];
}
/** Where its name goes: its middle. */
export const middleOf = (a: Drawn): Spot => (a.shape === "line" ? onLevel(a, (a.length ?? 0) / 2, 0) : a.shape === "cone" ? onLevel(a, ((a.length ?? 0) * 2) / 3, 0) : { x: a.x, y: a.y });
/** An area as a field keeps it: its own sizes and nothing else. */
export const kept = (a: Area): HeldValue => ({ shape: a.shape, ...Object.fromEntries(sizesOf(a.shape).map((k: Size) => [k, a[k] ?? null])), x: a.x, y: a.y, facing: a.facing });
