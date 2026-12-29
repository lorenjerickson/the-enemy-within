import { byName } from "@wanderlust/contracts";
import type { HeldBlank, HeldList, HeldValue } from "@wanderlust/contracts";

/** What a form holds while it's filled in: each control's own words, one for each in a list or under each key. */
export type Typed = Record<string, string | string[] | Record<string, string>>;
type Plain = string | number | boolean | null;

const words = (v: Plain | undefined) => (v == null ? "" : typeof v === "boolean" ? (v ? "yes" : "no") : String(v));
/** One control's words as the value they are; empty is nothing. */
function value(type: HeldBlank["type"], s: string): Plain {
  if (type === "text") return s === "" ? null : s;
  const t = s.trim();
  return t === "" ? null : type === "number" ? Number(t) : type === "yes-no" ? t === "yes" : t;
}
/** What there is, as the form shows it. */
export const typedFrom = (blanks: HeldBlank[], values: Record<string, HeldValue>): Typed =>
  Object.fromEntries(blanks.filter((b) => b.type).map((b) => {
    const v = b.key in values ? values[b.key]! : b.starts;
    return [b.key, b.keys ? Object.fromEntries(b.keys.map((k) => [k, words((v as Record<string, Plain> | null)?.[k])])) : b.many ? ((v as Plain[] | null) ?? []).map(words) : words(v as Plain)];
  }));
/** What the form says, as it's saved: everything on it. An empty place in a list isn't in the list. */
export const valuesFrom = (blanks: HeldBlank[], typed: Typed): Record<string, HeldValue> =>
  Object.fromEntries(blanks.filter((b) => b.type).map((b) => {
    const t = typed[b.key];
    return [b.key, b.keys ? Object.fromEntries(b.keys.map((k) => [k, value(b.type, (t as Record<string, string>)[k] ?? "")])) : b.many ? (t as string[]).map((s) => value(b.type, s)).filter((x) => x !== null) : value(b.type, t as string)];
  }));

/** What can be picked for each field that picks: what World's lists have of it. */
export const picksFor = (lists: HeldList[], blanks: HeldBlank[]): Record<string, { id: string; name: string }[]> =>
  Object.fromEntries(blanks.filter((b) => b.type === "pick").map((b) => [b.key, byName(lists.filter((l) => b.from.some((f) => f.key === l.key)).flatMap((l) => l.things).filter((t) => b.of.includes(t.is))).map((t) => ({ id: t.id, name: t.name }))]));
/** Everything that has this one picked, and in which field. */
export const pickedBy = (lists: HeldList[], id: string): string[] =>
  lists.flatMap((l) => l.things.flatMap((t) => (l.can.find((c) => c.id === t.is)?.blanks ?? []).filter((b) => b.type === "pick" && [t.values[b.key]].flatMap((v) => (v && typeof v === "object" ? Object.values(v) : [v])).includes(id)).map((b) => `${t.name} (${b.label})`)));
