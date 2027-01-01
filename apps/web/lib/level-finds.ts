import { byName, type HeldBlank, type HeldList, type HeldThing } from "@wanderlust/contracts";
import { AUDIENCES, ITEM_USES, RECIPIENTS } from "@wanderlust/engine/system/finds-built-in";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { nameIn } from "./held";
import type { Spot } from "./level-board";
import { idsIn } from "./level-tokens";

/**
 * What there is to find on a level, for the map editor's Discoveries layer (Loren, 2026-12-31): a placement says what and
 * where. An item is one the world has, copied when Item's a template; loot and a discovery are made there. What a discovery
 * grants is one of these too, in the discovery instead of on the map, with who it goes to; and so is what sets one off, and
 * a discovery that's in an item, and what gives one away: a trigger with one of the world's effects.
 */
export const SORTS = ["discovery", "item", "loot"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_NAMES: Record<Sort, string> = { discovery: "Discovery", item: "Item", loot: "Loot" };
/** What a discovery can grant. */
export const GRANTS = ["knowledge", "item", "modifier", "objective", "loot"] as const;
export type Granted = (typeof GRANTS)[number];
export const GRANT_NAMES: Record<Granted, string> = { knowledge: "Knowledge", item: "Item", modifier: "Modifier", objective: "Objective", loot: "Loot" };
const [FINDER, EVERYONE, PARTY] = RECIPIENTS;
/** Who a grant can go to, and who each goes to until the GM says otherwise. */
export const GOES_TO: Record<string, string> = { [FINDER]: "The discoverer", [EVERYONE]: "Everyone it’s revealed to", [PARTY]: "The party" };
export const FIRST_TO: Record<Granted, string> = { knowledge: EVERYONE, item: FINDER, modifier: FINDER, objective: PARTY, loot: FINDER };
const [TAKEN, USED] = ITEM_USES, [ONE, IN_SIGHT, ALL, ANYONE] = AUDIENCES;
/** What can happen to an item that reveals a discovery in it, and who one can be revealed to. */
export const ITEM_WHEN: Record<string, string> = { [TAKEN]: "It’s taken", [USED]: "It’s used" };
export const SHOWN_TO: Record<string, string> = { [ONE]: "Only the discoverer", [IN_SIGHT]: "Those within visible range", [ALL]: "The party", [ANYONE]: "Anyone" };
/** A discovery's fields for what reveals it, and for whom. The game master always can, so nothing says so. */
export type Reveal = Record<"trigger" | "when" | "audience", HeldBlank>;
/** What reveals it besides the game master, and who to, in a few words: one in an item when that's taken or used, and one on the map when its trigger's set off. */
export function revealedBy(r: Reveal, values: HeldThing["values"], how: { carried: boolean; trigger: boolean }): { by: string; to: string } {
  const when = values[r.when.key], ways = how.carried ? (when != null ? [`When ${ITEM_WHEN[String(when)]!.toLowerCase()}`] : []) : how.trigger ? ["Proximity"] : [], to = SHOWN_TO[String(values[r.audience.key] ?? r.audience.starts)];
  return { by: ways.join(", ") || "GM’s discretion", to: to ? `To ${to[0]!.toLowerCase()}${to.slice(1)}` : "" };
}
/** What's said about something, and for whom each of it is. */
export type Words = { /** Its field for that. */ key: string; label: string; is: string; parts: Part[] };
export type Part = { key: string; label: string; find?: HeldBlank["find"] };
/** What can be put there, or be granted: what it is, and which of its fields the layer changes. `named` is its name or its title. `more`: it has others. */
export type FindKind = { is: string; sort: Sort | Granted; placed: boolean; name: string; blanks: HeldBlank[]; named: string | null; value: HeldBlank | null; type: HeldBlank | null; veracity: HeldBlank | null; words: Words | null; /** On a discovery: its field for what it grants, which of a grant's says who it goes to and which says what a modifier's attached to, what it can grant, and what a modifier can change. */ grants: { key: string; to: string; target: string | null; of: string[]; targets: NonNullable<HeldBlank["targets"]> } | null; reveal: Reveal | null; /** On a discovery: its field for what gives it away, what each of those is, and which of its fields say what sets it off and what happens then. */ cues: { key: string; is: string; trigger: HeldBlank; effect: HeldBlank } | null; /** On an item: its field for the discoveries in it, and what those can be. */ carries: { key: string; of: string[] } | null; more: boolean };
/** Something there: `key` stays the same while it's being saved, `placement`, `thing` and `words` are as they were last saved, and the rest as it is now. What's part of another is `in` it, `as` what. What a discovery grants goes `to` someone, and its `placement` is its grant; what sets one off or gives it away, or is in an item, has none. */
export type Find = { key: string; is: string; placement: HeldThing | null; thing: HeldThing | null; words: HeldThing | null; values: HeldThing["values"]; says: HeldThing["values"]; at: Spot; in?: string; as?: "grant" | "trigger" | "carried" | "cue"; to?: string | null; /** Which of theirs a modifier's attached to. */ target?: string | null };
/** An item the world has. `on`: the level it's on or the discovery that grants it, when there's only one of it. */
export type ItemOffer = { id: string; is: string; name: string; copies: boolean; on: { id: string; name: string } | null; thing: HeldThing; words: HeldThing | null };
export type Finds = { /** Which of a placement's fields says where. */ position: string; kinds: FindKind[]; here: Find[]; items: ItemOffer[]; /** What each kind of trigger and cue has to fill in. */ parts: Record<string, HeldBlank[]> };
/** What it's saved as, once it is: what says it's there, or itself. */
export const savedAs = (f: Find): string | undefined => f.placement?.id ?? (f.as ? f.thing?.id : undefined);

/** What a field of the kind that says what's said about something has in it, by who it's for. */
export const wordsIn = (blanks: HeldBlank[]): Part[] => blanks.filter((b) => b.type === "text" && !b.many && !b.keys).map((b) => ({ key: b.key, label: b.label, ...(b.find ? { find: b.find } : {}) }));
const at = (v: unknown): Spot => { const { x, y } = (v ?? {}) as Partial<Spot>; return typeof x === "number" && typeof y === "number" ? { x, y } : { x: 0, y: 0 }; };

/** What's on this level to find, with what can be; nothing when its system has no placements yet. */
export function findsOf(lists: HeldList[], can: HeldList["can"], level: HeldThing): Finds | null {
  const things = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const))), of = (is: string) => can.find((c) => c.id === is), blanks = (is: string) => of(is)?.blanks ?? [];
  const spots = (is: string) => blanks(is).filter((b) => b.place === "placed" && b.many).flatMap((b) => b.of.flatMap((p) => { const thing = blanks(p).find((x) => x.find === "thing"), position = blanks(p).find((x) => x.find === "position"); return thing && position ? [{ field: b.key, is: p, thing, position: position.key }] : []; })), spot = spots(level.is)[0];
  if (!spot) return null;
  const grants = (is: string) => { const b = blanks(is).find((x) => x.find === "grants"), its = b?.of[0] ? blanks(b.of[0]) : [], what = its.find((x) => x.find === "granted"), to = its.find((x) => x.find === "recipient"), target = its.find((x) => x.find === "target"); return b && what && to ? { key: b.key, to: to.key, target: target?.key ?? null, targets: target?.targets ?? [], what: what.key, of: what.of } : null; };
  const carries = (is: string) => { const b = blanks(is).find((x) => x.find === "discoveries"); return b ? { key: b.key, of: b.of } : null; };
  const cues = (is: string) => { const b = blanks(is).find((x) => x.find === "cues"), cue = b?.of[0], its = cue ? blanks(cue) : [], trigger = its.find((x) => x.find === "trigger"), effect = its.find((x) => x.find === "effect"); return b && cue && trigger && effect ? { key: b.key, is: cue, trigger, effect } : null; };
  const all_ = [...new Set([...spot.thing.of, ...spot.thing.of.flatMap((is) => [...(grants(is)?.of ?? []), ...(carries(is)?.of ?? [])])])], sorts = [...new Set<Sort | Granted>([...SORTS, ...GRANTS])];
  const kinds = sorts.flatMap((sort) => all_.flatMap((is): FindKind[] => {
    const c = of(is);
    if (c?.find !== sort) return [];
    const by = (find: HeldBlank["find"]) => c.blanks.find((b) => b.find === find) ?? null, d = by("description"), named = (by("title") ?? c.blanks.find((b) => b.key === "name" && b.type === "text" && !b.many && !b.keys))?.key ?? null, words = d?.of[0] ? { key: d.key, label: d.label, is: d.of[0], parts: wordsIn(blanks(d.of[0])) } : null, value = by("value"), type = by("type"), veracity = by("veracity"), gives = grants(is), trigger = by("trigger"), when = by("when"), audience = by("audience"), reveal = trigger && when && audience ? { trigger, when, audience } : null, holds = carries(is), away = cues(is);
    return [{ is, sort, placed: spot.thing.of.includes(is), name: c.name, blanks: c.blanks, named, value, type, veracity, words, grants: gives && { key: gives.key, to: gives.to, target: gives.target, targets: gives.targets, of: gives.of }, reveal, cues: away, carries: holds, more: c.blanks.some((b) => b.key !== holds?.key && b.key !== away?.key && !(reveal && Object.values(reveal).includes(b)) && b.key !== named && b.key !== gives?.key && b !== d && b !== value && b !== type && b !== veracity) }];
  })), kind = new Map(kinds.map((k) => [k.is, k]));
  const wordsOf = (t: HeldThing) => { const k = kind.get(t.is)!; return (k.words && things.get(String(t.values[k.words.key]))) || null; };
  const those = (l: HeldThing) => spots(l.is).flatMap((s) => idsIn(l.values[s.field]).flatMap((id) => { const p = things.get(id), t = p && things.get(String(p.values[s.thing.key])); return p && t && kind.has(t.is) ? [{ p, t, position: s.position }] : []; }));
  /** What a discovery grants, each with who it goes to. */
  const given = (d: HeldThing) => { const g = grants(d.is); return !g ? [] : idsIn(d.values[g.key]).flatMap((id) => { const p = things.get(id), t = p && things.get(String(p.values[g.what])); return p && t && kind.has(t.is) ? [{ p, t, to: p.values[g.to], target: g.target ? p.values[g.target] : null }] : []; }); };
  const on = new Map<string, HeldThing>();
  for (const l of things.values()) for (const { t } of [...(spots(l.is).length ? those(l) : []), ...given(l)]) on.set(t.id, l);
  const one = (p: HeldThing, t: HeldThing) => { const words = wordsOf(t); return { key: p.id, is: t.is, placement: p, thing: t, words, values: t.values, says: words?.values ?? {} }; };
  const text = (v: unknown) => (typeof v === "string" ? v : null), once = new Set<string>();
  const part = (x: HeldThing, key: string, as: Find["as"]): Find => ({ key: x.id, is: x.is, placement: null, thing: x, words: null, values: x.values, says: {}, at: at(null), in: key, as });
  /** What's in one: what a discovery grants, what sets it off and what gives it away, and the discoveries in an item, with all that's in those. */
  const inside = (t: HeldThing, key: string): Find[] => {
    if (once.has(t.id)) return [];
    once.add(t.id);
    const k = kind.get(t.is)!, mine = (b: string | undefined) => (b ? idsIn(t.values[b]).flatMap((id) => things.get(id) ?? []) : []);
    return [...given(t).flatMap((g): Find[] => [{ ...one(g.p, g.t), at: at(null), in: key, as: "grant", to: text(g.to), target: text(g.target) }, ...inside(g.t, g.p.id)]),
      ...mine(k.reveal?.trigger.key).map((x) => part(x, key, "trigger")),
      ...mine(k.cues?.key).flatMap((x) => [part(x, key, "cue"), ...idsIn(x.values[k.cues!.trigger.key]).flatMap((id) => things.get(id) ?? []).map((t) => part(t, x.id, "trigger"))]),
      ...mine(k.carries?.key).filter((x) => kind.has(x.is)).flatMap((x): Find[] => { const words = wordsOf(x); return [{ key: x.id, is: x.is, placement: null, thing: x, words, values: x.values, says: words?.values ?? {}, at: at(null), in: key, as: "carried" }, ...inside(x, x.id)]; })];
  };
  return { position: spot.position, kinds, here: those(level).flatMap(({ p, t, position }): Find[] => [{ ...one(p, t), at: at(p.values[position]) }, ...inside(t, p.id)]),
    parts: Object.fromEntries(kinds.flatMap((k) => [...(k.reveal?.trigger.of ?? []), ...(k.cues ? [k.cues.is, ...k.cues.trigger.of] : [])]).map((is) => [is, blanks(is)])),
    items: byName([...things.values()].filter((t) => kind.get(t.is)?.sort === "item" && t.in !== "*").map((t): ItemOffer => { const l = t.template ? undefined : on.get(t.id); return { id: t.id, is: t.is, name: t.name, copies: !!t.template, on: l ? { id: l.id, name: nameIn(lists, l) } : null, thing: t, words: wordsOf(t) }; })) };
}

/** What it's called on the map: its name, how much loot it is, or what it is until it has either. `which`: what a modifier's attached to. */
export function calledFind(k: FindKind | undefined, values: HeldThing["values"], which?: string): string {
  const name = k?.named && String(values[k.named] ?? "").trim();
  if (name) return name;
  const much = k?.value ? values[k.value.key] : null, of = k?.type ? values[k.type.key] ?? k.type.starts : null;
  if (k?.sort === "modifier") return [typeof much === "number" ? (much < 0 ? `−${-much}` : `+${much}`) : "", which ?? (typeof of === "string" ? nice(asWords(of)) : "")].filter(Boolean).join(" ") || nice(asWords(k.name));
  return typeof much === "number" ? `${much} ${typeof of === "string" ? asWords(of).toLowerCase() : k!.name.toLowerCase()}` : nice(asWords(k?.name ?? ""));
}
