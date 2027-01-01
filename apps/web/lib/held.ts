import { byName } from "@wanderlust/contracts";
import { isShape, sizesOf } from "@wanderlust/engine/system/area";
import { goes } from "@wanderlust/engine/system/lives-in";
import { lineIn } from "./level-lines";
import { kept } from "./level-areas";
import type { ConditionDraft, HeldAsks, HeldBlank, HeldCondition, HeldList, HeldThing, HeldValue } from "@wanderlust/contracts";

/** What a form holds while it's filled in: each control's own words, one for each in a list or under each key. */
export type Typed = Record<string, string | string[] | Record<string, string> | TypedAsk>;
/** The condition a field holds, while it's filled in: the system's or its own drawing, and each input's own words. */
export type TypedAsk = { asks: { condition: string } | { drawn: ConditionDraft }; with: Record<string, string> } | null;
export type Input = ConditionDraft["inputs"][number];
/** What a condition is asked with: the system's own, or the ones it was drawn with. */
export const inputsOf = (asks: HeldAsks | null, c: NonNullable<TypedAsk>): Input[] => ("drawn" in c.asks ? c.asks.drawn.inputs : asks?.conditions.find((x) => x.id === (c.asks as { condition: string }).condition)?.inputs ?? []);
type Plain = string | number | boolean | null;

const words = (v: Plain | undefined) => (v == null ? "" : typeof v === "boolean" ? (v ? "yes" : "no") : String(v));
/** One control's words as the value they are; empty is nothing. */
function value(type: HeldBlank["type"], s: string): Plain {
  if (type === "text") return s === "" ? null : s;
  const t = s.trim();
  return t === "" ? null : type === "number" ? Number(t) : type === "yes-no" ? t === "yes" : t;
}
const asksOf = (v: HeldValue): TypedAsk => {
  if (!v || typeof v !== "object" || !("with" in v)) return null;
  const c = v as HeldCondition;
  return { asks: "drawn" in c ? { drawn: c.drawn } : { condition: c.condition }, with: Object.fromEntries(Object.entries(c.with).map(([k, x]) => [k, words(x)])) };
};
const asked = (asks: HeldAsks | null, c: TypedAsk): HeldCondition | null => c && { ...c.asks, with: Object.fromEntries(inputsOf(asks, c).flatMap((i): [string, Plain][] => {
  const b = asks?.types[i.type];
  return b?.app ? [] : [[i.id, b?.type ? value(b.type, c.with[i.id] ?? "") : null]];
})) };
/** What there is, as the form shows it. */
export const typedFrom = (blanks: HeldBlank[], values: Record<string, HeldValue>): Typed =>
  Object.fromEntries(blanks.filter((b) => b.type).map((b) => {
    const v = b.key in values ? values[b.key]! : b.starts;
    return [b.key, b.type === "condition" ? asksOf(v) : b.type === "line" ? (lineIn(v) ?? []).flatMap((p) => [words(p.x), words(p.y)]) : b.type === "area" ? Object.fromEntries(["shape", "length", "width", "radius", "x", "y", "facing"].map((k) => [k, words((v as Record<string, Plain> | null)?.[k])])) : b.type === "position" ? { x: words((v as Record<string, Plain> | null)?.x), y: words((v as Record<string, Plain> | null)?.y) } : b.keys ? Object.fromEntries(b.keys.map((k) => [k, words((v as Record<string, Plain> | null)?.[k])])) : b.many ? ((v as Plain[] | null) ?? []).map(words) : words(v as Plain)];
  }));
