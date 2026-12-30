/**
 * Where a system meets a map. The system says which of its entities a token is, which of its events a player declares,
 * which happen because something moved, and which of its entities are actions; the platform fills in what they carry by its
 * type. Neither names the other's.
 */
import { isPlain } from "./area.ts";
import { drawnRules } from "./rule-graph.ts";
import { canBeOnMap, fieldsOf, lineage, onAMap, onlyOnMap, starting } from "./kinds.ts";
import { oneOf } from "./maps.ts";
import { asWords, nice } from "./phrases.ts";

/** One of the system's things, as its rules get it. `$token` is the token it is on the map, `$at` where that stands. */
export type Thing = { $is?: string; $token?: string; $at?: { x: number; y: number }; name?: string; [k: string]: unknown };
type Kind = { name?: string; kindOf?: string; onMap?: boolean; stands?: "characters" | "creatures" | "all" | "hazards" | "triggers"; fields?: Record<string, { type: string; name?: string; link?: true; inUse?: true; grantor?: true }>; grants?: string[]; values?: Record<string, unknown> };
/** What someone does with an area on the map that its entity has an event for. */
export type InArea = "enters" | "leaves" | "inside";
/** What someone does with something they have that its entity has an event for: it's in use from now on, or not any more. */
export type InUse = "used" | "unused";
/** It's the encounter itself, and it begins. */
export type Begins = "encounter";
/** When an action's event happens: every second it's active, or once, when it has had them all. */
export type OfAction = "second" | "completes";
type Event = { on?: string; comes?: "declared" | "moved" | OfAction | InArea | InUse | Begins; lasts?: string; phrase?: string; roles: Record<string, { kind: string }>; fields: Record<string, string> };
type System = { kinds?: Record<string, Kind>; events?: Record<string, Event>; lists?: Record<string, { values?: unknown }> };

/** One thing an event carries that whoever declares it has to give: a token, a spot, one of a list, or a value they type. */
export type Ask = { name: string; label: string; token: boolean; spot: boolean; options: { id: string; name: string }[]; type: "int" | "text" | null; kind: "thing" | "value" | "yes-no" };
export type Declarable = { event: string; words: string; self: string | null; asks: Ask[]; problem: string | null; /** What it is as an action, when it's one. */ action?: Action };
/** An action as it's chosen: its entity, its event, what it is before anything is chosen, and what's chosen for it. */
/** One of an action's events: when it happens, what it carries the action and whoever does it as, and what else it carries, with its type. */
type Hears = { when: OfAction; event: string; as: string | null; self: string | null; parts: [string, string][] };
type Action = { kind: string; name: string; /** Where in whoever does it what granted it is. */ from: string[]; hears: Hears[]; lasts: string; has: Record<string, unknown>; chosen: string[]; /** Its fields that are whoever does it. */ doer: string[] };

const is = (b: System, entity: string | undefined, of: string) => !!entity && lineage((k) => b.kinds?.[k]?.kindOf, entity).includes(of);
const comes = (b: System, how: Event["comes"]) => Object.entries(b.events ?? {}).filter(([, e]) => e.comes === how);

/** The entity a token is: one said to be exactly these, else one said to be every token, else Character or Creature, else the only one that can be on a map (what's a kind of it aside). */
export function entityOf(b: object, token: "character" | "creature"): string | undefined {
  const kinds = Object.entries((b as System).kinds ?? {});
  return (kinds.find(([, k]) => k.stands === `${token}s`) ?? kinds.find(([, k]) => k.stands === "all"))?.[0] ?? (b as { diagram?: { cards: { id: string; app?: string }[] } }).diagram?.cards.find((c) => c.app === token)?.id ?? onlyOnMap((b as System).kinds ?? {});
}

/** Whether something of this entity can be put on a map: it's said it can, or what it's a kind of is. */
export const placeable = (b: object, entity: string): boolean => lineage((k) => (b as System).kinds?.[k]?.kindOf, entity).some((k) => canBeOnMap((b as System).kinds?.[k]));

