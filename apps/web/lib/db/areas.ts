import { fireHazards, fireReaches, ignite, inArea, inFogOf, waterReaches, type Retrait } from "@/lib/aoe";
import type { LastingArea } from "@/lib/aoe";
import { db } from "@/lib/db/connection";
import { endAreaEffects } from "@/lib/db/effects";
import { getGameTime } from "@/lib/db/calendar";
import type { Exposures, Exposure } from "@/lib/exposure";
import { listVfx } from "@/lib/db/mapThings";
import { impassableEdges, isActive, type Hazard } from "@/lib/hazards";
import { listStructures } from "@/lib/db/structures";
import { movementBlockers, type Segment } from "@/lib/visibility";

/** Until E2b's migration: a hazard's stored settings under their old names (set off by…) read under the domain's. */
function asSpec(spec: Record<string, unknown>): Omit<Hazard, "id" | "name" | "ends"> {
  const { setOffBy, byTrigger, off, sprung, ...rest } = spec;
  return { ...rest, ...(setOffBy !== undefined && { activatedBy: setOffBy }), ...(byTrigger !== undefined && { activatedByTrigger: byTrigger }), ...(off !== undefined && { deactivated: off }), ...(sprung !== undefined && { activatedOn: sprung }) } as Omit<Hazard, "id" | "name" | "ends">;
}

export function addLastingArea(levelId: number, a: Omit<LastingArea, "id">): number {
  const { name, ends, ...spec } = a;
  for (const { id } of db.prepare<[number], { id: number }>("SELECT id FROM hazards WHERE ends <= ?").all(getGameTime())) endAreaEffects(id); // run out: as if left
  db.prepare("DELETE FROM hazards WHERE ends <= ?").run(getGameTime());
  return Number(db.prepare("INSERT INTO hazards (level_id, name, ends, spec) VALUES (?, ?, ?, ?)").run(levelId, name, ends, JSON.stringify(spec)).lastInsertRowid);
}

export function getExposures(levelId: number): Exposures {
  const r = db.prepare<[number], { data: string }>("SELECT data FROM level_exposure WHERE level_id = ?").get(levelId);
  return new Map(r ? (JSON.parse(r.data) as [number, Exposure[]][]) : []);
}

/** Levels where someone is still exposed to lingering harm (burning, poisoned…). */
export const exposedLevels = (): number[] => db.prepare<[], { level_id: number }>("SELECT level_id FROM level_exposure WHERE data != '[]'").all().map((r) => r.level_id);

export function saveExposures(levelId: number, all: Exposures): void {
  const data = [...all].filter(([, l]) => l.length);
  db.prepare("INSERT INTO level_exposure (level_id, data) VALUES (?, ?) ON CONFLICT (level_id) DO UPDATE SET data = excluded.data").run(levelId, JSON.stringify(data));
}

export { FOG_SIGHT_FT } from "@/lib/aoe"; // how far anyone sees into fog

/** Whether a spot (grid units, a token's centre) is in fog: a placed fog effect's oval, or fog over the whole map; switched on; or an active hazard that obscures sight (smoke). */
export const inFog = (levelId: number, p: { x: number; y: number }): boolean => fogOn(levelId)(p);

/** The same, read once for many spots (Hide's blind spots). */
export function fogOn(levelId: number): (p: { x: number; y: number }) => boolean {
  const effects = listVfx(levelId), now = getGameTime(), smoke = (listLastingAreas(levelId) as Hazard[]).filter((h) => h.obscures && isActive(h, now));
  return (p) => inFogOf(effects, p) || smoke.some((h) => inArea(h.area, p));
}

/**
 * Every area that does something on a level: its lasting areas, and placed fire map effects (switched on), which burn
 * whoever is in them like a lingering fire area (1d6 fire each interval, no save, +1 while inside, −2 after; the
 * areas design, Q7). A fire effect's area is the circle inside its rectangle; its id is the effect's, negated.
 */
export function listHazards(levelId: number): LastingArea[] {
  const now = getGameTime(); // those doing something now: switched on, not spent, always active or triggered and still active (dormant ones wait in hazards.ts)
  return [...listLastingAreas(levelId).filter((l) => isActive(l, now)), ...fireHazards(listVfx(levelId))];
}

/** One lasting area (or none, gone or run out). */
export function getLastingArea(id: number): (LastingArea & { level_id: number }) | undefined {
  const r = db.prepare<[number], { id: number; level_id: number; name: string; ends: number; spec: string }>("SELECT id, level_id, name, ends, spec FROM hazards WHERE id = ?").get(id);
  return r ? { id: r.id, level_id: r.level_id, name: r.name, ends: r.ends, ...asSpec(JSON.parse(r.spec)) } : undefined;
}

