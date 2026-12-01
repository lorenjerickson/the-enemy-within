import { asSpeed, feetPerSecond, formatSpeed } from "@/lib/speed";
import { MOVEMENT_TYPES } from "@/lib/creatureTypes";
import { characterContainers, getItem } from "@/lib/db/catalog";
import { characterPlayers, listTokenStatuses, tokenLabels } from "@/lib/db/tokens";
import { db } from "@/lib/db/connection";
import { currentScope, services } from "@/lib/services";
import { getStrain, listAfflictions } from "@/lib/db/effects";
import { describeCondition, whileWithin } from "@/lib/conditions";
import { effectText } from "@/lib/effectGrammar";
import { effectiveMaxHp, standingEffects } from "@/lib/creatureChanges";
import { tokenWho } from "@/lib/combat";
import { tokenHealth } from "@/lib/health";
import { describeStatus } from "@/lib/status";
import type { EquipSlot } from "@/lib/itemTypes";
import { allegianceOf, type Allegiance } from "@/lib/sides";

/** What a character sheet shows for a token: art, how they're doing, what they wear and carry, and what's on them. */
export interface Sheet {
  tokenId: number;
  name: string;
  kind: "character" | "creature";
  player: string | null;
  allegiance: Allegiance; // whose side they're on
  image: string | null; // their artwork
  token: string | null; // their map token, if there's no artwork
  health: { current: number; maximum: number; temporary: number } | null;
  down: boolean;
  effects: { source: string; text: string; left: string; affliction?: number }[]; // active statuses and effects, with time left (affliction: a catalog effect's id on them, for the GM to remove)
  equipment: { slot: EquipSlot; name: string; id: number; container: boolean }[];
  containers: { id: number; slot: EquipSlot; name: string; capacity: number; stacks: { id: number; name: string; qty: number; slots: EquipSlot[] }[] }[];
  characterId: number | null; // for changing what they carry (characters only)
  slots: EquipSlot[]; // their slots (to equip into)
  speeds: { type: string; text: string }[]; // how fast they move each way they can, as entered ("Running 70 mph")
}

const timeLeft = (minutes: number) => (minutes < 1 ? `${Math.max(1, Math.round(minutes * 10))} round${Math.round(minutes * 10) === 1 ? "" : "s"}` : minutes < 60 ? `${Math.round(minutes)} min` : `${Math.round(minutes / 60)} h`);

/** The sheet for a token on the map (null if it's gone or isn't anyone). */
export function sheetFor(tokenId: number): Sheet | null {
  const t = db.prepare<[number], { id: number; level_id: number; character_id: number | null; creature_kind_id: number | null; allegiance: string | null }>("SELECT id, level_id, character_id, creature_kind_id, allegiance FROM map_tokens WHERE id = ?").get(tokenId);
  const who = t && tokenWho(t.id);
  if (!t || !who) return null;
  const h = tokenHealth(t.id);
  const now = services.calendar.now(currentScope());
  return {
    tokenId: t.id,
    speeds: MOVEMENT_TYPES.filter((m) => feetPerSecond(asSpeed(who.movement?.[m] ?? 0)) > 0).map((m) => ({ type: m, text: formatSpeed(asSpeed(who.movement[m])) })),
    name: tokenLabels(t.level_id).get(t.id) ?? who.name,
    kind: t.character_id ? "character" : "creature",
    player: t.character_id ? characterPlayers().get(t.character_id) ?? null : null,
    allegiance: allegianceOf(t),
    image: who.image ?? null,
    token: who.token_overhead ?? null,
    health: h && (() => { const maximum = effectiveMaxHp(t.id, h.maximum); return { current: Math.min(h.current, maximum), maximum, temporary: h.temporary }; })(),
    down: !!h && h.current + h.temporary <= 0,
    effects: [
      // What they keep up by concentrating (on whoever it's on).
      ...(() => {
        const kept = [...listAfflictions(t.level_id)].flatMap(([id, list]) => list.filter((a) => a.by === t.id && a.condition.concentration && !whileWithin(a)).map((a) => ({ id, a })));
        const names = tokenLabels(t.level_id);
        return [...new Set(kept.map((k) => k.a.condition.name))].map((name) => ({ source: "Concentrating", text: `${name} on ${kept.filter((k) => k.a.condition.name === name).map((k) => names.get(k.id) ?? "someone").join(", ")}`, left: `${Math.max(...kept.filter((k) => k.a.condition.name === name).map((k) => k.a.left))} rounds` }));
      })(),
      // Strain on their attributes (outlasts what caused it; drains with rest).
      ...(Object.entries(getStrain(t.id)) as [string, number][]).map(([a, n]) => ({ source: "Strain", text: `${n} ${a} strain (−${n} ${a}, never below half)`, left: "until rested" })),
      ...standingEffects(t.id).filter((e) => e.modifiers.length).map((e) => ({ source: e.name, text: `${effectText(e)} (from ${e.from})`, left: "always" })),
      ...(listAfflictions(t.level_id).get(t.id) ?? []).map((a) => a.aura != null
        ? { source: a.condition.name, text: describeCondition(a.condition, false), left: `while within ${tokenLabels(t.level_id).get(a.aura) ?? "someone"}'s aura` } // ends as they leave it (nothing to remove)
        : a.area != null ? { source: a.condition.name, text: describeCondition(a.condition, false), left: "while in the area" } // ends as they step out
        : { source: a.condition.name, text: describeCondition(a.condition, false), left: `${a.left} round${a.left === 1 ? "" : "s"}`, affliction: a.id }),
      ...(listTokenStatuses(t.level_id).get(t.id) ?? []).filter((s) => s.boosts.length || s.grants.length).map((s) => ({ source: s.source, text: describeStatus(s), left: timeLeft(s.ends - now) })),
    ],
    equipment: (Object.entries(who.equipment ?? {}) as [EquipSlot, number | null][]).flatMap(([slot, id]) => {
      const item = id ? getItem(id) : undefined;
      return item ? [{ slot, name: item.name, id: item.id, container: !!item.capacity }] : [];
    }),
    containers: t.character_id
      ? characterContainers(t.character_id).map((c) => ({ id: c.container.id, slot: c.slot, name: c.container.name, capacity: c.container.capacity ?? 0, stacks: c.stacks.map((s) => ({ id: s.id, name: s.item.name, qty: s.qty, slots: s.item.slots })) }))
      : [],
    characterId: t.character_id,
    slots: Object.keys(who.equipment ?? {}) as EquipSlot[],
  };
}