/** The entity the hazards or the triggers on a map are, when the system says one is: its rules decide what they do, not the platform. */
export const areaEntity = (b: object, area: "hazard" | "trigger"): string | undefined => Object.entries((b as System).kinds ?? {}).find(([, k]) => k.stands === `${area}s`)?.[0];
/** Whether any of its events comes this way. */
export const hears = (b: object, how: InArea | InUse | Begins): boolean => comes(b as System, how).length > 0;
/** The events an area, or something someone has, has when they do this with it: each carries it, and them when it says who. */
export function areaEvents(b: object, how: InArea | InUse | Begins, area: Thing, who?: Thing): { type: string; [k: string]: unknown }[] {
  const sys = b as System;
  return comes(sys, how).flatMap(([type, e]) => {
    if (!e.on || !is(sys, area.$is, e.on)) return [];
    const roles = Object.keys(e.roles), its = roles.find((r) => is(sys, area.$is, e.roles[r]!.kind)), others = roles.filter((r) => r !== its), theirs = who && others.find((r) => is(sys, who.$is, e.roles[r]!.kind));
    return others.length && !theirs ? [] : [{ type, ...(its ? { [its]: area } : {}), ...(theirs ? { [theirs]: who } : {}) }];
  });
}

/** The entities an encounter is one of each of: those with an event for when one begins. Nothing on the map is an encounter. */
export const encounterEntities = (b: object): string[] => [...new Set(comes(b as System, "encounter").flatMap(([, e]) => (e.on && !onAMap((b as System).kinds ?? {}, e.on) ? [e.on] : [])))];

/** What has to be given for something of this type; `others` are the things not on the map, and `me` whoever gives it: what they have can be chosen too. */
function asking(b: System, name: string, type: string, others: Thing[], label = nice(asWords(name)), me?: Thing): Ask {
  const onMap = [entityOf(b, "character"), entityOf(b, "creature")], each = oneOf(type) ?? [type], values = b.lists?.[type]?.values;
  return { name, label, token: each.some((t) => onMap.some((o) => is(b, o, t))), spot: each.includes("position"),
    options: type === "bool" ? [{ id: "true", name: "Yes" }, { id: "false", name: "No" }]
      : Array.isArray(values) ? values.map((v) => ({ id: String(v), name: nice(asWords(String(v))) }))
      : [...(me ? hasAll(me).filter(([, x]) => each.some((t) => is(b, x.$is, t))).map(([at, x]) => ({ id: JSON.stringify(at), name: `${x.name ?? ""} · ${at.filter((k) => !/^\d+$/.test(k)).map((k) => nice(asWords(k))).join(", ")}` })) : []),
        ...others.flatMap((o, i) => (each.some((t) => is(b, o.$is, t)) ? [{ id: String(i), name: o.name ?? "" }] : []))],
    type: type === "int" || type === "text" ? type : null, kind: type === "bool" ? "yes-no" : Array.isArray(values) ? "value" : "thing" };
}
const canGive = (a: Ask) => a.token || a.spot || !!a.type || !!a.options.length;

/** The event an entity has every second it's active, or when it completes, its own or the nearest it gets from what it's a kind of: having either makes it an action. */
function ofAction(b: object, entity: string, when: OfAction): string | undefined {
  const sys = b as System, all = comes(sys, when);
  for (const k of lineage((x) => sys.kinds?.[x]?.kindOf, entity)) { const own = all.find(([, e]) => e.on === k); if (own) return own[0]; }
}

/** What a field holds: the thing, or each in its list or map, with where in it that is. */
const heldIn = (v: unknown): [string[], Thing][] => (v && typeof v === "object" ? ("$is" in v ? [[[], v as Thing]] : Object.entries(v).flatMap(([k, x]): [string[], Thing][] => (x && typeof x === "object" && "$is" in x ? [[[k], x as Thing]] : []))) : []);
/** Whether something acts for itself, as whoever's on a map does: what holds it doesn't get its actions. */
const actsItself = (b: object, x: Thing) => !!x.$token || lineage((k) => (b as System).kinds?.[k]?.kindOf, x.$is!).some((k) => { const e = (b as System).kinds?.[k]; return e?.stands ? ["characters", "creatures", "all"].includes(e.stands) : canBeOnMap(e); });
/** An action a thing has, and what it has it from: itself (no path), or something it holds, at the end of the path. */
type Granted = { kind: string; from: string[]; by: Thing };
/** The actions a thing has: those its entity grants, its own and what it gets from what it's a kind of, and those of each thing its own fields hold, not of what's inside those. A field marked before as in use goes on, however deep. */
function granted(b: System, thing: Thing, from: string[] = [], above: Thing[] = []): Granted[] {
  if (!thing.$is || above.includes(thing)) return [];
  const of = (x: Thing, from: string[]) => [...new Set(lineage((k) => b.kinds?.[k]?.kindOf, x.$is!).flatMap((k) => b.kinds?.[k]?.grants ?? []))].map((kind) => ({ kind, from, by: x }));
  const own = of(thing, from);
  return [...own, ...Object.entries(fieldsOf(b.kinds ?? {}, thing.$is)).flatMap(([k, f]) => (f.inUse ? heldIn(thing[k]).flatMap(([at, x]) => granted(b, x, [...from, k, ...at], [...above, thing])) : above.length || f.link ? [] : heldIn(thing[k]).filter(([, x]) => x.$is && !actsItself(b, x)).flatMap(([at, x]) => of(x, [k, ...at]))))];
}