/** Where something is, once both are filled in. */
const spot = ({ x, y }: Record<string, string>): HeldValue => (x?.trim() && y?.trim() ? { x: Number(x), y: Number(y) } : null);
/** A line once two of its points are filled in, across and down: those that are. */
const line = (t: string[]): HeldValue => { const points = Array.from({ length: t.length / 2 }, (_, i) => spot({ x: t[i * 2]!, y: t[i * 2 + 1]! })).filter((p) => p !== null) as { x: number; y: number }[]; return points.length > 1 ? { points } : null; };
/** An area once it has a shape: that shape's sizes, and where it is once both are filled in. */
const area = (t: Record<string, string>): HeldValue => {
  if (!isShape(t.shape)) return null;
  const at = spot(t as { x: string; y: string }) as { x: number; y: number } | null;
  return kept({ shape: t.shape, ...Object.fromEntries(sizesOf(t.shape).map((k) => [k, value("number", t[k] ?? "") as number | null])), x: at?.x ?? null, y: at?.y ?? null, facing: Number(t.facing || 0) });
};
/** What the form says, as it's saved: everything on it. An empty place in a list isn't in the list. */
export const valuesFrom = (blanks: HeldBlank[], typed: Typed, asks: HeldAsks | null = null): Record<string, HeldValue> =>
  Object.fromEntries(blanks.filter((b) => b.type).map((b) => {
    const t = typed[b.key];
    return [b.key, b.type === "condition" ? asked(asks, t as TypedAsk) : b.type === "line" ? line(t as string[]) : b.type === "area" ? area(t as Record<string, string>) : b.type === "position" ? spot(t as Record<string, string>) : b.keys ? Object.fromEntries(b.keys.map((k) => [k, value(b.type, (t as Record<string, string>)[k] ?? "")])) : b.many ? (t as string[]).map((s) => value(b.type, s)).filter((x) => x !== null) : value(b.type, t as string)];
  }));

/**
 * What a thing is called where it's one of several: when it has no name of its own, by what it puts somewhere if that's
 * what it's for, and by where it is otherwise. `lists`: all that the world has.
 */
export const nameIn = (lists: HeldList[], t: HeldThing): string => {
  if (t.name === t.what) {
    const blanks = thingsIn(lists).find((x) => x.t.id === t.id)?.blanks ?? [], ones = blanks.filter((b) => b.type === "pick" && !b.many && !b.keys), what = blanks.some((b) => b.type === "position") && ones.length === 1 ? thingsIn(lists).find((x) => x.t.id === t.values[ones[0]!.key])?.t : undefined;
    if (what && what.id !== t.id) return what.name;
  } else if (t.name !== t.source?.name) return t.name;
  const by = holderOf(lists, t.id);
  return by ? `${t.name} (${by.name})` : t.name;
};
const thingsIn = (lists: HeldList[]) => [...new Map(lists.flatMap((l) => l.things.map((t) => [t.id, { t, blanks: l.can.find((c) => c.id === t.is)?.blanks ?? [] }] as const))).values()];
const pickedIn = (b: HeldBlank, t: HeldThing): unknown[] => (b.type !== "pick" && b.type !== "condition" ? [] : [t.values[b.key]].flatMap((v): unknown[] => (v && typeof v === "object" ? Object.values("with" in v && b.type === "condition" ? (v as HeldCondition).with : v) : [v])));
/** The first thing that has this one in a field. */
const holderOf = (lists: HeldList[], id: string): HeldThing | undefined => { const has = (levels: boolean) => thingsIn(lists).find(({ t, blanks }) => blanks.some((b) => b.type === "pick" && (!levels || b.place === "levels" || b.place === "placed") && pickedIn(b, t).includes(id)))?.t; return has(true) ?? has(false); };
/** The way to one from what it lives in, the outermost first. */
export function wayTo(lists: HeldList[], id: string): HeldThing[] {
  const way: HeldThing[] = [];
  for (let at = holderOf(lists, id); at && at.id !== id && !way.includes(at); at = holderOf(lists, at.id)) way.unshift(at);
  return way;
}
/** What else goes when one is removed, because it lives only in it. */
export const goesToo = (lists: HeldList[], id: string): HeldThing[] => {
  const all = thingsIn(lists), out = new Set(goes(new Map(all.map(({ t, blanks }) => [t.id, blanks.filter((b) => !b.party && b.leads !== "from" && b.leads !== "to").flatMap((b) => pickedIn(b, t)).filter((x): x is string => typeof x === "string")])), new Set(all.filter(({ t }) => t.in === "*").map(({ t }) => t.id)), id).slice(1));
  return all.filter(({ t }) => out.has(t.id)).map(({ t }) => t);
};
/** Whether a level is at another location than this, or something placed is on another level. */
const atAnother = (lists: HeldList[], id: string, me?: string) => thingsIn(lists).some(({ t, blanks }) => t.id !== me && blanks.some((b) => (b.place === "levels" || b.place === "placed") && pickedIn(b, t).includes(id)));
/** One of the things to pick from; `copy`: picking it makes a copy, and `own`: it's the one that has the field's alone, so it goes when it's taken out. */
export type Choice = { id: string; name: string; copy?: true; own?: true };
/**
 * What can be picked for each field that picks: all that the world has of it, for a location's levels and what's placed on a
 * level only what isn't another's, and of a template what there is to copy and this thing's own. `me`: what has the fields.
 */
