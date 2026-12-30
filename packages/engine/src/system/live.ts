/**
 * What there is while a campaign is played: the campaign instance, what it holds, what that holds, and so on, whether or
 * not any of it is on a map. Each has an id of its own, so whatever holds it holds that one and not a copy. The run's
 * log keeps what changed; something nothing holds any more is simply never reached again.
 */
import { isPlain } from "./area.ts";
import type { Command } from "./interpreter.ts";
import { fieldsOf, lineage } from "./kinds.ts";
import { eachOf, mapOf, oneOf } from "./maps.ts";
import { asWords, nice } from "./phrases.ts";
import { whereHeld, type Thing } from "./on-the-map.ts";

type Fields = Record<string, unknown>;
/** What changed: things by their id, and tokens by theirs, each with only the fields that changed; `null` is nothing any more. */
export type StateChange = { things: Record<string, Fields>; tokens: Record<string, Fields> };
type System = { kinds?: Record<string, { name?: string; kindOf?: string; fields?: Record<string, { type: string; name?: string }> }>; lists?: Record<string, { values?: unknown }>; commands?: Record<string, Command> };

const object = (v: unknown): v is Thing => !!v && typeof v === "object";
const own = (t: object) => Object.entries(t).filter(([k]) => !k.startsWith("$"));

/** Gives everything a thing starts with an id that's the same each time it's read. */
export function named<T extends Thing>(thing: T, id: string): T {
  (thing as Thing).$id = id;
  const go = (v: unknown, at: string) => { if (!object(v) || v.$id || v.$token) return; if (v.$is && !isPlain(v.$is)) v.$id = at; for (const [k, x] of own(v)) go(x, `${at}/${k}`); };
  for (const [k, v] of own(thing)) go(v, `${id}/${k}`);
  return thing;
}

/** The things by id, brought up to date one entry of the log at a time. */
export class Live {
  private readonly all = new Map<string, Thing>();
  constructor(private readonly tokens: Map<string, Thing>, roots: Thing[] = []) { for (const r of roots) this.know(r); }
  private know(v: unknown, seen = new Set<unknown>()) { if (!object(v) || seen.has(v) || v.$token) return; seen.add(v); if (typeof v.$id === "string") this.all.set(v.$id, v); for (const [, x] of own(v)) this.know(x, seen); }
  /** What the rules just made is there from now on. */
  learn(from: Thing[]) { const seen = new Set<unknown>(); for (const t of from) if (t.$token) { seen.add(t); for (const [, v] of own(t)) this.know(v, seen); } else this.know(t, seen); }
  get(id: string): Thing | undefined { return this.all.get(id) ?? this.tokens.get(id); }
  apply({ things, tokens }: StateChange) {
    for (const id of Object.keys(things)) if (!this.all.has(id)) this.all.set(id, { $id: id });
    for (const [into, set] of [[this.all, things], [this.tokens, tokens]] as const) for (const [id, fields] of Object.entries(set)) {
      const thing = into.get(id);
      if (thing) for (const [k, v] of Object.entries(fields)) if (v === null) delete thing[k]; else thing[k] = this.open(v);
    }
  }
  /** What the log kept of a value, to use: each reference is that very thing again, or nothing when it isn't there. */
  open(v: unknown): unknown {
    if (!object(v)) return v;
    if (Array.isArray(v)) return v.map((x) => this.open(x)).filter((x) => x !== undefined);
    if ("$ref" in v) return ((v.$in as string[] | undefined) ?? []).reduce<unknown>((x, k) => (object(x) ? x[k] : undefined), this.get(String(v.$ref)));
    const had = typeof v.$id === "string" ? this.all.get(v.$id) : undefined, into: Thing = had ?? {};
    if (typeof v.$id === "string" && !had) this.all.set(v.$id, into);
    if (had) for (const [k] of own(had)) if (!(k in v)) delete had[k];
    for (const [k, x] of Object.entries(v)) into[k] = this.open(x);
    return into;
  }
}