/** Everything a thing has, however deep, with where it is; someone on the map isn't something it has. */
export function hasAll(thing: Thing, at: string[] = [], above: Thing[] = []): [string[], Thing][] {
  if (above.includes(thing)) return [];
  return Object.entries(thing).filter(([k]) => !k.startsWith("$")).flatMap(([k, v]) => heldIn(v).filter(([, x]) => !x.$token && !isPlain(x.$is)).flatMap(([p, x]): [string[], Thing][] => [[[...at, k, ...p], x], ...hasAll(x, [...at, k, ...p], [...above, thing])]));
}
/** What a thing has in use, with where it is: what its own fields hold, and, however deep, what's in a field marked before. */
export function usedBy(b: object, thing: Thing, at: string[] = []): [string[], Thing][] {
  const kinds = (b as System).kinds ?? {};
  return thing.$is ? Object.entries(fieldsOf(kinds, thing.$is)).flatMap(([k, f]) => ((f as { inUse?: true }).inUse ? heldIn(thing[k]).filter(([, x]) => !x.$token).flatMap(([p, x]): [string[], Thing][] => [[[...at, k, ...p], x], ...usedBy(b, x, [...at, k, ...p])]) : at.length || (f as { link?: true }).link ? [] : heldIn(thing[k]).filter(([, x]) => x.$is && !isPlain(x.$is) && !actsItself(b, x)).map(([p, x]): [string[], Thing] => [[k, ...p], x]))) : [];
}
/** A plain copy of what a field holds, to keep: someone on the map stays who they are. */
export function copyOf(v: unknown, above: unknown[] = []): unknown {
  if (!v || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => copyOf(x, above));
  if ("$token" in v) return { $ref: v.$token };
  // Something that leads back to what has it is that one again.
  if (above.includes(v)) return { $ref: (v as Thing).$id };
  return Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== undefined && k !== "$of" && k !== "$path").map(([k, x]) => [k, copyOf(x, [...above, v])]));
}
/** The same to use: each `$ref` is that token again, or nothing when they aren't there. */
export function fromCopy(v: unknown, things: Map<string, Thing>): unknown {
  if (!v || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => fromCopy(x, things)).filter((x) => x !== undefined);
  if ("$ref" in v) return things.get(String(v.$ref));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fromCopy(x, things)]));
}
/** Whether two of those are the same, as far as anyone can tell. */
export const alike = (a: unknown, b: unknown) => JSON.stringify(copyOf(a)) === JSON.stringify(copyOf(b));
/** What a field holds once it's changed: all of it, under a map's key, or a list with one more or one fewer. */
export function changed(was: unknown, { how, what, at }: { how: string; what: unknown; at?: string }): unknown {
  if (how === "put") return at === undefined ? what : { ...(was as object | undefined), [at]: what ?? undefined };
  const list = Array.isArray(was) ? was : [];
  if (how === "add") return what == null ? list : [...list, what];
  const same = list.map((x, i) => (alike(x, what) ? i : -1)).filter((i) => i >= 0), mine = (what as Thing | null)?.$path as string[] | undefined, i = same.find((n) => String(n) === mine?.at(-1)) ?? same[0];
  return i === undefined ? list : list.filter((_, n) => n !== i);
}
/** What a field holds, in words. */
export const inWords = (v: unknown): string => (v == null ? "nothing" : typeof v === "boolean" ? (v ? "yes" : "no") : Array.isArray(v) ? v.map(inWords).join(", ") || "nothing" : typeof v === "object" ? String((v as Thing).name ?? "something") : String(v));

