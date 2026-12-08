/**
 * Hazards for the app's server code, through services.hazards (productization Phase 2, M-E): plain ids in, as play
 * passes them about; and the place rules that work across hazards, VFX and walls (fire spreading, water freezing or
 * thawing, fog, what blocks movement). Not for client components (it reaches the database); they use lib/hazards.ts.
 */
import type { HazardId, LevelId } from "@tew/domain";
import type { PlacedHazard } from "@tew/services/hazards";
import { fireHazards, fireReaches, ignite, inArea, inFogOf, waterReaches, type LastingArea, type Retrait } from "@/lib/aoe";
import type { Exposures } from "@/lib/exposure";
import { impassableEdges, isActive, type Hazard } from "@/lib/hazards";
import { listVfx } from "@/lib/mapThings";
import { listStructures } from "@/lib/structures";
import { movementBlockers, type Segment } from "@/lib/visibility";
import { currentScope, services } from "@/lib/services";
import type { CampaignScope } from "@tew/services/scope";

export { FOG_SIGHT_FT } from "@/lib/aoe"; // how far anyone sees into fog

const hazards = () => services.hazards;
const now = () => services.calendar.now(currentScope());
const fieldsOf = ({ id: _id, levelId: _l, ...h }: PlacedHazard) => h;

/** A level's hazards still in effect (not run out), in the order they were made. */
export const listLastingAreas = (levelId: number, scope: CampaignScope = currentScope()): PlacedHazard[] => hazards().hazards(scope, levelId as LevelId);
/** One hazard (or none: gone). */
export const getLastingArea = (id: number, scope: CampaignScope = currentScope()): PlacedHazard | undefined => hazards().hazard(scope, id as HazardId);
/** Makes a hazard (those run out go first); returns its id. */
export const addLastingArea = (levelId: number, a: Omit<Hazard, "id">, scope: CampaignScope = currentScope()): number => hazards().addHazard(scope, levelId as LevelId, a);
/** The GM (or play) changes a hazard: everything but where it is. */
export const updateLastingArea = (id: number, a: Omit<Hazard, "id">, scope: CampaignScope = currentScope()): void => hazards().saveHazard(scope, id as HazardId, a);
export const removeLastingArea = (id: number, scope: CampaignScope = currentScope()): void => hazards().removeHazard(scope, id as HazardId);
/** Deactivated (its effects end as if left) or resumed: a trigger, a script, the GM. */
export const setLastingAreaOff = (id: number, off: boolean, scope: CampaignScope = currentScope()): void => hazards().setDeactivated(scope, id as HazardId, off);
/** A hidden hazard is found (players see it from now on). */
export const setLastingAreaFound = (id: number): void => hazards().setFound(currentScope(), id as HazardId);
/** Hazards (on any level) that a script condition activates or deactivates. */
export const listScriptedHazards = (): PlacedHazard[] => hazards().scriptedHazards(currentScope());

export const getExposures = (levelId: number): Exposures => hazards().exposures(currentScope(), levelId as LevelId);
export const saveExposures = (levelId: number, all: Exposures): void => hazards().saveExposures(currentScope(), levelId as LevelId, all);
/** Levels where someone is still exposed to lingering harm (burning, poisoned…). */
export const exposedLevels = (): number[] => hazards().exposedLevels(currentScope());

/**
 * Every area that does something on a level now: its active hazards (switched on, not spent, always active or activated
 * and still active), and placed fire VFX (switched on), which burn whoever is in them like a lingering fire area.
 */
export function listHazards(levelId: number): LastingArea[] {
  const at = now();
  return [...listLastingAreas(levelId).filter((h) => isActive(h, at)), ...fireHazards(listVfx(levelId))];
}

/** Fire reaches these flammable hazards: each burns for a few rounds (`ignite`), then it's spent. */
export function igniteAreas(ids: number[]): void {
  for (const id of ids) {
    const h = getLastingArea(id);
    if (!h?.flammable) continue;
    updateLastingArea(id, fieldsOf(ignite(h, now())));
  }
}

/** Water changes (cold froze Deep water, fire thawed Frozen): the trait swapped. */
export function changeWater(changes: Retrait[]): void {
  for (const c of changes) {
    const h = getLastingArea(c.id);
    if (!h || !(h.traits ?? []).includes(c.from)) continue;
    updateLastingArea(c.id, { ...fieldsOf(h), traits: [...(h.traits ?? []).filter((t) => t !== c.from), c.to] });
  }
}

/** Out of a round: any fire on the level touching a flammable hazard sets it burning (and so on, as it spreads); fire or cold touching water. */
export function spreadFire(levelId: number): void {
  for (let pass = 0; pass < 10; pass++) {
    const active = listHazards(levelId), lit = fireReaches(active), water = waterReaches(active);
    if (!lit.length && !water.length) return;
    igniteAreas(lit);
    changeWater(water);
  }
}

/** Whether a spot (grid units, a token's centre) is in fog: a placed fog VFX, fog over the whole map, or an active hazard that obscures sight (smoke). */
export const inFog = (levelId: number, p: { x: number; y: number }): boolean => fogOn(levelId)(p);

/** The same, read once for many spots (Hide's blind spots). */
export function fogOn(levelId: number): (p: { x: number; y: number }) => boolean {
  const effects = listVfx(levelId), at = now(), smoke = listLastingAreas(levelId).filter((h) => h.obscures && isActive(h, at));
  return (p) => inFogOf(effects, p) || smoke.some((h) => inArea(h.area, p));
}

/** What stops someone moving on a level: walls, closed doors and windows, and Impassable hazards' outlines. */
export const moveBlockers = (levelId: number): Segment[] => [...movementBlockers(listStructures(levelId)), ...impassableEdges(listLastingAreas(levelId), now())];