export const picksFor = (lists: HeldList[], blanks: HeldBlank[], me?: string): Record<string, Choice[]> => {
  const all = thingsIn(lists), has = (mine: boolean) => new Set(all.filter(({ t }) => (t.id === me) === mine).flatMap(({ t, blanks: its }) => its.filter((b) => b.type === "pick").flatMap((b) => pickedIn(b, t))));
  const [mine, others] = [has(true), has(false)];
  const choice = (b: HeldBlank, t: HeldThing): Choice | undefined => {
    if (!b.of.includes(t.is) || ((b.place === "levels" || b.place === "placed") && atAnother(lists, t.id, me))) return undefined;
    if (b.place === "placed" && !t.template) return { id: t.id, name: nameIn(lists, t), ...(mine.has(t.id) ? { own: true as const } : {}) };
    if (!t.template) return { id: t.id, name: t.system ? `${nameIn(lists, t)} · from the system` : nameIn(lists, t) };
    if (t.in === "*" && mine.has(t.id) && !others.has(t.id)) return { id: t.id, name: t.name, own: true };
    return t.source ? undefined : { id: t.id, name: `A copy of ${nameIn(lists, t)}`, copy: true };
  };
  return Object.fromEntries(blanks.filter((b) => b.type === "pick").map((b) => [b.key, byName(all.flatMap(({ t }) => choice(b, t) ?? []))]));
};
/** What's where one was, once what's in the fields was saved: the same thing, or the copy made of it. */
export function savedAs(id: string, sent: Record<string, HeldValue>, now: Record<string, HeldValue>): string {
  for (const [k, v] of Object.entries(sent)) {
    if (v === id) return typeof now[k] === "string" ? now[k] as string : id;
    if (!v || typeof v !== "object" || (!Array.isArray(v) && "with" in v)) continue; // a list has a `with` of its own
    const at = Object.entries(v).find(([, x]) => x === id)?.[0], got = at !== undefined && (now[k] as Record<string, unknown> | null)?.[at];
    if (typeof got === "string") return got;
  }
  return id;
}
/** What can be given to a condition, by its type: those very things. */
export const givesFor = (lists: HeldList[], asks: HeldAsks): Record<string, { id: string; name: string }[]> =>
  Object.fromEntries(Object.entries(asks.types).filter(([, b]) => b.type === "pick").map(([key, b]) => [key, byName(thingsIn(lists).flatMap(({ t }) => (b.of.includes(t.is) ? [{ id: t.id, name: nameIn(lists, t) }] : [])))]));
/** Everything that has this one picked, and in which field. */
export const pickedBy = (lists: HeldList[], id: string): string[] =>
  lists.flatMap((l) => l.things.flatMap((t) => (l.can.find((c) => c.id === t.is)?.blanks ?? []).filter((b) => pickedIn(b, t).includes(id)).map((b) => `${t.name} (${b.label})`)));
/** What has this one, by name: what has no name of its own is part of something, so that's what has it. */
export const hasIt = (lists: HeldList[], id: string): string[] =>
  [...new Set(thingsIn(lists).flatMap(({ t, blanks }) => (blanks.some((b) => pickedIn(b, t).includes(id)) ? [t.name === t.what ? holderOf(lists, t.id)?.name ?? t.name : t.name] : [])))];
/** The lists as they're shown: a campaign's characters and the world's it has are one, that new ones go in as the campaign's. */
export const shown = (lists: HeldList[]): HeldList[] => {
  const [ours, theirs] = lists.filter((l) => l.characters);
  return !theirs ? lists : lists.filter((l) => l !== theirs).map((l) => (l === ours ? { ...l, things: byName([...l.things, ...theirs.things]) } : l));
};