/** What a thing of this entity starts as. */
export const startsAs = (b: object, entity: string | undefined): Record<string, unknown> => (entity ? starting((b as System).kinds ?? {}, entity) : {});
/** A value of a thing that changed since: its own, or that of something it has, at the end of `path`. One that has gone changes nothing. */
export function setValue(thing: Thing, path: string[], value: string, to: unknown) {
  const at = path.reduce<unknown>((x, k) => (x && typeof x === "object" ? (x as Thing)[k] : undefined), thing);
  if (at && typeof at === "object") (at as Thing)[value] = to;
}
/** Says of everything a token's thing has whose it is and where, so that a change to it can be kept. Another token isn't something it has. */
export function markHeld(thing: Thing, /** What it only knows of, and isn't its own: the world, the campaign instance, a user. */ others?: Set<unknown>) {
  const go = (x: unknown, path: string[], above: unknown[]) => {
    if (!x || typeof x !== "object" || above.includes(x) || "$token" in x || others?.has(x)) return;
    if ("$is" in x) Object.assign(x, { $of: thing.$token, $path: path });
    for (const [k, v] of Object.entries(x)) if (!k.startsWith("$")) go(v, [...path, k], [...above, x]);
  };
  for (const [k, v] of Object.entries(thing)) if (!k.startsWith("$")) go(v, [k], []);
}
/** Whose value a rule changed, and where it is; nothing when it's nobody's on the map. */
export const whereHeld = (thing: Thing): { token: string; path: string[] } | undefined =>
  thing.$token ? { token: thing.$token, path: [] } : typeof thing.$of === "string" ? { token: thing.$of, path: thing.$path as string[] } : undefined;
/** What a value is called: its field's name, after the name of what has it when that isn't the token itself. */
export function valueWords(b: object, thing: Thing, value: string) {
  const name = nice((thing.$is && fieldsOf((b as System).kinds ?? {}, thing.$is)[value]?.name) || asWords(value));
  return thing.$token ? name : `${thing.name ?? "It"}: ${name}`;
}
/** An action by its entity, for one that's active already: having it was asked when it was chosen. */
export const actionOf = (b: object, kind: string, thing: Thing, others: Thing[], from: string[] = []): Declarable | undefined => {
  const by = from.reduce<unknown>((x, k) => (x && typeof x === "object" ? (x as Thing)[k] : undefined), thing) as Thing | undefined;
  return choosable(b as System, { kind, from, by }, thing, others)[0];
};

/** One of those as it can be chosen: what it has no value for is asked for, and so is what its event carries besides. */
function choosable(b: System, { kind, from, by }: Omit<Granted, "by"> & { by?: Thing }, thing: Thing, others: Thing[]): Declarable[] {
  const entity = thing.$is;
  const all = (["second", "completes"] as const).flatMap((when) => { const event = ofAction(b, kind, when); return event ? [{ when, event, e: b.events![event]! }] : []; });
  if (!all.length) return [];
  const words = b.kinds?.[kind]?.name ?? kind, fields = Object.entries(fieldsOf(b.kinds ?? {}, kind)).filter(([k]) => k !== "name"), lasts = all.find((x) => x.e.lasts)?.e.lasts;
  const has = startsAs(b, kind);
  for (const [k, f] of fields) if (f.grantor) { if (by && (oneOf(f.type) ?? [f.type]).some((t) => is(b, by.$is, t))) has[k] = by; else delete has[k]; }
  // What each of its events carries: the action, who's doing it, and what else.
  const hears = all.map(({ when, event, e }): Hears => {
    const as = Object.keys(e.roles).find((r) => is(b, kind, e.roles[r]!.kind)) ?? null, self = Object.keys(e.roles).find((r) => r !== as && is(b, entity, e.roles[r]!.kind)) ?? null;
    return { when, event, as, self, parts: [...Object.entries(e.roles).map(([k, r]) => [k, r.kind] as [string, string]), ...Object.entries(e.fields)].filter(([k]) => k !== as && k !== self) };
  });
  const doer = fields.filter(([k, f]) => hears.some((h) => h.self === k) && is(b, entity, f.type)).map(([k]) => k);
  const mine = fields.filter(([k, f]) => !f.grantor && !(k in has) && !doer.includes(k)).map(([k, f]) => asking(b, k, f.type, others, nice(f.name ?? asWords(k)), thing)).filter(canGive);
  const parts = [...new Map(hears.flatMap((h) => h.parts))].filter(([k]) => !doer.includes(k));
  const more = parts.filter(([k]) => !fields.some(([f]) => f === k)).map(([k, type]) => asking(b, k, type, others, undefined, thing)), none = more.find((a) => !canGive(a));
  return [{ event: "action:" + kind, words, self: hears[0]!.self, asks: [...mine, ...more],
    problem: !lasts ? "It doesn't say how long it lasts." : none ? `There's no ${none.label.toLowerCase()} to choose.` : null,
    action: { kind, name: words, from, hears, lasts: lasts ?? "", has, chosen: mine.map((a) => a.name), doer } }];
}

