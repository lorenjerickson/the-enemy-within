/**
 * Where a system meets a map. The system says which of its entities a token is, which of its events a player declares,
 * and which happen because something moved; the platform fills in what they carry by its type. Neither names the other's.
 */
import { drawnRules } from "./rule-graph.ts";
import { lineage } from "./kinds.ts";
import { oneOf } from "./maps.ts";
import { asWords, nice } from "./phrases.ts";

/** One of the system's things, as its rules get it. `$token` is the token it is on the map, `$at` where that stands. */
export type Thing = { $is?: string; $token?: string; $at?: { x: number; y: number }; name?: string; [k: string]: unknown };
type Kind = { name?: string; kindOf?: string; stands?: "characters" | "creatures" | "all" };
type Event = { comes?: "declared" | "moved"; phrase?: string; roles: Record<string, { kind: string }>; fields: Record<string, string> };
type System = { kinds?: Record<string, Kind>; events?: Record<string, Event>; lists?: Record<string, { values?: unknown }> };

/** One thing an event carries that whoever declares it has to give: a token, a spot, one of a list, or a value they type. */
export type Ask = { name: string; label: string; token: boolean; spot: boolean; options: { id: string; name: string }[]; type: "int" | "text" | null; kind: "thing" | "value" | "yes-no" };
export type Declarable = { event: string; words: string; self: string | null; asks: Ask[]; problem: string | null };

const is = (b: System, entity: string | undefined, of: string) => !!entity && lineage((k) => b.kinds?.[k]?.kindOf, entity).includes(of);
const comes = (b: System, how: "declared" | "moved") => Object.entries(b.events ?? {}).filter(([, e]) => e.comes === how);

/** The entity a token is: one said to be exactly these, else one said to be every token. */
export function entityOf(b: object, token: "character" | "creature"): string | undefined {
  const kinds = Object.entries((b as System).kinds ?? {});
  return (kinds.find(([, k]) => k.stands === `${token}s`) ?? kinds.find(([, k]) => k.stands === "all"))?.[0];
}

/** What a token of this entity's player can declare, and what has to be given for each; `others` are the things not on the map. */
export function declarable(b: object, entity: string | undefined, others: Thing[]): Declarable[] {
  const sys = b as System, onMap = [entityOf(b, "character"), entityOf(b, "creature")];
  return comes(sys, "declared").map(([event, e]) => {
    // Whoever declares it is the first thing it carries that they can be.
    const self = Object.keys(e.roles).find((r) => is(sys, entity, e.roles[r]!.kind)) ?? null;
    const carried: [string, string][] = [...Object.entries(e.roles).map(([k, r]) => [k, r.kind] as [string, string]), ...Object.entries(e.fields)];
    const asks = carried.filter(([name]) => name !== self).map(([name, type]): Ask => {
      const each = oneOf(type) ?? [type], values = sys.lists?.[type]?.values;
      return { name, label: nice(asWords(name)), token: each.some((t) => onMap.some((o) => is(sys, o, t))), spot: each.includes("position"),
        options: type === "bool" ? [{ id: "true", name: "Yes" }, { id: "false", name: "No" }]
          : Array.isArray(values) ? values.map((v) => ({ id: String(v), name: nice(asWords(String(v))) }))
          : others.flatMap((o, i) => (each.some((t) => is(sys, o.$is, t)) ? [{ id: String(i), name: o.name ?? "" }] : [])),
        type: type === "int" || type === "text" ? type : null, kind: type === "bool" ? "yes-no" : Array.isArray(values) ? "value" : "thing" };
    });
    const none = asks.find((a) => !a.token && !a.spot && !a.type && !a.options.length);
    return { event, words: nice(e.phrase ?? asWords(event)), self, asks, problem: none ? `There's no ${none.label.toLowerCase()} to choose.` : null };
  });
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
