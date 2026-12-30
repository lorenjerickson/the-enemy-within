/**
 * How much a light on a level lights each spot of the area it has, whatever shape that is. It's brightest in the middle
 * of a circle or a rectangle, at a cone's point, and along a line, and fades to nothing at the area's edge (distanceFade).
 */
import { insidePolygon } from "../visibility.ts";
import { draw } from "../flicker.ts";
import { distanceFade, FALLOFF_K, lightFade } from "../structureLines.ts";
import { type Area } from "./area.ts";

type Spot = { x: number; y: number };
/** What the engine reads a field for: how a light fades, its color and whether it's on, and on a level how light it is without any. */
export type LightField = "fades" | "color" | "on" | "without";
/** From what a number like that can be to what. */
export const LIGHT_FROM_TO = { fades: [0, 24], without: [0, 1], rate: [0, 20], amount: [0, 1], takes: [0, 60] } as const;
export const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** How a spot is lit by a light that doesn't move: how far out it is, 0 where it's brightest to 1 at the area's edge, and how much its sides let through. Nothing when it isn't lit at all. */
export type Base = { far: number; side: number };
/**
 * That, for a spot. `cut`: what the area reaches when something stops it. `thin`: how far a line's light goes to either
 * side, as it has no width of its own.
 */
export function baseAt(a: Area & Spot, p: Spot, cut: Spot[] | null = null, thin = 1): Base | null {
  const r = (-(a.facing ?? 0) * Math.PI) / 180, x = p.x - a.x, y = p.y - a.y, along = x * Math.cos(r) - y * Math.sin(r), across = x * Math.sin(r) + y * Math.cos(r), l = a.length ?? 0, w = (a.width ?? 0) / 2;
  if (a.shape === "line") { const end = cut ? Math.hypot(cut[1]!.x - a.x, cut[1]!.y - a.y) : l, side = along < 0 || along > end ? 0 : lightFade(Math.abs(across) / thin); return side ? { far: along / l, side } : null; }
  const far = a.shape === "circle" ? Math.hypot(x, y) / a.radius! : a.shape === "cone" ? along / l : Math.hypot((along / (l / 2)) ** 2, (across / w) ** 2) ** 0.5;
  if (!(far >= 0 && far < 1)) return null;
  const side = a.shape === "cone" && along > 0 ? lightFade(Math.abs(across) / (along * (w / l))) : 1;
  return side && (!cut || insidePolygon(p, cut)) ? { far, side } : null;
}
/** How much a spot is lit, 0 to 1, by a light as it is now. */
export const litFrom = (b: Base | null, fades: number = FALLOFF_K, strength = 1, reach = 1): number => (b && strength > 0 && reach > 0 ? strength * b.side * distanceFade(b.far / reach, fades) : 0);
export const litAt = (a: Area & Spot, p: Spot, fades: number = FALLOFF_K, cut: Spot[] | null = null, thin = 1): number => litFrom(baseAt(a, p, cut, thin), fades);

/** What an effect does to a light: dims it, changes its color, turns it off, or changes how far it reaches or how fast it fades. */
export const DOES = ["dims", "color", "off", "reach", "fades"] as const;
export type Does = (typeof DOES)[number];
/** What the engine reads a field of an effect for. */
export type EffectField = "rate" | "amount" | "takes" | "colors" | "steady";
/** `rate`: how many times a second it changes; `amount`: how much, 0 to 1; `takes`: how many seconds each change takes; `colors`: what it changes to; `steady`: in a beat, and not at random. */
export type Effect = { does: Does; rate?: number; amount?: number; takes?: number; colors?: string[]; steady?: boolean };
/** How each is when its effect doesn't say. */
export const USUAL: Record<Does, { rate: number; amount: number; takes: number }> = {
  dims: { rate: 8, amount: 0.45, takes: 0.08 }, color: { rate: 0.5, amount: 1, takes: 1 }, off: { rate: 3, amount: 0.15, takes: 0 }, reach: { rate: 2, amount: 0.3, takes: 0.5 }, fades: { rate: 1, amount: 0.5, takes: 1 },
};
/** A light at one moment. */
export type Now = { strength: number; reach: number; fades: number; color: string };

const ease = (u: number) => u * u * (3 - 2 * u), between = (n: number, [from, to]: readonly [number, number]) => Math.min(Math.max(n, from), to);
const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), joined = (v: number[]) => `#${v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;
/**
 * A light as its effects have it, `ms` on the clock. One that isn't steady goes by its id, the effect's place and the time
 * (see flicker.ts), so everyone sees the same at the same moment, and two lights with the same effect don't move together.
 */
export function lightNow(l: { id: string; color?: string; fades?: number; effects?: Effect[] }, ms: number): Now {
  const t = ms / 1000, own = isColor(l.color) ? l.color : "#ffffff", now: Now = { strength: 1, reach: 1, fades: l.fades ?? FALLOFF_K, color: own };
  (l.effects ?? []).forEach((e, i) => {
    const usual = USUAL[e.does], rate = between(e.rate ?? usual.rate, LIGHT_FROM_TO.rate), amount = between(e.amount ?? usual.amount, LIGHT_FROM_TO.amount), takes = between(e.takes ?? usual.takes, LIGHT_FROM_TO.takes);
    if (!rate) return;
    const step = Math.floor(t * rate), into = t - step / rate, part = (since: number, room: number) => { const take = Math.min(takes, room); return take <= 0 || since >= take ? 1 : ease(since / take); };
    /** Between what it was a step ago and what it's going to. */
    const going = (at: (step: number) => number) => { const from = at(step - 1); return from + (at(step) - from) * part(into, 1 / rate); };
    if (e.does === "color") {
      const all = [own, ...(e.colors ?? []).filter(isColor)], at = (n: number) => parts(all[e.steady ? ((n % all.length) + all.length) % all.length : Math.min(all.length - 1, Math.floor(draw(l.id, i, n) * all.length))]!);
      if (all.length > 1) now.color = joined([0, 1, 2].map((k) => { const mine = parts(own)[k]!; return mine + (going((n) => at(n)[k]!) - mine) * amount; }));
    } else if (e.does === "off") {
      // In a beat it's off for that much of each; at random, that much of the time.
      if (!e.steady) { now.strength *= going((n) => (draw(l.id, i, n) < amount ? 0 : 1)); return; }
      const on = (1 - amount) / rate, off = into >= on, k = amount > 0 && amount < 1 ? part(off ? into - on : into, off ? 1 / rate - on : on) : 1;
      now.strength *= off ? 1 - k : k;
    } else {
      const u = amount * going((n) => (e.steady ? Math.abs(n % 2) : draw(l.id, i, n)));
      if (e.does === "dims") now.strength *= 1 - u; else if (e.does === "reach") now.reach *= 1 - u; else now.fades += (LIGHT_FROM_TO.fades[1] - now.fades) * u;
    }
  });
  return now;
}