/** An active action's event for one second of it, or for when it completes, if it has that one: the action with everything chosen for it, and who's doing it. */
export function actionEvent(what: Declarable, id: string, me: Thing, carried: Record<string, unknown>, when: OfAction): { type: string; [k: string]: unknown } | undefined {
  const h = what.action!.hears.find((x) => x.when === when);
  if (!h) return undefined;
  const a = what.action!, action: Record<string, unknown> = { $is: a.kind, $action: id, name: a.name, ...a.has };
  for (const k of a.chosen) action[k] = carried[k];
  for (const k of a.doer) action[k] = me;
  return { type: h.event, ...(h.self ? { [h.self]: me } : {}), ...(h.as ? { [h.as]: action } : {}), ...Object.fromEntries(h.parts.map(([k]) => [k, k in action ? action[k] : carried[k]])) };
}
/** The most seconds it lasts, when that's more than none. */
export function longest(what: Declarable, carried: Record<string, unknown>): number | null {
  const a = what.action!, most = Number(a.has[a.lasts] ?? carried[a.lasts]);
  return most > 0 && Number.isFinite(most) ? most : null;
}

/** What this thing's player can declare, the actions it has first, and what has to be given for each; `others` are the things not on the map. */
export function declarable(b: object, thing: Thing, others: Thing[]): Declarable[] {
  const sys = b as System, entity = thing.$is;
  const has = granted(sys, thing), same = (a: Granted) => has.filter((x) => x.kind === a.kind), called = (a: Granted) => a.by.name ?? "";
  // One that several things grant is one for each of them, named after it, and after where that is when they're called the same.
  const actions = has.flatMap((a) => choosable(sys, a, thing, others).map((d) => (same(a).length < 2 ? d : { ...d, event: [d.event, ...a.from].join("/"),
    words: `${d.words} · ${called(a)}${same(a).some((x) => x !== a && called(x) === called(a)) && a.from.length ? ` (${a.from.at(-1)})` : ""}` })));
  return [...actions, ...comes(sys, "declared").map(([event, e]) => {
    // Whoever declares it is the first thing it carries that they can be.
    const self = Object.keys(e.roles).find((r) => is(sys, entity, e.roles[r]!.kind)) ?? null;
    const carried: [string, string][] = [...Object.entries(e.roles).map(([k, r]) => [k, r.kind] as [string, string]), ...Object.entries(e.fields)];
    const asks = carried.filter(([name]) => name !== self).map(([name, type]) => asking(sys, name, type, others, undefined, thing));
    const none = asks.find((a) => !canGive(a));
    return { event, words: nice(e.phrase ?? asWords(event)), self, asks, problem: none ? `There's no ${none.label.toLowerCase()} to choose.` : null };
  })];
}

/** What happens in the system when something has moved: what it carries first that can be that thing, where it was, and where it is. */
export function movedEvents(b: object, thing: Thing, from: object, to: object): { type: string; [k: string]: unknown }[] {
  const sys = b as System;
  return comes(sys, "moved").flatMap(([type, e]) => {
    const who = Object.keys(e.roles).find((r) => is(sys, thing.$is, e.roles[r]!.kind));
    if (!who) return [];
    const spots = Object.keys(e.fields).filter((f) => e.fields[f] === "position");
    return [{ type, [who]: thing, ...(spots.length > 1 ? { [spots[0]!]: from } : {}), ...(spots.length ? { [spots.at(-1)!]: to } : {}) }];
  });
}

/** Whether any of the system's drawn rules asks for something to move. */
export const asksToMove = (b: object) => drawnRules(b).some((d) => "rule" in d && /"move":/.test(JSON.stringify(d.rule)));
