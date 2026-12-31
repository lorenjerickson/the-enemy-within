import type { HeldBlank, HeldList, HeldThing, HeldValue } from "@wanderlust/contracts";
import { type Area, type Shape, sizesOf } from "@wanderlust/engine/system/area";
import { type Does, type Effect, USUAL } from "@wanderlust/engine/system/light";
import { areaIn, type Drawn } from "./level-areas";
import type { Spot } from "./level-spot";
import type { Kind, Piece } from "./map-types";

/** How fast a light fades, its color and its effects, each when it says. */
export type Light = { fades?: number; color?: string; effects?: Effect[]; /** It's been put out. */ off?: true };

/** What a light on a level is, and its effects, from what its fields say; and how each is told in the map editor's Lighting layer. */
type Values = HeldThing["values"];
/** What the engine reads there: what was filled in, or what it starts as. */
const read = (blanks: HeldBlank[], values: Values, is: (b: HeldBlank) => boolean): HeldValue | undefined => { const b = blanks.find(is); return b && (values[b.key] ?? b.starts); };
/** Whether something of this entity lights the level. */
export const lights = (blanks: HeldBlank[]) => blanks.some((b) => b.light && b.light !== "without");
export function effectIn(does: Does | undefined, blanks: HeldBlank[], values: Values): Effect | null {
  if (!does) return null;
  const at = (is: HeldBlank["effect"]) => read(blanks, values, (b) => b.effect === is), number = (is: "rate" | "amount" | "takes") => { const n = at(is); return typeof n === "number" ? { [is]: n } : {}; }, colors = [at("colors")].flat().filter((c) => typeof c === "string");
  return { does, ...number("rate"), ...number("amount"), ...number("takes"), ...(colors.length ? { colors } : {}), ...(at("steady") === true ? { steady: true } : {}) };
}
export function lightIn(blanks: HeldBlank[], values: Values, effects: Effect[]): Light | undefined {
  if (!lights(blanks)) return undefined;
  const at = (is: HeldBlank["light"]) => read(blanks, values, (b) => b.light === is), fades = at("fades"), color = at("color");
  return { ...(typeof fades === "number" ? { fades } : {}), ...(typeof color === "string" ? { color } : {}), ...(effects.length ? { effects } : {}), ...(at("on") === false ? { off: true as const } : {}) };
}
/** Its field for the effects it has. */
export const effectsIn = (blanks: HeldBlank[], can: HeldList["can"]): HeldBlank | undefined => blanks.find((b) => b.type === "pick" && b.many && b.of.some((is) => can.find((c) => c.id === is)?.does));

/** An area where it's clicked: a light's or a hazard's as big as this one of the same shape, or as four of the system's token spaces, as the original's were; `big`: how much of that. */
export function lightAt(shape: Shape, at: Spot, space: number, like?: Area | null, big = 1): Drawn {
  const size = { radius: space * 4 * big, length: space * 6 * big, width: space * 4 * big }, same = like?.shape === shape ? like : null;
  return { shape, ...Object.fromEntries(sizesOf(shape).map((k) => [k, same?.[k] ?? size[k]])), x: at.x, y: at.y, facing: same?.facing ?? 0 } as Drawn;
}
const DOES: Record<Does, string> = { dims: "flickers", color: "changes color", off: "goes on and off", reach: "changes reach", fades: "changes falloff" };
/** A light in a few words, for its row: "Circle, 30 ft, flickers". */
export function lightWords(area: Area | null, light: Light | undefined, far: (n: number) => string): string {
  const size = area && (area.radius ?? area.length), effects = light?.effects ?? [];
  return [area ? `${area.shape.slice(0, 1).toUpperCase()}${area.shape.slice(1)}` : "not placed", ...(size ? [far(size)] : []), ...(light?.off ? ["off"] : effects.length > 1 ? [`${effects.length} effects`] : effects.map((e) => DOES[e.does]))].join(", ");
}
const round = (n: number, to = 10) => Math.round(n * to) / to;
/** What a number of an effect's is, in words, once what's left open is as it usually is. */
export function effectWords(does: Does, is: "rate" | "amount" | "takes", v: HeldValue | undefined): { value: number; words: string } {
  const value = typeof v === "number" ? v : USUAL[does][is], pct = `${Math.round(value * 100)}%`;
  if (is === "rate") return { value, words: !value ? "never" : value >= 1 ? `${round(value)} a second` : `every ${round(1 / value)} seconds` };
  if (is === "takes") return { value, words: `${round(value, 100)} ${value === 1 ? "second" : "seconds"}` };
  return { value, words: does === "off" ? `off ${pct} of the time` : does === "dims" ? `dims by up to ${pct}` : does === "reach" ? `shrinks by up to ${pct}` : `up to ${pct}` };
}
/** The effects a light has now, or the triggers a hazard has, in the order it has them; one that's still being saved is last. */
export function partsOf(light: Piece, all: Piece[], field: string | undefined): Piece[] {
  const ids = field ? [light.values[field] ?? []].flat() as unknown[] : [], mine = all.filter((p) => p.in && (p.in === light.key || p.in === light.thing?.id)), rank = (p: Piece) => { const i = ids.indexOf(p.thing?.id); return i < 0 ? ids.length : i; };
  return mine.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p);
}
/** Its area as it's kept: none when it's nowhere or has no shape. */
export const areaOf = (k: Kind, p: Pick<Piece, "values">): Area | null => (k.area ? areaIn(p.values[k.line]) : null);
