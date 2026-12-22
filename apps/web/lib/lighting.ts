/** W3: the map editor's words and shapes for lighting (the old app's names). */
import type { LightEffect, LightKind } from "@wanderlust/contracts";
import { kelvin } from "@wanderlust/engine/flicker";

/** The settings a new light gets, or a chosen light has. */
export type LightTool = { kind: LightKind; radius: number; angle: number; spread: number; falloff: number; effects: LightEffect[] };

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
export function lightWords(l: { kind: LightKind; radius: number; spread: number; effects?: readonly unknown[] }): string {
  const base = l.kind === "cone" ? `Directional, ${l.radius} ft, ${l.spread}°` : `Point, ${l.radius} ft`;
  return l.effects?.length ? `${base}, flickers` : base;
}

/** A cone's outline from its middle, `angle` degrees clockwise from east and `spread` wide (in map units). */
export function conePath(at: { x: number; y: number }, r: number, angle: number, spread: number): string {
  if (spread >= 360) return `M ${at.x - r} ${at.y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
  const a = ((angle - spread / 2) * Math.PI) / 180, b = ((angle + spread / 2) * Math.PI) / 180;
  const p = (t: number) => `${at.x + r * Math.cos(t)} ${at.y + r * Math.sin(t)}`;
  return `M ${at.x} ${at.y} L ${p(a)} A ${r} ${r} 0 ${spread > 180 ? 1 : 0} 1 ${p(b)} Z`;
}

/** W3b: the kinds of flicker, in Loren's words (2026-12-22: "brightness, temperature, on/off"). */
export const EFFECT_KINDS: { value: LightEffect["kind"]; label: string }[] = [
  { value: "brightness", label: "Brightness" }, { value: "temperature", label: "Temperature" }, { value: "onoff", label: "On/off" },
];

/** Temperatures to pick from, for a temperature effect. */
export const TEMPERATURES = [
  { label: "Candle", k: 1900 }, { label: "Firelight", k: 2200 }, { label: "Lamp", k: 2700 }, { label: "Moonlight", k: 4100 }, { label: "Daylight", k: 6500 },
].map((t) => ({ ...t, colour: kelvin(t.k) }));

/**
 * A new effect: one that already looks right, so one click gives a believable light. Brightness: the old app's
 * flicker eased a little, a candle; temperature: a slow drift to candlelight; on/off: a failing bulb, mostly on.
 */
export function newEffect(kind: LightEffect["kind"]): LightEffect {
  if (kind === "brightness") return { kind, amount: 0.45, frequency: 8, duration: 0.08 };
  if (kind === "temperature") return { kind, colours: [TEMPERATURES[0]!.colour], frequency: 0.5, duration: 1 };
  return { kind, bias: 0.85, rate: 3 };
}

/** An effect in a few words, for its row: "Brightness: dims up to 45%, 8 a second". */
export function effectWords(e: LightEffect): string {
  const every = (f: number) => (f >= 1 ? `${Math.round(f * 10) / 10} a second` : `every ${Math.round(10 / f) / 10} s`);
  if (e.kind === "brightness") return `Brightness: dims up to ${Math.round(e.amount * 100)}%, ${every(e.frequency)}`;
  if (e.kind === "temperature") return `Temperature: ${e.colours.length} colour${e.colours.length === 1 ? "" : "s"}, ${every(e.frequency)}`;
  return `On/off: on ${Math.round(e.bias * 100)}% of the time, ${every(e.rate)}`;
}

/** The effects with one moved up (-1) or down (+1): the order matters, the last temperature wins. */
export function moved<T>(list: T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}