/** Fire reaches these flammable areas: each burns for a few rounds (`ignite`), then it's spent. */
export function igniteAreas(ids: number[]): void {
  for (const id of ids) {
    const a = getLastingArea(id);
    if (!a?.flammable) continue;
    const { id: _id, level_id: _l, ...rest } = a;
    updateLastingArea(id, ignite({ id, ...rest }, getGameTime()));
  }
}

/** Water changes (cold froze Deep water, fire thawed Frozen): the trait swapped. */
export function changeWater(changes: Retrait[]): void {
  for (const c of changes) {
    const a = getLastingArea(c.id) as (Hazard & { level_id: number }) | undefined;
    if (!a || !(a.traits ?? []).includes(c.from)) continue;
    const { id: _id, level_id: _l, ...rest } = a;
    updateLastingArea(c.id, { ...rest, traits: [...(a.traits ?? []).filter((t) => t !== c.from), c.to] });
  }
}

/** Out of a round: any fire on the level (a fire area, a fire map effect) touching a flammable area sets it burning (and so on, as it spreads). */
export function spreadFire(levelId: number): void {
  for (let pass = 0; pass < 10; pass++) {
    const hazards = listHazards(levelId), lit = fireReaches(hazards), water = waterReaches(hazards);
    if (!lit.length && !water.length) return;
    igniteAreas(lit);
    changeWater(water); // and fire or cold touching water: thawed or frozen
  }
}

/** A lasting area switched on or off (a trigger, the GM). */
export function setLastingAreaOff(id: number, off: boolean): void {
  const a = getLastingArea(id);
  if (!a) return;
  const { id: _id, level_id: _l, ...rest } = a;
  updateLastingArea(id, { ...rest, deactivated: off || undefined });
  if (off) endAreaEffects(id); // switched off: its effects on whoever is inside end as if they'd left (E6-5)
}

/** A hidden lasting area is found (players see it from now on). */
export function setLastingAreaFound(id: number): void {
  const a = getLastingArea(id);
  if (!a || a.found || (a.visibility ?? "shown") !== "hidden") return;
  const { id: _id, level_id: _l, ...rest } = a;
  updateLastingArea(id, { ...rest, found: true });
}

/** The GM changes a lasting area (everything but where it is). */
export function updateLastingArea(id: number, a: Omit<Hazard, "id">): void {
  const { name, ends, ...spec } = a;
  db.prepare<[string, number, string, number]>("UPDATE hazards SET name = ?, ends = ?, spec = ? WHERE id = ?").run(name, ends, JSON.stringify(spec), id);
}

/** What stops someone moving on a level: walls, closed doors and windows, and Impassable hazards' outlines. */
export const moveBlockers = (levelId: number): Segment[] => [...movementBlockers(listStructures(levelId)), ...impassableEdges(listLastingAreas(levelId) as Hazard[], getGameTime())];

/** Hazards (on any level) that a script condition activates or deactivates, with their levels. */
export function listScriptedHazards(): (Hazard & { level_id: number })[] {
  return db
    .prepare<[number], { id: number; level_id: number; name: string; ends: number; spec: string }>("SELECT id, level_id, name, ends, spec FROM hazards WHERE ends > ? AND (spec LIKE '%\"activatesWhen\":\"_%' OR spec LIKE '%\"deactivatesWhen\":\"_%') ORDER BY id")
    .all(getGameTime())
    .map((r) => ({ id: r.id, level_id: r.level_id, name: r.name, ends: r.ends, ...asSpec(JSON.parse(r.spec)) }));
}

/** A level's lasting areas still in effect. */
export function listLastingAreas(levelId: number): LastingArea[] {
  return db
    .prepare<[number, number], { id: number; name: string; ends: number; spec: string }>("SELECT id, name, ends, spec FROM hazards WHERE level_id = ? AND ends > ? ORDER BY id")
    .all(levelId, getGameTime())
    .map((r) => ({ id: r.id, name: r.name, ends: r.ends, ...asSpec(JSON.parse(r.spec)) }));
}

export function removeLastingArea(id: number): void {
  endAreaEffects(id); // removed: its effects on whoever is inside end as if they'd left (E6-5)
  db.prepare("DELETE FROM hazards WHERE id = ?").run(id);
}
