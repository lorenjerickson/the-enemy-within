/** W3: the map editor's words and shapes for lighting (the old app's names). */
import type { LightKind } from "@wanderlust/contracts";

/** The settings a new light gets, or a chosen light has. */
export type LightTool = { kind: LightKind; radius: number; angle: number; spread: number; falloff: number; flicker: boolean };

/** W3: a light's falloff in words, 0 (soft) to 24 (sharp). */
export function falloffWords(k: number): string {
  return k <= 2 ? "soft, like a lantern" : k <= 12 ? "a lamp" : "sharp, like a candle";
}

/** The old app's names: its "directional" is the data's "cone". */
export const LIGHT_KINDS: { value: LightKind; label: string }[] = [{ value: "point", label: "Point" }, { value: "cone", label: "Directional" }];

/**
 * The old editor's layers, top first. `here`: drawn in the map editor in W3 (shown or hidden); the others are
 * edited on the level page for now.
 */
export const EDITOR_LAYERS = [
  "Notes", "VFX", "Lighting", "Sounds", "Hazards", "Triggers", "Secrets", "Tokens", "Structure", "Tiles", "Templates", "Grid", "Map", "Background",
].map((name) => ({ name, here: name === "Lighting" || name === "Map" || name === "Background" }));

/** The global illumination, in words beside the slider. */
export function illuminationWords(v: number): string {
  const pct = `${Math.round(v * 100)}%`;
  return v <= 0 ? `dark (${pct})` : v >= 1 ? `bright (${pct})` : pct;
}

/** A light in a few words, for its row in the list: "Point, 20 ft" or "Directional, 30 ft, 60°". */
export function lightWords(l: { kind: LightKind; radius: number; spread: number }): string {
  return l.kind === "cone" ? `Directional, ${l.radius} ft, ${l.spread}°` : `Point, ${l.radius} ft`;
}

/** A cone's outline from its middle, `angle` degrees clockwise from east and `spread` wide (in map units). */
export function conePath(at: { x: number; y: number }, r: number, angle: number, spread: number): string {
  if (spread >= 360) return `M ${at.x - r} ${at.y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
  const a = ((angle - spread / 2) * Math.PI) / 180, b = ((angle + spread / 2) * Math.PI) / 180;
  const p = (t: number) => `${at.x + r * Math.cos(t)} ${at.y + r * Math.sin(t)}`;
  return `M ${at.x} ${at.y} L ${p(a)} A ${r} ${r} 0 ${spread > 180 ? 1 : 0} 1 ${p(b)} Z`;
}
