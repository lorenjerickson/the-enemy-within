import type { HeldBlank, HeldList, HeldThing, HeldValue } from "@wanderlust/contracts";
import { leftOf } from "@wanderlust/engine/system/reach";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import type { Spot } from "./level-board";
import { cornersAndMiddles, joined, lineIn, shifted } from "./level-lines";
import type { Does } from "@wanderlust/engine/system/light";
import { type Drawn, kept as areaKept } from "./level-areas";
import { triggersIn } from "./level-hazards";
import { effectsIn, lights } from "./level-lights";
import { grounds } from "./level-terrain";
import { spotIn } from "./level-ways";

/**
 * A level's map editor (Loren, 2026-12-30): the original app's layers, on the left, and the chosen layer's tools on the
 * right. This is what its Structure layer knows: what can be drawn, where it lands, and how it's told (its Lighting layer's is level-lights.ts, its Hazards layer's level-hazards.ts, and its Terrain layer's level-terrain.ts).
 */
export const LAYERS = ["Controls", "Notes", "VFX", "Lighting", "Sounds", "Hazards", "Triggers", "Discoveries", "Tokens", "Structure", "Terrain", "Tiles", "Templates", "Map", "Background"] as const;
export type Layer = (typeof LAYERS)[number];
export type Built = NonNullable<HeldList["can"][number]["structure"]>;
/** Something that can be drawn on the level: in which of its fields, and which field of its own is its line. `full`: there's no room for another. */
export type Kind = { /** Which layer it's in. */ layer: Layer; field: string; is: string; name: string; built?: Built; line: string; /** That field is an area: it's a light, a hazard, a trigger or ground. */ area?: true; /** Its field for what it has of its own on the map: a light's effects, a hazard's triggers. */ parts?: string; /** What it does to the light it's in: it's an effect. */ does?: Does; blanks: HeldBlank[]; full: boolean; /** The world's own of it, that one can be a copy of. */ copies: HeldThing[] };
/** Something drawn: `key` stays the same while it's being saved, `thing` is as it was last saved, and `values` as it is now. */
export type Piece = { key: string; is: string; /** What it's a part of: an effect's light, a trigger's hazard. */ in?: string; thing: HeldThing | null; values: HeldThing["values"] };

/** A door and a window go in a wall, which opens around them. */
export const goesIn = (k: Pick<Kind, "built"> | undefined) => k?.built === "door" || k?.built === "window";
const blankFor = (k: Kind, is: (b: HeldBlank) => boolean) => k.blanks.find(is);
const said = (k: Kind, p: Pick<Piece, "values">, is: (b: HeldBlank) => boolean) => { const b = blankFor(k, is); return b && (p.values[b.key] ?? b.starts); };
export const lineOf = (k: Kind, p: Pick<Piece, "values">): Spot[] | null => lineIn(p.values[k.line]);
export const nameKey = (k: Kind) => blankFor(k, (b) => b.key === "name" && b.type === "text" && !b.many && !b.keys)?.key;
/** Whether it's open or locked now, and what it stops: nothing while it's open. */
export function stateOf(k: Kind, p: Pick<Piece, "values">): { open: boolean; locked: boolean; blocks: string[] } {
  const open = said(k, p, (b) => !!b.opens) === true;
  return { open, locked: !open && said(k, p, (b) => b.shuts === "locked") === true,
    blocks: open ? [] : k.blanks.flatMap((b) => (b.keyed && !b.stopsArea ? Object.entries((p.values[b.key] ?? b.starts ?? {}) as Record<string, unknown>).flatMap(([v, yes]) => (yes === true ? [`${b.keyed}/${v}`] : [])) : [])) };
}
/** What a yes or no is after another changed: what can't be opened is neither open nor locked, and what's locked isn't open. */
export function flipped(k: Kind, values: Piece["values"], b: HeldBlank, on: boolean): Piece["values"] {
  const no = (is: (x: HeldBlank) => boolean) => { const x = blankFor(k, is); return x ? { [x.key]: false } : {}; }, open = (x: HeldBlank) => !!x.opens, locked = (x: HeldBlank) => x.shuts === "locked";
  return { ...values, ...(b.shuts === "openable" && !on ? { ...no(open), ...no(locked) } : b.opens && on ? no(locked) : b.shuts === "locked" && on ? no(open) : {}), [b.key]: on };
}

