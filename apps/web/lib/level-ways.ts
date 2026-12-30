import type { HeldBlank, HeldList, HeldThing, HeldValue } from "@wanderlust/contracts";
import { comesOut, type LeadsField, type Out, type Transition } from "@wanderlust/engine/system/transitions";
import { nameIn } from "./held";
import { areaIn, drawnIn, kept, middleOf } from "./level-areas";
import { type Spot, within } from "./level-board";
import { halfway, lineIn, shifted } from "./level-lines";

type Can = HeldList["can"][number];
type Named = { id: string; name: string };
/** The way back that isn't there, as it's added: on which level and in which of its fields, what it is, and what it has. `at`, which of its fields says where it is. */
export type Back = { in: { thing: string; field: string; under: null }; is: string; values: Record<string, HeldValue>; at: string; /** The picture of the level it goes on, and how far across that is. */ url: string | null; across: number | null };
/** Something on this level that leads to another: `out` is where one comes out there, nothing when it leads nowhere yet. */
export type Way = Named & { to: Named | null; both: boolean; out: Out | null; /** What it comes out at. */ by?: Named; back?: Back };
/** Something on another level that leads here: one way, and lands at `at`, or both ways with no way back from here. */
export type Coming = Named & { from: Named; at: Spot; back?: Back };
export type Ways = { ways: Way[]; coming: Coming[] };

const reads = (c: Can | undefined, is: LeadsField) => c?.blanks.find((b) => b.leads === is);
/** Which field says where something is on a level: its area, its line or its position. */
export const spotIn = (blanks: HeldBlank[]): HeldBlank | undefined => blanks.find((b) => b.type === "area") ?? blanks.find((b) => b.type === "line") ?? blanks.find((b) => b.type === "position");
function middle(v: HeldValue | undefined): Spot | null {
  const line = lineIn(v), area = drawnIn(v), { x, y } = (v ?? {}) as Partial<Spot>;
  return line ? halfway(line) : area ? middleOf(area) : areaIn(v) || typeof x !== "number" || typeof y !== "number" ? null : { x, y };
}
/** Where the ways off a level lead, and what comes to it, from everything the world has. `url`: where a picture is. */
export function waysOf(lists: HeldList[], can: Can[], level: HeldThing, url: (picture: string) => string | null = () => null): Ways {
  const all = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const))), of = (t: HeldThing | undefined) => can.find((c) => c.id === t?.is), named = (id: string): Named => ({ id, name: nameIn(lists, all.get(id)!) }), way = (t: Transition): Named => { const { name } = all.get(t.id)!, says = nameIn(lists, all.get(t.id)!); return { id: t.id, name: says === `${name} (${all.get(t.on)!.name})` ? name : says }; };
  const has = (v: HeldValue | undefined) => (v && typeof v === "object" ? Object.values(v) : [v]).map(String);
  // Everything that leads somewhere, once for the level it's on.
  const found = new Map([...all.values()].flatMap((on) => (of(on)?.blanks ?? []).filter((b) => b.place === "placed").flatMap((b) => has(on.values[b.key]).flatMap((id): [string, Transition][] => {
    const t = all.get(id), c = of(t), to = reads(c, "to"), both = reads(c, "both"), at = c && spotIn(c.blanks), goes = to && t!.values[to.key];
    return !t || !to ? [] : [[id, { id, on: on.id, to: typeof goes === "string" && all.has(goes) ? goes : null, both: !both || (t.values[both.key] ?? both.starts) !== false, at: at ? middle(t.values[at.key]) : null }]];
  }))));
  const ts = [...found.values()];
  /** What would lead back from where it goes: another like it, in the same place, the other way about. */
  const backOf = (t: Transition): Back | undefined => {
    const thing = all.get(t.id)!, c = of(thing)!, there = all.get(t.to!)!, its = of(there)?.blanks ?? [], field = its.find((b) => b.place === "placed" && (b.many || !there.values[b.key]) && !b.keys && b.of.includes(c.id)), at = spotIn(c.blanks)!, picture = its.find((b) => b.place === "picture"), scale = its.find((b) => b.place === "scale"), shows = picture && there.values[picture.key], across = scale && there.values[scale.key];
    const says = (is: LeadsField, v: HeldValue) => { const b = reads(c, is); return b ? { [b.key]: v } : {}; };
    return field && { in: { thing: there.id, field: field.key, under: null }, is: c.id, at: at.key, values: { [at.key]: thing.values[at.key]!, ...says("from", there.id), ...says("to", t.on), ...says("both", true) }, url: typeof shows === "string" ? url(shows) : null, across: typeof across === "number" ? across : null };
  };
  const byName = <T extends Named>(x: T[]) => x.sort((a, b) => a.name.localeCompare(b.name));
  return {
    ways: byName(ts.filter((t) => t.on === level.id).map((t): Way => { const out = comesOut(t, ts), back = out === "missing" ? backOf(t) : undefined; return { ...way(t), to: t.to ? named(t.to) : null, both: t.both, out, ...(out && out !== "missing" && out.by ? { by: way(found.get(out.by)!) } : {}), ...(back ? { back } : {}) }; })),
    coming: byName(ts.filter((t) => t.to === level.id && t.on !== level.id).flatMap((t): Coming[] => { const out = comesOut(t, ts), back = out === "missing" ? backOf(t) : undefined; return out && (out === "missing" || !out.by) ? [{ ...way(t), from: named(t.on), at: t.at!, ...(back ? { back } : {}) }] : []; })),
  };
}
/** The way back where it fits on a level this far across and down: moved no farther than keeps it on the picture. */
export function fitted(b: Back, across: number, down: number): Record<string, HeldValue> {
  const v = b.values[b.at], line = lineIn(v), area = drawnIn(v);
  return { ...b.values, [b.at]: line ? { points: shifted(line, { x: 0, y: 0 }, across, down).map((p) => within(p, across, down)) } : area ? kept({ ...area, ...within(area, across, down) }) : within(v as unknown as Spot, across, down) };
}