/** A value as the log keeps it: what has an id, or is on the map, by who it is. `on`: the token whose own value it is. */
function kept(v: unknown, on?: string): unknown {
  if (!object(v)) return v;
  if (Array.isArray(v)) return v.map((x) => kept(x, on));
  if (v.$token) return { $ref: v.$token };
  if (v.$id) return { $ref: v.$id };
  const whose = whereHeld(v);
  if (whose && whose.token !== on) return { $ref: whose.token, $in: whose.path };
  return Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== undefined && k !== "$of" && k !== "$path").map(([k, x]) => [k, kept(x, on)]));
}
/** Everything there is from these, as the log would keep it now. `skip`: the fields the app fills in, by id. */
export function snapshot(from: Thing[], skip: Record<string, string[]> = {}): StateChange {
  const out: StateChange = { things: {}, tokens: {} }, seen = new Set<unknown>(), todo: unknown[] = [...from];
  while (todo.length) {
    const t = todo.pop();
    if (!object(t) || seen.has(t)) continue;
    seen.add(t);
    const token = t.$token, id = t.$id as string | undefined;
    if (token || id) (token ? out.tokens : out.things)[(token ?? id)!] = { ...(t.$is && !token ? { $is: t.$is } : {}), ...Object.fromEntries(own(t).filter(([k, v]) => v !== undefined && !skip[(token ?? id)!]?.includes(k)).map(([k, v]) => [k, kept(v, token)])) };
    for (const [, v] of own(t)) todo.push(v);
  }
  return out;
}
/** What's different by now, or nothing when it's all as it was. */
export function difference(was: StateChange, now: StateChange): StateChange | null {
  const part = (a: Record<string, Fields>, b: Record<string, Fields>) => Object.fromEntries(Object.entries(b).flatMap(([id, fields]) => {
    const had = a[id] ?? {}, set: Fields = {};
    for (const k of new Set([...Object.keys(had), ...Object.keys(fields)])) if (JSON.stringify(had[k]) !== JSON.stringify(fields[k])) set[k] = fields[k] ?? null;
    return Object.keys(set).length || !a[id] ? [[id, set]] : [];
  }));
  const out = { things: part(was.things, now.things), tokens: part(was.tokens, now.tokens) };
  return Object.keys(out.things).length || Object.keys(out.tokens).length ? out : null;
}

/** Everything reached from here that has an id or is on the map, nearest first. */
export function reached(from: Thing[]): Thing[] {
  const seen = new Set<unknown>(), out: Thing[] = [], todo: unknown[] = [...from];
  while (todo.length) { const t = todo.shift(); if (!object(t) || seen.has(t)) continue; seen.add(t); if (t.$id || t.$token) out.push(t); for (const [, v] of own(t)) todo.push(v); }
  return out;
}
/** Whether one of a thing's own fields holds this. */
export const holds = (t: Thing, what: unknown) => own(t).some(([, v]) => v === what || (object(v) && !v.$is && Object.values(v).includes(what)));

const isOf = (b: System, t: Thing, entity: string) => !!t.$is && lineage((k) => b.kinds?.[k]?.kindOf, t.$is).includes(entity);
/** What to call a thing: its name, the first words it has, or what it is. */
export function callIt(b: object, t: Thing): string {
  const kinds = (b as System).kinds ?? {}, fields = t.$is ? fieldsOf(kinds, t.$is) : {}, words = Object.entries(fields).find(([k, f]) => f.type === "text" && t[k]);
  return String(t.name || (words && t[words[0]]) || (t.$is && kinds[t.$is]?.name) || "Something");
}
export const whatIs = (b: object, t: Thing): string => ((t.$is && (b as System).kinds?.[t.$is]?.name) || "") as string;
/** Media in a field, by what it's called. */
const calledMedia = (v: unknown, media: Map<string, string>): unknown => (typeof v === "string" ? media.get(v) || "something in the world's media" : Array.isArray(v) ? v.map((x) => calledMedia(x, media)) : object(v) ? Object.fromEntries(own(v).map(([k, x]) => [k, calledMedia(x, media)])) : v);
const areaWords = (v: Thing): string => [String(v.shape), ...["length", "width", "radius"].flatMap((k) => (v[k] == null ? [] : [`${k} ${v[k]}`])), ...(object(v.position) ? [`at ${v.position.x}, ${v.position.y}`] : [])].join(", ");
const said = (b: object, v: unknown): string => (v == null ? "nothing" : typeof v === "boolean" ? (v ? "yes" : "no") : Array.isArray(v) ? v.map((x) => said(b, x)).join(", ") || "nothing" : object(v) ? ("$asks" in v ? String(v.$name) : v.$is === "position" ? `${v.x}, ${v.y}` : v.$is === "area" ? areaWords(v) : v.$is === "line" ? `${v.length} long` : v.$is ? callIt(b, v) : own(v).map(([k, x]) => `${nice(asWords(k))}: ${said(b, x)}`).join(", ") || "nothing") : String(v));
/** What a thing's fields hold, in words. `media`: what's in the world's media library is called, by its id. */
export const valuesOf = (b: object, t: Thing, media: Map<string, string> = new Map()): { name: string; words: string }[] => (t.$is ? Object.entries(fieldsOf((b as System).kinds ?? {}, t.$is)).filter(([k]) => k !== "name").map(([k, f]) => ({ name: nice(f.name ?? asWords(k)), words: said(b, (eachOf(f.type) ?? mapOf(f.type)?.value ?? f.type) === "media" ? calledMedia(t[k], media) : t[k]) })) : []);

