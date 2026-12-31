import { byName, type HeldBlank, type HeldList, type HeldThing, type HeldValue } from "@wanderlust/contracts";
import { nameIn, picksFor, type Choice } from "./held";
import type { Spot } from "./level-board";

/**
 * Who's on a level, for the map editor's Tokens layer (Loren, 2026-12-30): creatures and characters are put there by the token
 * each has. A creature's a template, so each one put down is a copy; there's only one of a character, so putting it down again
 * moves it. Only those that are there already can be put down.
 */
/** What one of these is, and how it's on a level: in which of the level's fields, by which of its own, and which of that one's say where it is and what it looks like. */
export type Kin = { is: string; name: string; field: string; blanks: HeldBlank[]; token: { key: string; is: string; blanks: HeldBlank[]; position: string; art: string | null }; /** Its field for who controls it: it's a character. */ control: string | null; /** What can be chosen for each of its fields that hold something. */ choices: Record<string, (Choice & { /** The only key it can be under, of a field that has them. */ under?: string })[]> };
/** Someone on the level: `key` stays the same while they're being saved, `thing` and `token` are as they were last saved, and the rest as it is now. */
export type Token = { key: string; is: string; thing: HeldThing | null; token: HeldThing | null; values: HeldThing["values"]; at: Spot; art: string | null };
/** Someone who can be put there. `on`: the level they're on, when they can only be on one. */
export type Offer = { id: string; is: string; name: string; art: string | null; character: boolean; player: boolean; copies: boolean; on: { id: string; name: string } | null; thing: HeldThing };
export type Cast = { kin: Kin[]; here: Token[]; offers: Offer[]; /** What those have of their own, by id. */ parts: Record<string, HeldThing>; /** What each of those has to fill in, by what it is. */ blanks: Record<string, HeldBlank[]> };

const all = (lists: HeldList[]) => new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const)));
export const idsIn = (v: HeldValue | undefined): string[] => (v && typeof v === "object" ? Object.values(v) : [v]).filter((x): x is string => typeof x === "string");
const spot = (v: HeldValue | undefined): Spot | null => { const { x, y } = (v ?? {}) as Partial<Spot>; return typeof v === "object" && typeof x === "number" && typeof y === "number" ? { x, y } : null; };
export const nameOf = (k: Kin | undefined, values: HeldThing["values"]): string => { const b = k?.blanks.find((x) => x.key === "name" && x.type === "text" && !x.many && !x.keys); return (b && String(values[b.key] ?? "").trim()) || k?.name || ""; };
/** What was saved, with whatever's been changed here since it was sent: that's all that's kept of here. */
export const changedSince = (now: HeldThing["values"], sent: HeldThing["values"], saved: HeldThing["values"]): HeldThing["values"] => (now === sent ? saved : { ...saved, ...Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== sent[k])) });
/** Whether someone is a player's to control. */
export const isPlayers = (k: Kin | undefined, values: HeldThing["values"]): boolean => !!k?.control && (values[k.control] ?? k.blanks.find((b) => b.key === k.control)?.starts) === "player";

