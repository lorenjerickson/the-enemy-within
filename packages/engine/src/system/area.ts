/**
 * Areas: a shape and its sizes, in feet, and where it is once it's somewhere. `length` goes the way the area faces and
 * `width` across that; `facing` is in degrees, clockwise from the right as the map is seen. A rectangle and a circle are
 * around their position, a cone opens from it, and a line starts there. One that isn't anywhere yet has no position.
 */
import { tidy } from "../numbers.ts";
import type { Position } from "./position.ts";

/** The shapes there are, each with the sizes it has. */
export const SHAPES = { rectangle: ["length", "width"], cone: ["length", "width"], line: ["length"], circle: ["radius"] } as const satisfies Record<string, readonly Size[]>;
export type Shape = keyof typeof SHAPES;
export type Size = "length" | "width" | "radius";
/** An area as it's filled in; the sizes of its shape and nothing else, each more than 0 or not said yet. */
export type Area = { shape: Shape; length?: number | null; width?: number | null; radius?: number | null; x: number | null; y: number | null; facing: number };
/** An area as the rules have it. */
export type RulesArea = { $is: "area"; shape: Shape; length?: number; width?: number; radius?: number; facing: number; position?: Position };

/** What a rule can read of an area, and what each is. */
export const AREA_PARTS = [["shape", "text"], ["length", "int"], ["width", "int"], ["radius", "int"], ["facing", "int"], ["position", "position"]] as const;
/** Whether what a thing's field holds says what it is without being a thing itself: a position, an area or a line. */
export const isPlain = (is: unknown): boolean => is === "position" || is === "area" || is === "line";

export const isShape = (x: unknown): x is Shape => typeof x === "string" && Object.hasOwn(SHAPES, x);
export const sizesOf = (shape: Shape): readonly Size[] => SHAPES[shape];
export const isArea = (x: unknown): boolean => !!x && typeof x === "object" && (x as RulesArea).$is === "area" && isShape((x as RulesArea).shape);

const number = Number.isFinite as (x: unknown) => x is number;
/** What's wrong with an area as it's filled in, if anything is. */
export function areaProblem(v: unknown): string | undefined {
  const a = v as Record<string, unknown>;
  if (!v || typeof v !== "object" || Array.isArray(v) || !isShape(a.shape)) return "has to be a rectangle, a cone, a line or a circle";
  const sizes = sizesOf(a.shape), odd = Object.keys(a).find((k) => !["shape", "x", "y", "facing", ...sizes].includes(k));
  if (odd) return `is a ${a.shape}, which has no ${odd}`;
  const size = sizes.find((k) => a[k] != null && !(number(a[k]) && a[k] > 0));
  if (size) return `has to have a ${size} of more than 0`;
  if ((a.x ?? null) === null !== ((a.y ?? null) === null) || [a.x, a.y].some((n) => n != null && !number(n))) return "has to be somewhere both across and down, or nowhere";
  return a.facing == null || number(a.facing) ? undefined : "has to face so many degrees";
}
/** What the rules get for an area that's been filled in, or that something starts with. */
export function forRules(v: unknown): RulesArea {
  const a = v as Area;
  return { $is: "area", shape: a.shape, ...Object.fromEntries(sizesOf(a.shape).flatMap((k) => (number(a[k]) ? [[k, tidy(a[k])]] : []))), facing: number(a.facing) ? tidy(a.facing) : 0,
    ...(number(a.x) && number(a.y) ? { position: { $is: "position" as const, x: tidy(a.x), y: tidy(a.y) } } : {}) };
}

/** Kept finely, so that trying one scale after another moves nothing. */
const near = (n: number) => Math.round(n * 1000) / 1000;
/** The same place on the picture once it's this many times as far across; `whole`: how far the area goes is as drawn too, and not a distance of its own. */
export function onPicture(v: unknown, times: number, whole: boolean): unknown {
  if (!v || typeof v !== "object") return v;
  const at = (n: unknown) => (typeof n === "number" ? near(n * times) : n), spot = (p: object) => ({ ...p, ...("x" in p ? { x: at(p.x) } : {}), ...("y" in p ? { y: at((p as { y: unknown }).y) } : {}) });
  if (Array.isArray((v as { points?: unknown }).points)) return { ...v, points: (v as { points: object[] }).points.map(spot) };
  const { length, width, radius } = v as Area;
  return { ...spot(v), ...(whole && isShape((v as Area).shape) ? Object.fromEntries(Object.entries({ length, width, radius }).flatMap(([k, n]) => (typeof n === "number" ? [[k, at(n)]] : []))) : {}) };
}
