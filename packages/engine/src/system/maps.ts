/**
 * Fields that hold other things. A map holds one value for each of an enum's values that has one (none has to), written
 * `map<enum,value>`; the value can be a thing with a field that has to be the key it's under.
 * One of several entities is written `oneOf<a,b>`. A thing says which entity it is under `$is`, a name no field can have.
 * Any number of something is written `something[]`; each entry has to be one.
 * A field can hold a condition, written `condition`: each thing brings its own.
 */
import { isColor } from "./light.ts";
import { isDice } from "../dice.ts";
import { isArea } from "./area.ts";
import { isLine } from "./line.ts";
import { isPosition } from "./position.ts";
import { fieldsOf, lineage } from "./kinds.ts";
import { aThing } from "./phrases.ts";

type Field = { type: string; many?: true; name?: string; match?: string };
type System = { kinds?: Record<string, { name?: string; drawn?: boolean; kindOf?: string; fields?: Record<string, Field> }>; lists?: Record<string, { name?: string; values?: unknown }>; events?: Record<string, { drawn?: boolean; phrase?: string; roles?: Record<string, { kind: string }>; fields?: Record<string, unknown> }> };

export const mapOf = (type: string) => { const m = /^map<([^,<>]+),([^,<>]+)>$/.exec(type); return m ? { key: m[1]!, value: m[2]! } : undefined; };
/** The same for a type in the canvas's words, "Map of Color to Number", by the names of the canvas's enums. */
export const mapInWords = (type: string, enums: string[]) => { const key = enums.filter((e) => type.startsWith(`Map of ${e} to `)).sort((a, b) => b.length - a.length)[0]; return key === undefined ? undefined : { key, value: type.slice(`Map of ${key} to `.length) }; };
export const oneOf = (type: string) => /^oneOf<([^<>]+)>$/.exec(type)?.[1]!.split(",");

/** What an event carries, as its row writes it: "who:Entity, target:One of Entity, Place". Only a name with its colon starts another. */
export const partsIn = (carries: string) => carries.split(/,(?=[^:,]*:)/).filter((p) => p.trim()).map((p) => { const [name = "", type = ""] = p.split(":"); return { name: name.trim(), type: type.trim() }; });
/** The words of each it can be one of, or nothing when it isn't one of several. */
export const oneOfWords = (type: string) => (/^One of\b/.test(type) && !type.endsWith("[]") ? type.slice(6).split(",").map((w) => w.trim()).filter(Boolean) : undefined);

/** A list of an entity, as an input's type: `creatures` is the platform's older name for `creature[]`. */
export const manyOf = (id: string) => (id === "creature" ? "creatures" : id + "[]");
/** What a list is of; not a list: undefined. */
export const eachOf = (type: string) => (type === "creatures" ? "creature" : type.endsWith("[]") ? type.slice(0, -2) : undefined);

/** What a field holds. A relationship to many says so apart from its type, which is what each of them is. */
export const holdsIn = (f: { type: string; many?: true }): string => (f.many ? f.type + "[]" : f.type);

/** What there is in a list or a map, in order: what isn't there is left out, and nothing is an empty list. */
export const filled = (x: unknown): unknown[] => (x && typeof x === "object" ? Object.values(x) : []).filter((v) => v != null);

const says = (thing: unknown): string | undefined => { const is = thing && typeof thing === "object" ? (thing as { $is?: unknown }).$is : undefined; return typeof is === "string" ? is : undefined; };
/** Whether a thing says it's this entity, or a kind of it. One that doesn't say isn't. */
export const isA = (system: System, thing: unknown, entity: string) => { const is = says(thing); return is !== undefined && lineage((k) => system.kinds?.[k]?.kindOf, is).includes(entity); };

