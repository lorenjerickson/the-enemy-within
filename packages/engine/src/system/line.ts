/** Lines: points on a map, in feet, joined up in order, for what has an edge and no inside: a wall that turns corners, a door, a window. */
import { tidy } from "../numbers.ts";
import type { Position } from "./position.ts";

/** A line as it's filled in, and as the rules have it. */
export type Line = { points: { x: number; y: number }[] };
export type RulesLine = { $is: "line"; points: Position[]; length: number };
/** What a rule can read of a line, and what each is. */
export const LINE_PARTS = [["length", "int"], ["points", "position[]"]] as const;
export const MOST_POINTS = 200;

const isPoint = (p: unknown): boolean => !!p && typeof p === "object" && Object.keys(p).length === 2 && Number.isFinite((p as { x?: unknown }).x) && Number.isFinite((p as { y?: unknown }).y);
export const isLine = (v: unknown): boolean => !!v && typeof v === "object" && (v as RulesLine).$is === "line" && Array.isArray((v as RulesLine).points);
/** What's wrong with a line as it's filled in, if anything is. */
export const lineProblem = (v: unknown): string | undefined => {
  const points = v && typeof v === "object" && Object.keys(v).length === 1 ? (v as Partial<Line>).points : undefined;
  return !Array.isArray(points) || !points.every(isPoint) ? "has to be points, each so far across and so far down" : points.length < 2 ? "has to have two points or more" : points.length > MOST_POINTS ? `can have ${MOST_POINTS} points at most` : undefined;
};
/** How far it is along it. */
export const lengthOf = ({ points }: Line): number => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y), 0);
export const lineForRules = (v: Line): RulesLine => ({ $is: "line", length: tidy(lengthOf(v)), points: v.points.map((p) => ({ $is: "position", x: tidy(p.x), y: tidy(p.y) })) });
