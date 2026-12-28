/**
 * Zones that go off when someone comes into them, starts a round in them or ends a move in them, if they're who it's
 * for and it isn't spent: map triggers, and dormant hazards in the round engine (`asRoundTrap`, lib/hazards.ts; the
 * Traps layer is gone). Shapes are geometry in feet, at the size they're drawn (G1, Loren: "zones, tripwires, doors and
 * stairs, should all be gridless"): a circle, a rectangle, or a line across a corridor (crossing it sets it off). A
 * point is a token's centre, in feet. This file only decides whether one goes off.
 */
import { crosses, pointToSegment } from "./movement.ts";
import type { AreaFires } from "./aoe.ts";
import type { Allegiance } from "./sides.ts";
import type { Point } from "./visibility.ts";

export type TrapArea =
  | { shape: "circle"; x: number; y: number; r: number } // centre and radius
  | { shape: "rect"; x: number; y: number; w: number; h: number } // top-left corner and size
  | { shape: "line"; x1: number; y1: number; x2: number; y2: number }; // a tripwire: crossing it springs it

/** Who sets it off: anyone, the party's side, or the party's enemies (hostile creatures). */
export type TrapWho = "" | "party" | "hostile";
/** How often: once (then it's spent), once for each creature, or every time. */
export type TrapOften = "once" | "each" | "always";

export interface Trap {
  id: number;
  name: string;
  area: TrapArea;
  firesWhen: AreaFires[]; // when: as someone comes into it, starts a round in it, or ends a move in it ("end"); none: only when a trigger sets it off
  who: TrapWho;
  often: TrapOften;
  damage: string | null; // dice ('' / null = none)
  damageType: string;
  saveAttr: string; // the save against its damage ('' = none: full damage)
  saveDc: number;
  saveHalf: boolean; // a successful save takes half (else none)
  effects: number[]; // catalog effects put on whoever fails the save (or on anyone it springs on, with no save)
  stops: boolean; // stops the mover where they are
  findDc: number; // Search (Investigation) to find it
  found: boolean; // found (by a Search, or revealed by the GM): every player sees it
  seenBy?: number[]; // tokens that saw it go off: their players see it (going off out of sight reveals nothing)
  firedFor: number[]; // tokens it has sprung on (once: any spends it; each: those it won't spring on again)
}

/** What zone checks need (traps and triggers alike). */
export type Zone = Pick<Trap, "area" | "firesWhen" | "who" | "often" | "firedFor">;

export const TRAP_WHO: [TrapWho, string][] = [["", "anyone"], ["party", "the party"], ["hostile", "the party's enemies"]];
export const TRAP_OFTEN: [TrapOften, string][] = [["once", "once"], ["each", "once for each creature"], ["always", "every time"]];

/** How close to a tripwire counts as standing on it (feet). */
const ON_LINE = 1.25;
/** How far apart a step is checked for touching a zone on the way (feet). */
const SAMPLE = 1.25;

/** Whether a point (a token's centre) is in the trap (on a tripwire: within 1.25 ft of it). */
export function inTrap(a: TrapArea, p: Point): boolean {
  if (a.shape === "circle") return Math.hypot(p.x - a.x, p.y - a.y) <= a.r + 1e-9;
  if (a.shape === "rect") return p.x >= a.x - 1e-9 && p.x <= a.x + a.w + 1e-9 && p.y >= a.y - 1e-9 && p.y <= a.y + a.h + 1e-9;
  return pointToSegment(p, { x: a.x1, y: a.y1 }, { x: a.x2, y: a.y2 }) <= ON_LINE;
}

/**
 * Whether a step from `from` to `to` comes into the trap: it starts outside and touches it on the way (passing through
 * a small trap counts), or crosses a tripwire. Starting inside isn't coming in.
 */
export function entersTrap(a: TrapArea, from: Point, to: Point): boolean {
  if (inTrap(a, from)) return false;
  if (a.shape === "line" && crosses(from, to, { a: { x: a.x1, y: a.y1 }, b: { x: a.x2, y: a.y2 } })) return true;
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SAMPLE)); // every 1.25 ft along the way
  for (let i = 1; i <= n; i++) if (inTrap(a, { x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n })) return true;
  return false;
}

/** Each time a walk comes into an area or leaves it, in order: where (within an inch), how far along, and the walk up to there. */
export function crossings(a: TrapArea, path: Point[]): { how: "enters" | "leaves"; at: Point; feet: number; done: Point[] }[] {
  const out: ReturnType<typeof crossings> = [];
  let within = inTrap(a, path[0]!), feet = 0;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1]!, to = path[i]!, long = Math.hypot(to.x - from.x, to.y - from.y), n = Math.max(1, Math.ceil(long / SAMPLE));
    const on = (k: number) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
    for (let k = 1; k <= n; k++) {
      if (inTrap(a, on(k / n)) === within) continue;
      let was = (k - 1) / n, is = k / n;
      for (let half = 0; half < 5; half++) { const mid = (was + is) / 2; if (inTrap(a, on(mid)) === within) was = mid; else is = mid; }
      within = !within;
      out.push({ how: within ? "enters" : "leaves", at: on(is), feet: feet + long * is, done: [...path.slice(0, i), on(is)] });
    }
    feet += long;
  }
  return out;
}

/** Whether the trap may spring on this token now: it's for their side and isn't spent (for them). */
export function mayFire(t: Pick<Trap, "who" | "often" | "firedFor">, tokenId: number, side: Allegiance): boolean {
  if (t.who && t.who !== side) return false;
  if (t.often === "once") return t.firedFor.length === 0;
  if (t.often === "each") return !t.firedFor.includes(tokenId);
  return true;
}

/** The traps a token's step springs (those it comes into that spring on entering), in the order given. */
export function firedByStep<T extends Zone>(traps: T[], tokenId: number, side: Allegiance, from: Point, to: Point): T[] {
  return traps.filter((t) => t.firesWhen.includes("enter") && mayFire(t, tokenId, side) && entersTrap(t.area, from, to));
}

/** The traps that spring on a token standing in them at the start of a round, or at the end of a move ("start" / "end"). */
export function firedWhereStanding<T extends Zone>(traps: T[], tokenId: number, side: Allegiance, at: Point, when: "start" | "end"): T[] {
  return traps.filter((t) => t.firesWhen.includes(when) && mayFire(t, tokenId, side) && inTrap(t.area, at));
}

/** How far a point is from the trap's edge (in the area's units: feet; 0 inside it). */
export function distanceToTrap(a: TrapArea, p: Point): number {
  if (a.shape === "circle") return Math.max(0, Math.hypot(p.x - a.x, p.y - a.y) - a.r);
  if (a.shape === "rect") return Math.hypot(Math.max(a.x - p.x, 0, p.x - (a.x + a.w)), Math.max(a.y - p.y, 0, p.y - (a.y + a.h)));
  return pointToSegment(p, { x: a.x1, y: a.y1 }, { x: a.x2, y: a.y2 });
}

/** "10 ft radius", "15 × 10 ft", "a 20 ft tripwire". */
export function describeTrapArea(a: TrapArea): string {
  if (a.shape === "circle") return `${+a.r.toFixed(1)} ft radius`;
  if (a.shape === "rect") return `${+a.w.toFixed(1)} × ${+a.h.toFixed(1)} ft`;
  return `a ${+Math.hypot(a.x2 - a.x1, a.y2 - a.y1).toFixed(1)} ft tripwire`;
}
