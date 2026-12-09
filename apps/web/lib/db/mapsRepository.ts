/**
 * The maps service's SQLite repository (productization Phase 2, M-A): locations, levels and their settings, the party
 * start and the GM's view, over lib/db/maps.ts. Locations belong to a world (P5b-4b); a campaign and play read them, and
 * their levels, at the campaign's pin (P5b-7b-1), the World area as they are now.
 */
import type { LevelId, LocationId } from "@tew/domain";
import type { MapRepository } from "@tew/services/maps";
import { assertSingle } from "@tew/services/scope";
import {
  addLevel, clearPartyStart, getCurrentLevelId, getLocation, getPartyStart, listLevels, listLocations, removeLevel, saveBackground, saveFigureHeight,
  saveGrid, saveHideWalls, saveIllumination, saveLocation, saveMapImage, savePartyStart, saveTemplateColors, setGmViewLevel, setLayerVisible,
} from "@/lib/db/maps";
import { db } from "@/lib/db/connection";
import type { RunScope } from "@tew/services/scope";
import { knownWorld } from "@/lib/db/worldsRepository";
import { assertEditable, campaignOf } from "@/lib/db/campaignRows";
import { byId, inPlay, mapPin, pinOf } from "@/lib/db/versions";

export const sqliteMaps: MapRepository = {
  locations(scope) { knownWorld(scope); return listLocations(pinOf(scope)).map(({ path: _p, ...l }) => ({ ...l, id: l.id as LocationId, parentId: l.parentId as LocationId | null, worldId: scope.worldId })); },
  location(scope, id) { knownWorld(scope); const l = getLocation(id, pinOf(scope)); return l ? { ...l, id: l.id as LocationId, parentId: l.parentId as LocationId | null, worldId: scope.worldId } : undefined; },
  saveLocation(scope, id, l) { knownWorld(scope); if (id !== null) assertEditable("locations", id, campaignOf(scope)); return saveLocation(id, l, scope.worldId, campaignOf(scope)) as LocationId; },
  levels(scope, locationId) { knownWorld(scope); return listLevels(locationId, mapPin(scope)).map((l) => ({ ...l, id: l.id as LevelId, locationId: l.locationId as LocationId })); },
  level(scope, levelId) {
    knownWorld(scope);
    const at = db.prepare<[number], { location_id: number }>(`SELECT location_id FROM ${byId("map_levels", mapPin(scope))} AS m WHERE id = ?`).get(levelId)?.location_id;
    return at === undefined ? undefined : this.levels(scope, at as LocationId).find((l) => l.id === levelId);
  },
  addLevel(scope, locationId, name, relativeTo) { assertSingle(scope); return addLevel(locationId, name, relativeTo) as LevelId; },
  removeLevel(scope, levelId) { assertSingle(scope); removeLevel(levelId); },
  saveLevelSettings(scope, levelId, s) {
    assertSingle(scope);
    if (s.background) saveBackground(levelId, s.background);
    if (s.mapImage) saveMapImage(levelId, s.mapImage);
    if (s.grid) saveGrid(levelId, s.grid);
    if (s.templateColors) saveTemplateColors(levelId, s.templateColors);
    if (s.illumination !== undefined) saveIllumination(levelId, s.illumination);
    if (s.figureHeight !== undefined) saveFigureHeight(levelId, s.figureHeight);
    if (s.hideWalls !== undefined) saveHideWalls(levelId, s.hideWalls);
  },
  setLayerHidden(scope, levelId, layer, hidden) { assertSingle(scope); setLayerVisible(levelId, layer, !hidden); },
  partyStart(scope) { assertSingle(scope); const p = getPartyStart(); return p ? { levelId: p.level_id as LevelId, x: p.x, y: p.y, w: p.w, h: p.h } : undefined; },
  savePartyStart(scope, start) { if (start) savePartyStart(start.levelId, start); else clearPartyStart(scope.worldId); },
  gmViewLevel(scope) { assertSingle(scope); return (db.prepare<[], { level_id: number | null }>(`SELECT m.id AS level_id FROM run_gm_view g JOIN ${inPlay("map_levels")} m ON m.id = g.level_id WHERE g.run_id = ${Number((scope as RunScope).runId)}`).get()?.level_id ?? undefined) as LevelId | undefined; },
  setGmViewLevel(scope, levelId) { assertSingle(scope); setGmViewLevel(levelId); },
  partyLevel(scope) { assertSingle(scope); return getCurrentLevelId() as LevelId | undefined; },
};