/** One thing a command carries, for whoever gives it to choose or type. */
export type Carry = { name: string; label: string; many: boolean; type: "number" | "text" | null; options: { id: string; name: string }[]; problem: string | null };
const idOf = (t: Thing) => (t.$token ?? t.$id) as string;
/** The commands there are for a thing, its own and those of what it's a kind of. */
export const commandsFor = (b: object, t: Thing): [string, Command][] => Object.entries((b as System).commands ?? {}).filter(([, c]) => isOf(b as System, t, c.on));
/** What a command asks for, from these things. */
export function carries(b: object, c: Command, things: Thing[]): Carry[] {
  const sys = b as System;
  return c.order.map((name) => {
    const type = c.roles[name]?.kind ?? c.fields[name]!;
    const many = /^list<(.*)>$/.exec(type)?.[1], one = many ?? type, values = sys.lists?.[one]?.values, each = oneOf(one) ?? [one];
    const options = one === "bool" ? [{ id: "true", name: "Yes" }, { id: "false", name: "No" }] : Array.isArray(values) ? values.map((v) => ({ id: String(v), name: nice(asWords(String(v))) }))
      : things.filter((t) => each.some((e) => isOf(sys, t, e))).map((t) => ({ id: idOf(t), name: callIt(b, t) })).sort((x, y) => x.name.localeCompare(y.name));
    const typed = one === "int" ? "number" as const : one === "text" || one === "dice" ? "text" as const : null, label = nice(asWords(name));
    return { name, label, many: !!many, type: typed, options, problem: typed || options.length || many ? null : `There's no ${label.toLowerCase()} to choose.` };
  });
}
/** What was given for each, as the command carries it; or the first that's missing. */
export function given(b: object, c: Command, asks: Carry[], came: Record<string, unknown>, things: Thing[]): { with: Record<string, unknown>; words: string[] } | { missing: string } {
  const out: Record<string, unknown> = {}, words: string[] = [];
  for (const a of asks) {
    const type = c.roles[a.name]?.kind ?? c.fields[a.name]!, one = type.replace(/^list<(.*)>$/, "$1"), thing = !a.type && one !== "bool" && !Array.isArray((b as System).lists?.[one]?.values);
    const get = (v: unknown): unknown => { if (a.type) return typeof v === (a.type === "number" ? "number" : "string") && v !== "" ? v : undefined; const o = a.options.find((x) => x.id === v); return !o ? undefined : one === "bool" ? o.id === "true" : thing ? things.find((t) => idOf(t) === o.id) : o.id; };
    const raw = came[a.name], v = a.many ? (Array.isArray(raw) ? raw.map(get) : undefined) : get(raw);
    if (v === undefined || (Array.isArray(v) && v.includes(undefined))) return { missing: a.label };
    out[a.name] = v; words.push(said(b, v));
  }
  return { with: out, words };
}
