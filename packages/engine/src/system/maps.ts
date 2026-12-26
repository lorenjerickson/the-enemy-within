/**
 * A field that's a map: one value for each of an enum's values that has one (none has to). Its type is written
 * `map<enum,value>`. The value can be a thing with a field that has to be the key it's under, such as an item's slot.
 */
import { fieldsOf } from "./kinds.ts";

type Field = { type: string; name?: string; match?: string };
type System = { kinds?: Record<string, { name?: string; drawn?: boolean; kindOf?: string; fields?: Record<string, Field> }>; lists?: Record<string, { name?: string; values?: unknown }>; events?: Record<string, { drawn?: boolean; phrase?: string; roles?: Record<string, { kind: string }>; fields?: Record<string, unknown> }> };

export const mapOf = (type: string) => { const m = /^map<([^,<>]+),([^,<>]+)>$/.exec(type); return m ? { key: m[1]!, value: m[2]! } : undefined; };

/** Why a thing an event carries can't be as it is: a map of its with an entry that doesn't belong. */
export function badEntry(system: System, event: { type: string; [k: string]: unknown }): string | undefined {
  const declared = system.events?.[event.type];
  if (!declared?.drawn) return undefined;
  const kinds = system.kinds ?? {}, values = (id: string) => { const v = system.lists?.[id]?.values; return Array.isArray(v) ? v as unknown[] : []; };
  const carried = [...Object.entries(declared.roles ?? {}).map(([k, r]) => [k, r.kind]), ...Object.entries(declared.fields ?? {}).map(([k, t]) => [k, /^list<(.+)>$/.exec(String(t))?.[1] ?? ""])] as [string, string][];
  for (const [name, kind] of carried) for (const thing of [event[name]].flat() as Record<string, unknown>[]) for (const [at, field] of Object.entries(fieldsOf(kinds, kind))) {
    const map = mapOf(field.type), held = map && thing?.[at];
    if (!map || held == null) continue;
    const where = `${kinds[kind]!.name}'s ${field.name}`, of = kinds[map.value], list = system.lists?.[map.key]?.name ?? map.key;
    if (typeof held !== "object" || Array.isArray(held)) return `${where} has to be a map.`;
    for (const [key, value] of Object.entries(held)) {
      if (!values(map.key).includes(key)) return `${where}: ${key} isn't one of ${list}'s values.`;
      if (value == null) continue; // nothing there
      const fits = of ? typeof value === "object" && !Array.isArray(value) : map.value === "int" ? Number.isInteger(value) : map.value === "bool" ? typeof value === "boolean" : map.value === "text" ? typeof value === "string" : values(map.value).includes(value);
      if (!fits) return `${where}: what's under ${key} isn't ${of ? `one ${of.name}` : { int: "a whole number", bool: "a yes or no", text: "text" }[map.value] ?? `one of ${system.lists?.[map.value]?.name ?? map.value}'s values`}.`;
      if (!field.match) continue;
      const is = (value as Record<string, unknown>)[field.match];
      if (is !== key) return `${where}: what's under ${key} has ${fieldsOf(kinds, map.value)[field.match]?.name ?? field.match} ${is ?? "not set"}, so it doesn't go there.`;
    }
  }
  return undefined;
}
