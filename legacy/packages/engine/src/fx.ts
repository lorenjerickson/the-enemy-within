import type { AreaAt } from "./aoe.ts";

/** What a round leaves to animate: attacks (a slash, an arrow) and areas (who each caught, and how). Drawn by the app (apps/web/lib/vfx.ts). */
export interface AttackFx {
  look: "slash" | "arrow";
  from: number; // token ids
  to: number;
  outcome: "hit" | "miss" | "down";
  spot?: { col: number; row: number }; // aimed at a spot, not someone (map position): it flies there (`to` is -1)
}
/** Someone caught in an area: failed (hit), saved for half, saved for nothing, or dropped. */
export type AreaHit = { id: number; outcome: "hit" | "half" | "save" | "down" };
/** An area attack: the area as placed, and how each one caught fared. */
export interface AreaFx {
  look: "area";
  from: number;
  area: AreaAt;
  hits: AreaHit[];
  lasting?: boolean; // a lasting area's end-of-round catch: it's drawn already, so only the bursts
}
export type Fx = AttackFx | AreaFx;
