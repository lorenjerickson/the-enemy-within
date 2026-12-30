/** Light, Light Effect and its kinds, in every system because the engine draws light. */
import type { Does } from "./light.ts";
import { type Card, maker, plainType, type Reads } from "./made-built-in.ts";

export type Lit = "light" | "lightEffect" | "flicker" | "colorChange" | "toggle" | "rangeChange" | "falloffChange";
export const LIT_NAMES: Record<Lit, string> = { light: "Light", lightEffect: "Light Effect", flicker: "Flicker", colorChange: "Color Change", toggle: "Toggle", rangeChange: "Range Change", falloffChange: "Falloff Change" };
/** What each kind of effect does to a light. */
export const KIND_DOES: Partial<Record<string, Does>> = { flicker: "dims", colorChange: "color", toggle: "off", rangeChange: "reach", falloffChange: "fades" };

const any = /./, STRENGTH: Reads = { id: "strength", name: "strength", is: plainType("Number"), had: /^amount$/, marks: { effect: "amount" } }, DURATION: Reads = { id: "duration", name: "duration", is: plainType("Number"), marks: { effect: "takes" } };
const FIELDS: Record<Lit, Reads[]> = {
  // A light is on until it's put out (Loren, 2026-12-30), and has a name to be told by.
  light: [{ id: "name", name: "name", is: plainType("Text") }, { id: "on", name: "on", is: plainType("Boolean"), had: /^(ison|lit|islit)$/, marks: { light: "on" }, starts: { "": true } }, { id: "area", name: "area", is: plainType("Area"), had: any }, { id: "color", name: "color", is: plainType("Color"), had: any, marks: { light: "color" } }, { id: "fallOff", name: "fallOff", is: plainType("Number"), had: /^fade$/, marks: { light: "fades" } }],
  lightEffect: [{ id: "speed", name: "speed", is: plainType("Number"), marks: { effect: "rate" } }, { id: "steady", name: "steady", is: plainType("Boolean"), marks: { effect: "steady" } }],
  flicker: [STRENGTH], colorChange: [{ id: "colors", name: "colors", is: { type: "List of Color", fieldType: { kind: "list", of: { kind: "primitive", name: "Color" } } }, had: any, marks: { effect: "colors" } }, DURATION], toggle: [DURATION], rangeChange: [STRENGTH], falloffChange: [STRENGTH],
};

export function putLights(cards: Card[], level: Card, ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { get, read, list } = maker(cards, ...how), light = get("light", LIT_NAMES.light).card, effect = get("lightEffect", LIT_NAMES.lightEffect, { template: true }).card;
  const kinds = (Object.keys(KIND_DOES) as Lit[]).map((is) => get(is, LIT_NAMES[is], {}, effect).card);
  read(level, { id: "illumination", name: "illuminationLevel", is: plainType("Number"), had: /^illumination$/, marks: { light: "without" } }); list(level, "lights", light);
  for (const c of [light, effect, ...kinds]) for (const f of FIELDS[c.app as Lit]) read(c, f);
  list(light, "effects", effect);
}
