import type { HeldBlank, HeldList, HeldThing, WorldsOwn } from "@wanderlust/contracts";
import { nameIn, wayTo } from "./held";

// A world's locations: the one its World has, and those in it, each with its levels.

export type Kind = { id: string; name: string; blanks: HeldBlank[]; general?: boolean };
const isLocation = (k?: { blanks: HeldBlank[] }) => !!k?.blanks.some((b) => b.place === "levels");
const isLevel = (k?: { blanks: HeldBlank[] }) => !!k?.blanks.some((b) => b.place === "picture");
const ids = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === "string");
/** What a system's entity has its name in, if it has one. */
export const nameOf = (blanks: HeldBlank[]) => blanks.find((b) => b.key === "name" && b.type === "text")?.key ?? null;

export function locationsOf(all: HeldList[], own: WorldsOwn["own"]) {
  const can: Kind[] = all.at(-1)?.can ?? [], kind = new Map(can.map((c) => [c.id, c])), things = new Map(all.flatMap((l) => l.things.map((t) => [t.id, t] as const)));
  const holds = (b: HeldBlank, is: (k?: Kind) => boolean) => b.type === "pick" && !b.keys && !b.party && b.of.some((id) => is(kind.get(id)));
  const kinds = (b: HeldBlank) => b.of.flatMap((id) => kind.get(id) ?? []).filter((k) => !k.general).sort((x, y) => x.name.localeCompare(y.name));
  /** World's field for its one location. A world whose system has a list of them instead has that with its other lists. */
  const root = own?.of.blanks.find((b) => !b.many && holds(b, isLocation)) ?? null;
  const inner = (t: { is: string }) => (kind.get(t.is)?.blanks ?? []).find((b) => b.many && holds(b, isLocation)) ?? null;
  const levels = (t: { is: string }) => (kind.get(t.is)?.blanks ?? []).find((b) => b.place === "levels") ?? null;
  const those = (t: HeldThing, b: HeldBlank | null) => (b ? ids(t.values[b.key]).flatMap((id) => things.get(id) ?? []) : []);
  const first = root ? things.get(String(own!.thing.values[root.key] ?? "")) ?? null : null;
  const every: HeldThing[] = [];
  const walk = (t: HeldThing | null) => { if (!t || every.includes(t)) return; every.push(t); those(t, inner(t)).forEach(walk); };
  walk(first);
  return { /** The world itself, as one of its things. */ world: own ? own.thing.id || "world" : null, root, first, /** Each once, however deep it is. */ every, inner, levels, those, kinds, kind, things, isKind: (k: Kind) => isLocation(k), isLocation: (t: { is: string }) => isLocation(kind.get(t.is)), isLevel: (t: { is: string }) => isLevel(kind.get(t.is)) };
}
export type Locations = ReturnType<typeof locationsOf>;

export type Crumb = { name: string; href: string };
/** Where a thing is opened: a location on its own page, and a level on its map. */
export const pageOf = (l: Locations, base: string, t: { id: string; is: string }) => (l.isLocation(t) ? `${base}/locations/${t.id}` : l.isLevel(t) ? `${base}/things/${t.id}/map` : `${base}/things/${t.id}`);
/** The way to something from its world or campaign. `itself`: that it's in as well. */
export function crumbsTo(l: Locations, all: HeldList[], base: string, home: string, id: string | null, itself = false): Crumb[] {
  const t = id ? l.things.get(id) : undefined;
  return [{ name: home, href: base }, ...(id ? [...wayTo(all, id), ...(itself && t ? [t] : [])] : []).filter((x) => x.id !== l.world).map((x) => ({ name: nameIn(all, x), href: pageOf(l, base, x) }))];
}
/** What goes with a location, in words: those in it, and all their levels. */
export function goesWith(l: Locations, gone: { is: string }[]): string {
  const say = (n: number, one: string) => (n ? [`${n} ${one}${n === 1 ? "" : "s"}`] : []), [inner, levels] = [gone.filter(l.isLocation).length, gone.filter(l.isLevel).length];
  const words = [...say(inner, "location"), ...say(levels, "level")].join(" and ");
  return words && `The ${words} in it ${inner + levels === 1 ? "goes" : "go"} too. `;
}

/** Which of what a location has goes where on its page: its name, what's written about it, its other fields, its levels and the locations in it. */
export function partsOf(l: Locations, is: string) {
  const blanks = l.kind.get(is)?.blanks ?? [], levels = l.levels({ is }), inner = l.inner({ is }), name = nameOf(blanks);
  const rest = blanks.filter((b) => b !== levels && b !== inner && b.key !== name);
  /** One of something that's nothing but words, written right here. */
  const written = rest.flatMap((b) => {
    const of = b.type === "pick" && !b.many && !b.keys ? l.kinds(b) : [];
    return of.length === 1 && of[0]!.blanks.length > 0 && of[0]!.blanks.every((x) => x.type === "text" && !x.many && !x.keys) ? [{ b, of: of[0]! }] : [];
  });
  return { name, levels, inner, written, rest: rest.filter((b) => !written.some((w) => w.b === b)) };
}