/** Whether it can be opened at all: when that was never said, a door can and a window can't. */
export const canOpen = (k: Kind, p: Pick<Piece, "values">): boolean => { const v = said(k, p, (b) => b.shuts === "openable"); return typeof v === "boolean" ? v : k.built === "door"; };
const opensAs = (k: Kind, values: Piece["values"]) => Object.fromEntries(k.blanks.filter((b) => b.shuts === "openable").map((b) => [b.key, canOpen(k, { values })]));
/** What one has when it's drawn: what its fields start as, or the one it's a copy of, its line, and the level it's on when it leads off it. */
export const startsAs = (k: Kind, level: string, at: Spot[] | Drawn, copy?: HeldThing): Piece["values"] => ({ ...Object.fromEntries(k.blanks.map((b) => [b.key, b.starts])), ...copy?.values, ...Object.fromEntries(k.blanks.filter((b) => b.leads === "from").map((b) => [b.key, level])), [k.line]: Array.isArray(at) ? { points: at } : areaKept(at), ...opensAs(k, copy?.values ?? {}) });

/** What stops its area: what stops anything like it, and what it says itself. */
export const stopsOf = (k: Kind, p: Pick<Piece, "values">): string[] => [...new Set(k.blanks.flatMap((b) => [...(b.stoppedBy ?? []), ...(b.stopsArea && b.keyed ? Object.entries((p.values[b.key] ?? b.starts ?? {}) as Record<string, unknown>).flatMap(([v, yes]) => (yes === true ? [`${b.keyed}/${v}`] : [])) : [])]))];

const words = (s: string) => nice(asWords(s));
export const kindName = (k: Pick<Kind, "name">) => words(k.name);
/** What it's called in the list: what it is, its name, and how it is now. */
export function calledIn(k: Kind, p: Pick<Piece, "values">): string {
  const key = nameKey(k), name = key ? String(p.values[key] ?? "").trim() : "", { open, locked } = stateOf(k, p);
  return `${kindName(k)}${name ? ` “${name}”` : ""}${open ? ", open" : locked ? ", locked" : ""}`;
}
export const lengthOf = (line: Spot[]) => line.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - line[i]!.x, p.y - line[i]!.y), 0);

/** Everything that can be drawn on a level or shines there, and what is, from all that the world has; `parts` are the kinds of effect a light can have and of trigger a hazard can, and those they have are pieces too, each in its own. */
export function piecesOf(lists: HeldList[], can: HeldList["can"], level: HeldThing): { kinds: Kind[]; parts: Kind[]; pieces: Piece[] } {
  const all = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const))), of = (is: string) => can.find((c) => c.id === is);
  const copies = (is: string) => [...all.values()].filter((t) => t.is === is && t.template && t.in !== "*").sort((x, y) => x.name.localeCompare(y.name)), ids = (v: HeldValue | undefined) => (v && typeof v === "object" ? Object.values(v) : [v]).filter((x): x is string => typeof x === "string");
  const kinds = (of(level.is)?.blanks ?? []).filter((b) => b.place === "placed" && !b.keys).flatMap((b) => b.of.flatMap((is): Kind[] => {
    const c = of(is), at = c && spotIn(c.blanks), area = at?.type === "area", light = !!c && area && lights(c.blanks), hazard = !!c && area && c.danger === "hazard", ground = area && grounds(c);
    return c && at && (at.type === "line" || light || hazard || ground) ? [{ layer: ground ? "Terrain" : hazard ? "Hazards" : light ? "Lighting" : "Structure", field: b.key, is, name: c.name, built: c.structure, line: at.key, ...(area ? { area: true as const, parts: ground ? undefined : (hazard ? triggersIn : effectsIn)(c.blanks, can)?.key } : {}), blanks: c.blanks, full: !b.many && !!level.values[b.key], copies: b.many ? copies(is) : [] }] : [];
  })).filter((k, i, them) => them.findIndex((x) => x.is === k.is) === i);
  const order = ["wall", "door", "window", "levelTransition"], rank = (k: Kind) => (k.built ? order.indexOf(k.built) : order.length);
  const has = [...new Set((of(level.is)?.blanks ?? []).filter((b) => b.place === "placed").flatMap((b) => ids(level.values[b.key])))];
  const parts = [...new Set(kinds.flatMap((k) => (k.parts ? k.blanks.find((b) => b.key === k.parts)!.of : [])))].flatMap((is): Kind[] => { const c = of(is), at = c?.danger === "trigger" && spotIn(c.blanks); return at && at.type === "area" ? [{ layer: "Hazards", field: "", is, name: c!.name, line: at.key, area: true, blanks: c!.blanks, full: false, copies: [] }] : c?.does ? [{ layer: "Lighting", field: "", is, name: c.name, line: "", does: c.does, blanks: c.blanks, full: false, copies: copies(is) }] : []; });
  const once = new Set<string>();
  return { kinds: kinds.sort((a, b) => rank(a) - rank(b)), parts, pieces: has.flatMap((id): Piece[] => {
    const t = all.get(id), k = t && kinds.find((x) => x.is === t.is);
    return t && k ? [{ key: t.id, is: t.is, thing: t, values: t.values }, ...(k.parts ? ids(t.values[k.parts]) : []).flatMap((e) => { const x = all.get(e); return x && !once.has(e) && once.add(e) && parts.some((y) => y.is === x.is) ? [{ key: x.id, is: x.is, in: t.id, thing: x, values: x.values }] : []; })] : [];
  }) };
}

