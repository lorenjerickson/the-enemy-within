import type { HeldBlank, HeldList, HeldThing } from "@wanderlust/contracts";
import type { Area } from "@wanderlust/engine/system/area";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import type { Fx } from "./effects";
import { type Drawn, middleOf } from "./level-areas";
import type { Kind, Piece } from "./map-types";

/** What a hazard on a level is and what sets it off, for the map editor's Hazards layer. */
/** Its field for what sets it off. */
export const triggersIn = (blanks: HeldBlank[], can: HeldList["can"]): HeldBlank | undefined => blanks.find((b) => b.type === "pick" && b.many && b.of.some((is) => can.find((c) => c.id === is)?.danger === "trigger"));
/** The effects it has, and which of those cause its harm, by id. */
export function effectsHad(blanks: HeldBlank[], values: HeldThing["values"]) {
  const ids = (fx: "effects" | "harmful") => { const b = blanks.find((x) => x.fx === fx); return [(b && (values[b.key] ?? b.starts)) ?? []].flat().filter((x) => typeof x === "string"); }, all = ids("effects");
  return { all, harmful: ids("harmful").filter((id) => all.includes(id)) };
}
/** The same hazard with other effects, or others of them causing its harm. */
export const withEffects = (blanks: HeldBlank[], values: HeldThing["values"], { all, harmful }: { all: string[]; harmful: string[] }): HeldThing["values"] => ({ ...values, ...Object.fromEntries(blanks.flatMap((b) => (b.fx === "effects" ? [[b.key, all]] : b.fx === "harmful" ? [[b.key, harmful.filter((id) => all.includes(id))]] : []))) });
/** The enum that says what can be blocked, as a line on the map names it. */
export const blockingOf = (can: HeldList["can"]): string => can.flatMap((c) => c.blanks).find((b) => b.fx === "blocks")?.keyed ?? "";
/** What it stops, at its edge, as any of its effects does; and what stops each of those that cause its harm, which reaches as far as they do. */
export function effectsAt(blanks: HeldBlank[], values: HeldThing["values"], fx: Map<string, Pick<Fx, "blocks" | "blockedBy">>, blocking: string): { blocks: string[]; reach: string[][] } {
  const { all, harmful } = effectsHad(blanks, values), of = (ids: string[], is: "blocks" | "blockedBy") => ids.flatMap((id) => (fx.has(id) ? [fx.get(id)![is].map((v) => `${blocking}/${v}`)] : []));
  return { blocks: [...new Set(of(all, "blocks").flat())], reach: of(harmful, "blockedBy") };
}
/** Its field for what sort of danger it is: the one called that, or else its first with a choice. */
export const typeIn = (blanks: HeldBlank[]): HeldBlank | undefined => { const ones = blanks.filter((b) => b.type === "choice" && !b.many && !b.keys); return ones.find((b) => /type|kind/i.test(b.key)) ?? ones[0]; };
/** What sort it is, in the system's own words. */
export function sortOf(k: Kind, p: Pick<Piece, "values">): string | null { const b = typeIn(k.blanks), v = b && (p.values[b.key] ?? b.starts); return typeof v === "string" && v ? nice(asWords(v)) : null; }
const COLORS: [RegExp, string][] = [[/poison|gas|venom|toxi/, "#9fd14b"], [/electric|lightning|shock/, "#7fc4ff"], [/acid/, "#e3d64a"], [/smoke|fog|dust/, "#c3cad4"], [/necro|death|shadow/, "#b58cf0"], [/heat|fire|flame|burn|lava/, "#ff7a3c"], [/cold|ice|frost/, "#a9f0f5"]];
const OTHERS = ["#f2a7c3", "#f0b36a", "#8fd9b6", "#c9b3ff", "#e8937c"];
/** The color it's drawn in, so that each sort is told from the others: what its word brings to mind, or one of its own. */
export function colorOf(sort: string | null): string {
  const is = sort?.toLowerCase();
  return !is ? "#ffc857" : COLORS.find(([says]) => says.test(is))?.[1] ?? OTHERS[[...is].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % OTHERS.length]!;
}
/** A hazard in a few words, for its row: "Electricity, 2 triggers". */
export const hazardWords = (sort: string | null, area: Area | null, triggers: number): string => [...(sort ? [sort] : []), ...(area ? [] : ["not placed"]), ...(triggers ? [`${triggers} ${triggers === 1 ? "trigger" : "triggers"}`] : [])].join(", ");
/** A trigger's area in a few words: "Line, 18 ft". */
export const areaWords = (area: Area | null, far: (n: number) => string): string => { const size = area && (area.radius ?? area.length); return area ? `${area.shape.slice(0, 1).toUpperCase()}${area.shape.slice(1)}${size ? `, ${far(size)}` : ""}` : "no area yet"; };
/** The same area, as far from this hazard as it was from the one it's copied with. */
export const broughtTo = (a: Drawn, from: Drawn, to: Drawn): Drawn => { const p = middleOf(from), q = middleOf(to), at = (n: number) => Math.round(n * 10) / 10; return { ...a, x: at(a.x + q.x - p.x), y: at(a.y + q.y - p.y) }; };