/** Why a thing an event carries can't be as it is: it isn't what's carried, or a field of its holds something that doesn't belong. */
export const badEntry = (system: System, event: { type: string; [k: string]: unknown }) => checks(system).entry(event);
/** Why a field of an entity can't hold this, if it can't: it's of another type, or doesn't match the key it's under. */
export const badField = (system: System, entity: string, at: string, held: unknown) => { const f = fieldsOf(system.kinds ?? {}, entity)[at], type = f ? holdsIn(f) : "", plain = system.kinds?.[type]; return checks(system).field(entity, at, held) ?? (plain && held != null && !isA(system, held, type) ? `${system.kinds![entity]?.name ?? entity}'s ${fieldsOf(system.kinds!, entity)[at]!.name} takes ${aThing(plain.name ?? type)}.` : undefined); };
function checks(system: System) {
  const kinds = system.kinds ?? {}, values = (id: string) => { const v = system.lists?.[id]?.values; return Array.isArray(v) ? v as unknown[] : []; };
  const named = (id: string) => kinds[id]?.name ?? (id === "position" ? "Position" : id), other = (thing: unknown, entity: string) => says(thing) !== undefined && !isA(system, thing, entity);
  return { entry, field };
  function field(entity: string, at: string, held: unknown, whose = entity): string | undefined {
    const field = fieldsOf(kinds, entity)[at];
    if (!field || held == null) return undefined;
    const type = holdsIn(field), where = `${named(whose)}'s ${field.name}`, choices = oneOf(type), each = eachOf(type), map = mapOf(type);
    return choices ? badChoice(choices, held, where) : each ? badList(each, held, where) : map ? badMap(map, held, field, where) : undefined;
  }
  function entry(event: { type: string; [k: string]: unknown }): string | undefined {
  const declared = system.events?.[event.type];
  if (!declared?.drawn) return undefined;
  const carried = [...Object.entries(declared.roles ?? {}).map(([k, r]) => [k, r.kind]), ...Object.entries(declared.fields ?? {}).map(([k, t]) => [k, /^list<(.+)>$/.exec(String(t))?.[1] ?? ""])] as [string, string][];
  for (const [name, type] of Object.entries(declared.fields ?? {})) {
    const of = /^list<(.+)>$/.exec(String(type))?.[1], choices = oneOf(String(type)), where = `“${declared.phrase}”: ${name}`;
    const bad = of ? badList(of, event[name], where) : choices && event[name] != null ? badChoice(choices, event[name], where) : undefined;
    if (bad) return bad;
  }
  for (const [name, kind] of carried) for (const thing of [event[name]].flat() as Record<string, unknown>[]) {
    if (!kinds[kind]) continue;
    if (other(thing, kind)) return `“${declared.phrase}” carries ${aThing(named(kind))} as ${name}, not ${aThing(named(says(thing)!))}.`;
    for (const at of Object.keys(fieldsOf(kinds, says(thing) ?? kind))) {
      const bad = field(says(thing) ?? kind, at, thing?.[at], kind);
      if (bad) return bad;
    }
  }
  return undefined;
}

  function badChoice(choices: string[], held: unknown, where: string): string | undefined {
    const all = choices.map(named).join(", ");
    if (says(held) === undefined) return `${where} has to say which it is: one of ${all}.`;
    return choices.some((c) => isA(system, held, c)) ? undefined : `${where} is ${aThing(named(says(held)!))}, not one of ${all}.`;
  }
  function badList(of: string, held: unknown, where: string): string | undefined {
    if (held == null) return undefined;
    if (!Array.isArray(held)) return `${where} has to be a list.`;
    const choices = oneOf(of);
    for (const [i, x] of held.entries()) {
      const bad = choices ? badChoice(choices, x, `${where}: entry ${i + 1}`) : of === "condition" || fits(of, x) ? undefined : `${where}: entry ${i + 1} isn't ${one(of)}.`;
      if (bad) return bad;
    }
    return undefined;
  }
  /** Whether a value is one of a plain type, an enum or an entity. */
  function fits(type: string, value: unknown): boolean {
    return kinds[type] ? !!value && typeof value === "object" && !Array.isArray(value) && !other(value, type) : type === "int" ? Number.isFinite(value) : type === "bool" ? typeof value === "boolean" : type === "text" ? typeof value === "string" : type === "diceFormula" ? isDice(value) : type === "position" ? isPosition(value) : type === "area" ? isArea(value) : type === "line" ? isLine(value) : type === "color" ? isColor(value) : type === "media" ? typeof value === "string" : values(type).includes(value);
  }
  function one(type: string) { return kinds[type] ? `one ${named(type)}` : { int: "a number", bool: "a yes or no", text: "text", diceFormula: "a dice formula", position: "a position", area: "an area", line: "a line", color: "a color", media: "a picture, sound or video" }[type] ?? `one of ${system.lists?.[type]?.name ?? type}'s values`; }
  function badMap(map: { key: string; value: string }, held: unknown, field: Field, where: string): string | undefined {
    const list = system.lists?.[map.key]?.name ?? map.key;
    if (typeof held !== "object" || Array.isArray(held)) return `${where} has to be a map.`;
    for (const [key, value] of Object.entries(held!)) {
      if (!values(map.key).includes(key)) return `${where}: ${key} isn't one of ${list}'s values.`;
      if (value == null) continue; // nothing there
      if (!fits(map.value, value)) return `${where}: what's under ${key} isn't ${one(map.value)}.`;
      if (!field.match) continue;
      const is = (value as Record<string, unknown>)[field.match];
      if (is !== key) return `${where}: what's under ${key} has ${fieldsOf(kinds, map.value)[field.match]?.name ?? field.match} ${is ?? "not set"}, so it doesn't go there.`;
    }
    return undefined;
  }
}