const tenth = (n: number) => Math.round(n * 10) / 10, apart = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y);
/** The nearest spot of a line to this one, and which of its sides that's on. */
export function nearestOn(p: Spot, line: Spot[]): { at: Spot; side: [Spot, Spot]; off: number; n: number } | null {
  let best: { at: Spot; side: [Spot, Spot]; off: number; n: number } | null = null;
  for (const [n, b] of line.slice(1).entries()) {
    const a = line[n]!, x = b.x - a.x, y = b.y - a.y, all = x * x + y * y, t = all ? Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y) / all)) : 0, at = { x: a.x + x * t, y: a.y + y * t }, off = apart(p, at);
    if (!best || off < best.off) best = { at, side: [a, b], off, n };
  }
  return best;
}
const kept = (p: Spot): Spot => ({ x: tenth(p.x), y: tenth(p.y) });
/** Which side of which wall is this near, for a door or a window to go in. */
export const wallAt = (p: Spot, walls: Spot[][], reach: number) => walls.flatMap((w) => nearestOn(p, w) ?? []).filter((x) => x.off <= reach).sort((a, b) => a.off - b.off)[0];
/** One that's in a wall, moved along it as far as this keeps it whole, or to another wall it's brought to. */
export function slid(line: Spot[], by: Spot, walls: Spot[][], reach: number, across: number, down: number): Spot[] {
  const [a, b] = [line[0]!, line.at(-1)!], long = apart(a, b), mid = { x: (a.x + b.x) / 2 + by.x, y: (a.y + b.y) / 2 + by.y }, on = line.length === 2 ? wallAt(mid, walls, reach) : undefined;
  if (!on || apart(...on.side) < long) return shifted(line, by, across, down);
  const [p, q] = on.side, far = apart(p, q), t = Math.min(Math.max(apart(p, on.at), long / 2), far - long / 2), spot = (n: number) => kept({ x: p.x + ((q.x - p.x) * n) / far, y: p.y + ((q.y - p.y) * n) / far });
  // It keeps the way round it was.
  const same = (b.x - a.x) * (q.x - p.x) + (b.y - a.y) * (q.y - p.y) >= 0, ends = [spot(t - long / 2), spot(t + long / 2)];
  return same ? ends : ends.reverse();
}
/** Straight across or straight down from where it started, whichever is nearer. */
export const straight = (from: Spot, to: Spot): Spot => (Math.abs(to.x - from.x) > Math.abs(to.y - from.y) ? { x: to.x, y: from.y } : { x: from.x, y: to.y });
/** A line in two at the spot on it nearest this one; nothing when that's one of its ends. */
export function broken(line: Spot[], p: Spot): [Spot[], Spot[]] | null {
  const on = nearestOn(p, line);
  if (!on) return null;
  const at = kept(on.at), one = joined([...line.slice(0, on.n + 1), at]), two = joined([at, ...line.slice(on.n + 1)]);
  return one.length > 1 && two.length > 1 ? [one, two] : null;
}
/** What of a wall is drawn: all but where a door or a window is in it. */
export const drawnOf = (line: Spot[], inIt: Spot[][]): Spot[][] => (inIt.length ? leftOf(line, inIt).map(([a, b]) => [a, b]) : [line]);
/** Where a line's corners are taken hold of. */
export const gripsOn = (line: Spot[]) => cornersAndMiddles(line).filter((g) => g.grip.startsWith("corner"));
/** The level of this location, or of the world, that a new one is added to: what it's one of, and which of its fields are its name and its picture. */
export type NewLevel = { in: { thing: string; field: string; under: null }; is: string; name: string | null; picture: string };
