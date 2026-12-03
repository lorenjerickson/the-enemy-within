import type { TrapArea } from "@/lib/traps";
import { db } from "@/lib/db/connection";
import type { MapTrigger } from "@/lib/triggers";
import { areaFires } from "@/lib/aoe";

/* Map triggers (the Traps layer is gone: traps are hazards, lib/hazards.ts; map_traps is kept empty for older exports). */

type MapTriggerRow = Omit<MapTrigger, "area" | "firesWhen" | "outcomes" | "firedFor" | "interact" | "findDc" | "found"> & { area: string; springs: string; outcomes: string; sprung: string; interact: number; find_dc: number; found: number };

const SELECT_TRIGGERS = "SELECT id, name, area, springs, who, often, outcomes, sprung, interact, visibility, find_dc, found FROM map_triggers";
const parseTrigger = ({ find_dc, springs, sprung, levelId: _l, ...r }: MapTriggerRow & { levelId?: number }): MapTrigger => ({ ...r, area: JSON.parse(r.area), firesWhen: areaFires(springs), outcomes: JSON.parse(r.outcomes), firedFor: JSON.parse(sprung), interact: !!r.interact, findDc: find_dc, found: !!r.found });

/** A level's map triggers. */
export function listMapTriggers(levelId: number): MapTrigger[] {
  return db.prepare<[number], MapTriggerRow>(`${SELECT_TRIGGERS} WHERE level_id = ? ORDER BY id`).all(levelId).map(parseTrigger);
}

export function getMapTrigger(id: number): (MapTrigger & { levelId: number }) | undefined {
  const r = db.prepare<[number], MapTriggerRow & { levelId: number }>(`${SELECT_TRIGGERS.replace("SELECT ", "SELECT level_id AS levelId, ")} WHERE id = ?`).get(id);
  return r ? { ...parseTrigger(r), levelId: r.levelId } : undefined;
}

/** Places a map trigger (springs on entering, once, doing nothing until it's given outcomes); returns its id. */
export function addMapTrigger(levelId: number, area: TrapArea, name = "Trigger"): number {
  return Number(db.prepare("INSERT INTO map_triggers (level_id, name, area) VALUES (?, ?, ?)").run(levelId, name, JSON.stringify(area)).lastInsertRowid);
}

/** Saves when a map trigger fires, for whom, how often, and what it does. */
export function saveMapTrigger(id: number, t: Omit<MapTrigger, "id" | "area" | "firedFor" | "found" | "interact" | "visibility" | "findDc"> & Partial<Pick<MapTrigger, "interact" | "visibility" | "findDc">>): void {
  db.prepare("UPDATE map_triggers SET name = @name, springs = @springs, who = @who, often = @often, outcomes = @outcomes, interact = @interact, visibility = @visibility, find_dc = @find_dc WHERE id = @id")
    .run({ name: t.name, who: t.who, often: t.often, springs: t.firesWhen.join(","), outcomes: JSON.stringify(t.outcomes), interact: t.interact ? 1 : 0, visibility: t.visibility ?? "gm", find_dc: t.findDc ?? 14, id });
}

/** A hidden trigger is found (a Search beat its DC, or someone set it off): players see it from now on. */
export function setMapTriggerFound(id: number, found = true): void {
  db.prepare("UPDATE map_triggers SET found = ? WHERE id = ?").run(found ? 1 : 0, id);
}

export function deleteMapTrigger(id: number): void {
  db.prepare("DELETE FROM map_triggers WHERE id = ?").run(id);
}

/** Records that a map trigger fired for a token. */
export function markMapTriggerSprung(id: number, tokenId: number): void {
  const t = getMapTrigger(id);
  if (t && !t.firedFor.includes(tokenId)) db.prepare("UPDATE map_triggers SET sprung = ? WHERE id = ?").run(JSON.stringify([...t.firedFor, tokenId]), id);
}

/** Re-arms a map trigger (whom it has fired for is forgotten). */
export function resetMapTrigger(id: number): void {
  db.prepare("UPDATE map_triggers SET sprung = '[]' WHERE id = ?").run(id);
}
