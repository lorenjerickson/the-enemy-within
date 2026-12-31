import { byName, type HeldBlank, type HeldList, type HeldThing } from "@wanderlust/contracts";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { nameIn } from "./held";
import type { Spot } from "./level-board";
import { idsIn } from "./level-tokens";

/**
 * What there is to find on a level, for the map editor's Discoveries layer (Loren, 2026-12-31): a placement says what and
 * where. An item is one the world has, copied when Item's a template; loot and a discovery are made there.
 */
export const SORTS = ["discovery", "item", "loot"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_NAMES: Record<Sort, string> = { discovery: "Discovery", item: "Item", loot: "Loot" };
/** What's said about something, and for whom each of it is. */
export type Words = { /** Its field for that. */ key: string; label: string; is: string; parts: Part[] };
export type Part = { key: string; label: string; find?: HeldBlank["find"] };
/** What can be put there: what it is, and which of its fields the layer changes. `more`: it has others. */
export type FindKind = { is: string; sort: Sort; name: string; blanks: HeldBlank[]; named: string | null; value: HeldBlank | null; type: HeldBlank | null; words: Words | null; more: boolean };
/** Something there: `key` stays the same while it's being saved, `placement`, `thing` and `words` are as they were last saved, and the rest as it is now. */
export type Find = { key: string; is: string; placement: HeldThing | null; thing: HeldThing | null; words: HeldThing | null; values: HeldThing["values"]; says: HeldThing["values"]; at: Spot };
/** An item the world has. `on`: the level it's on, when there's only one of it. */
export type ItemOffer = { id: string; is: string; name: string; copies: boolean; on: { id: string; name: string } | null; thing: HeldThing; words: HeldThing | null };
export type Finds = { /** Which of a placement's fields says where. */ position: string; kinds: FindKind[]; here: Find[]; items: ItemOffer[] };

/** What a field of the kind that says what's said about something has in it, by who it's for. */
export const wordsIn = (blanks: HeldBlank[]): Part[] => blanks.filter((b) => b.type === "text" && !b.many && !b.keys).map((b) => ({ key: b.key, label: b.label, ...(b.find ? { find: b.find } : {}) }));
const at = (v: unknown): Spot => { const { x, y } = (v ?? {}) as Partial<Spot>; return typeof x === "number" && typeof y === "number" ? { x, y } : { x: 0, y: 0 }; };

/** What's on this level to find, with what can be; nothing when its system has no placements yet. */
export function findsOf(lists: HeldList[], can: HeldList["can"], level: HeldThing): Finds | null {
  const things = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const))), of = (is: string) => can.find((c) => c.id === is), blanks = (is: string) => of(is)?.blanks ?? [];
  const spots = (is: string) => blanks(is).filter((b) => b.place === "placed" && b.many).flatMap((b) => b.of.flatMap((p) => { const thing = blanks(p).find((x) => x.find === "thing"), position = blanks(p).find((x) => x.find === "position"); return thing && position ? [{ field: b.key, is: p, thing, position: position.key }] : []; })), spot = spots(level.is)[0];
  if (!spot) return null;
  const kinds = SORTS.flatMap((sort) => spot.thing.of.flatMap((is): FindKind[] => {
    const c = of(is);
    if (c?.find !== sort) return [];
    const by = (find: HeldBlank["find"]) => c.blanks.find((b) => b.find === find) ?? null, d = by("description"), named = c.blanks.find((b) => b.key === "name" && b.type === "text" && !b.many && !b.keys)?.key ?? null, words = d?.of[0] ? { key: d.key, label: d.label, is: d.of[0], parts: wordsIn(blanks(d.of[0])) } : null, value = by("value"), type = by("type");
    return [{ is, sort, name: c.name, blanks: c.blanks, named, value, type, words, more: c.blanks.some((b) => b.key !== named && b !== d && b !== value && b !== type) }];
  })), kind = new Map(kinds.map((k) => [k.is, k]));
  const wordsOf = (t: HeldThing) => { const k = kind.get(t.is)!; return (k.words && things.get(String(t.values[k.words.key]))) || null; };
  const those = (l: HeldThing) => spots(l.is).flatMap((s) => idsIn(l.values[s.field]).flatMap((id) => { const p = things.get(id), t = p && things.get(String(p.values[s.thing.key])); return p && t && kind.has(t.is) ? [{ p, t, position: s.position }] : []; }));
  const on = new Map<string, HeldThing>();
  for (const l of things.values()) if (spots(l.is).length) for (const { t } of those(l)) on.set(t.id, l);
  return { position: spot.position, kinds, here: those(level).map(({ p, t, position }): Find => { const words = wordsOf(t); return { key: p.id, is: t.is, placement: p, thing: t, words, values: t.values, says: words?.values ?? {}, at: at(p.values[position]) }; }),
    items: byName([...things.values()].filter((t) => kind.get(t.is)?.sort === "item" && t.in !== "*").map((t): ItemOffer => { const l = t.template ? undefined : on.get(t.id); return { id: t.id, is: t.is, name: t.name, copies: !!t.template, on: l ? { id: l.id, name: nameIn(lists, l) } : null, thing: t, words: wordsOf(t) }; })) };
}

/** What it's called on the map: its name, how much loot it is, or what it is until it has either. */
export function calledFind(k: FindKind | undefined, values: HeldThing["values"]): string {
  const name = k?.named && String(values[k.named] ?? "").trim();
  if (name) return name;
  const much = k?.value ? values[k.value.key] : null, of = k?.type ? values[k.type.key] ?? k.type.starts : null;
  return typeof much === "number" ? `${much} ${typeof of === "string" ? asWords(of).toLowerCase() : k!.name.toLowerCase()}` : nice(asWords(k?.name ?? ""));
}