/** Who's on this level, with who else the world has that can be. */
export function castOf(lists: HeldList[], can: HeldList["can"], level: HeldThing): Cast {
  const things = all(lists), of = (is: string) => can.find((c) => c.id === is), blanks = (is: string) => of(is)?.blanks ?? [], places = (is: string) => blanks(is).filter((b) => b.place === "placed" && b.many);
  const kin = places(level.is).flatMap((b) => b.of.flatMap((is): Kin[] => {
    const its = blanks(is), t = its.find((x) => x.token === "token"), token = t?.of[0], position = token && blanks(token).find((x) => x.token === "position")?.key;
    return t && token && position ? [{ is, name: of(is)!.name, field: b.key, blanks: its, token: { key: t.key, is: token, blanks: blanks(token), position, art: blanks(token).find((x) => x.token === "art")?.key ?? null }, control: its.find((x) => x.token === "control")?.key ?? null,
      choices: Object.fromEntries(Object.entries(picksFor(lists, its)).map(([k, cs]) => { const x = its.find((y) => y.key === k)!; return [k, cs.filter((c) => things.get(c.id)?.in !== "*").map((c) => { const t = things.get(c.id), says = x.keys && t && keyIn(x, blanks(t.is)), at = says && t.values[says]; return typeof at === "string" ? { ...c, under: at } : c; })]; })) }] : [];
  })).filter((k, i, them) => them.findIndex((x) => x.is === k.is) === i);
  const kind = new Map(kin.map((k) => [k.is, k])), tokenOf = (t: HeldThing) => things.get(String(t.values[kind.get(t.is)!.token.key])) ?? null, artOf = (t: HeldThing) => { const token = tokenOf(t), key = kind.get(t.is)!.token.art, v = key && token?.values[key]; return typeof v === "string" ? v : null; };
  const whos = (l: HeldThing) => places(l.is).flatMap((b) => idsIn(l.values[b.key])).flatMap((id) => { const t = things.get(id); return t && kind.has(t.is) ? [t] : []; });
  const on = new Map<string, HeldThing>();
  for (const l of things.values()) if (places(l.is).length) for (const t of whos(l)) on.set(t.id, l);
  const here = whos(level).map((t): Token => { const token = tokenOf(t); return { key: t.id, is: t.is, thing: t, token, values: t.values, at: spot(token?.values[kind.get(t.is)!.token.position]) ?? { x: 0, y: 0 }, art: artOf(t) }; });
  const offers = byName([...things.values()].filter((t) => kind.has(t.is) && t.in !== "*" && !(t.template && t.source)).map((t): Offer => { const k = kind.get(t.is)!, at = t.template ? undefined : on.get(t.id); return { id: t.id, is: t.is, name: t.name, art: artOf(t), character: !!k.control, player: isPlayers(k, t.values), copies: !!t.template, on: at ? { id: at.id, name: nameIn(lists, at) } : null, thing: t }; }));
  const has = [...here, ...offers.map((o) => o.thing)].flatMap((h) => kind.get(h.is)!.blanks.filter((b) => b.type === "pick" && b.token !== "token").flatMap((b) => idsIn(h.values[b.key]))).flatMap((id) => things.get(id) ?? []);
  return { kin, here, offers, parts: Object.fromEntries(has.map((t) => [t.id, t])), blanks: Object.fromEntries(kin.flatMap((k) => k.blanks.filter((b) => b.type === "pick" && b.token !== "token").flatMap((b) => b.of)).map((is) => [is, blanks(is)])) };
}

export type Who = "anyone" | "gm" | "player";
/** Those that match what's asked for: by name, and by who controls them. A creature is the game master's. */
export const offered = (offers: Offer[], query: string, who: Who = "anyone"): Offer[] => { const q = query.trim().toLowerCase(); return offers.filter((o) => o.name.toLowerCase().includes(q) && (who === "anyone" || o.player === (who === "player"))); };

/** What a field that holds something of its own is changed in: its own few fields right there, a choice of what the world has, or its own page. */
export type Inside = "fields" | "choice" | null;
export const insideOf = (b: HeldBlank, k: Kin): Inside => (b.type !== "pick" || b.many || b.token || b.leads || b.party ? null : k.choices[b.key]?.length ? "choice" : b.of.length === 1 ? "fields" : null);
/** Which of what's under a key says that key itself: it's filled in by that. */
export const keyIn = (b: HeldBlank, blanks: HeldBlank[]): string | undefined => (b.keys ? blanks.find((x) => x.type === "choice" && !x.many && !x.keys && JSON.stringify([...x.choices].sort()) === JSON.stringify([...b.keys!].sort()))?.key : undefined);
export const under = (v: HeldValue | undefined, key: string | null): string | null => { const x = key === null ? v : v && typeof v === "object" ? (v as Record<string, unknown>)[key] : null; return typeof x === "string" ? x : null; };
