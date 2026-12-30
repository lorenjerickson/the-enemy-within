/**
 * How much a light on a level lights each spot of the area it has, whatever shape that is. It's brightest in the middle
 * of a circle or a rectangle, at a cone's point, and along a line, and fades to nothing at the area's edge (distanceFade).
 */
import { insidePolygon } from "../visibility.ts";
import { distanceFade, FALLOFF_K, lightFade } from "../structureLines.ts";
import { type Area } from "./area.ts";

type Spot = { x: number; y: number };
/** What the engine reads a field for: how a light fades and its color, and on a level how light it is without any. */
export type LightField = "fades" | "color" | "without";
/** From what a number like that can be to what. */
export const LIGHT_FROM_TO = { fades: [0, 24], without: [0, 1] } as const;
export const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/**
 * How much a spot is lit, 0 to 1. `cut`: what the area reaches when something stops it. `thin`: how far a line's light
 * goes to either side, as it has no width of its own.
 */
export function litAt(a: Area & Spot, p: Spot, fades: number = FALLOFF_K, cut: Spot[] | null = null, thin = 1): number {
  const r = (-(a.facing ?? 0) * Math.PI) / 180, x = p.x - a.x, y = p.y - a.y, along = x * Math.cos(r) - y * Math.sin(r), across = x * Math.sin(r) + y * Math.cos(r), l = a.length ?? 0, w = (a.width ?? 0) / 2;
  if (a.shape === "line") { const end = cut ? Math.hypot(cut[1]!.x - a.x, cut[1]!.y - a.y) : l; return along < 0 || along > end ? 0 : distanceFade(along / l, fades) * lightFade(Math.abs(across) / thin); }
  const far = a.shape === "circle" ? Math.hypot(x, y) / a.radius! : a.shape === "cone" ? along / l : Math.hypot((along / (l / 2)) ** 2, (across / w) ** 2) ** 0.5;
  if (!(far >= 0 && far < 1)) return 0;
  const side = a.shape === "cone" && along > 0 ? lightFade(Math.abs(across) / (along * (w / l))) : 1;
  return side && (!cut || insidePolygon(p, cut)) ? side * distanceFade(far, fades) : 0;
}
