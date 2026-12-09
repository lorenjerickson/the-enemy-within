import "@/lib/db/runCharacters"; // run_character_sheets
import { db, nameUnnamed } from "@/lib/db/connection";
import { runOneUntilConverted } from "@/lib/db/runState";
import { SEEN, seenBy } from "@/lib/db/campaignRows";
import { byId, from, inPlay, runPin, type Pin } from "@/lib/db/versions";
import { DEFAULT_TEMPLATE_COLORS, DEFAULT_GRID, DEFAULT_BACKGROUND, DEFAULT_MAP_IMAGE } from "@/lib/maps";
import type { MapBackground, MapImage, MapGrid, TemplateColors, MapLayer, StructureKind } from "@/lib/maps";

export interface Location {
  id: number;
  parentId: number | null;
  name: string;
  description: string;
}

/** A world's locations (at a pinned version, in a campaign or run; and a campaign's own), each with its ancestry path, e.g. "North America › United States › The West". */
export function listLocations(at: Pin): (Location & { path: string })[] {
  const all = db.prepare<[number, number], Location>(`SELECT id, parent_id AS parentId, name, description FROM ${from("locations", at)} AS locations WHERE world_id = ? AND ${SEEN}`).all(at.worldId, seenBy(at.campaignId));
  const byId = new Map(all.map((l) => [l.id, l]));
  const path = (l: Location, seen = new Set<number>()): string[] => {
    const parent = l.parentId !== null ? byId.get(l.parentId) : undefined;
    if (!parent || seen.has(parent.id)) return [];
    seen.add(parent.id);
    return [...path(parent, seen), parent.name];
  };
  return all
    .map((l) => ({ ...l, path: path(l).join(" › ") }))
    .sort((a, b) => `${a.path} › ${a.name}`.localeCompare(`${b.path} › ${b.name}`));
}

export function getLocation(id: number, at: Pin): Location | undefined {
  return db.prepare<[number, number, number], Location>(`SELECT id, parent_id AS parentId, name, description FROM ${from("locations", at)} AS locations WHERE id = ? AND world_id = ? AND ${SEEN}`).get(id, at.worldId, seenBy(at.campaignId));
}

/** Inserts when id is null, otherwise updates. */
export function saveLocation(id: number | null, l: Omit<Location, "id">, worldId = 1, campaignId?: number): number {
  if (id === null) {
    return Number(db.prepare<Omit<Location, "id"> & { worldId: number; campaignId: number | null }>("INSERT INTO locations (world_id, campaign_id, parent_id, name, description) VALUES (@worldId, @campaignId, @parentId, @name, @description)").run({ ...l, worldId, campaignId: campaignId ?? null }).lastInsertRowid);
  } else {
    db.prepare<Location & { worldId: number }>("UPDATE locations SET parent_id = @parentId, name = @name, description = @description WHERE id = @id AND world_id = @worldId").run({ ...l, id, worldId });
    return id;
  }
}

export interface MapLevel {
  id: number;
  locationId: number;
  name: string;
  position: number; // higher = further up
  background: MapBackground;
  mapImage: MapImage;
  grid: MapGrid;
  templateColors: TemplateColors;
  illumination: number; // global light level, 0 (dark) .. 1 (full)
  figureHeight: number; // portrait maps: how many grid cells tall a 1.8 m figure stands
  hideWalls: boolean; // the GM has hidden wall lines from their own view (players never see them)
  hidden: MapLayer[];
}

/** A location's levels (as play has them unless told where), top level first; a location always has at least one. */
export function listLevels(locationId: number, at: Pin = runPin()): MapLevel[] {
  const select = () =>
    db.prepare<
      [number],
      { id: number; locationId: number; name: string; position: number; background: string | null; map_image: string | null; grid: string | null; template_colors: string | null; illumination: number; figureHeight: number; hideWalls: 0 | 1 }
    >(`SELECT id, location_id AS locationId, name, position, background, map_image, grid, template_colors, illumination, figure_height AS figureHeight, hide_walls AS hideWalls FROM ${from("map_levels", at)} AS map_levels WHERE location_id = ? ORDER BY position DESC`
    ).all(locationId);
  let rows = select();
  if (rows.length === 0 && at.version === undefined) { // the working state only: a published version is as it was
    addLevel(locationId, "Ground");
    rows = select();
  }
  return rows.map(({ map_image, grid, template_colors, hideWalls, ...r }) => ({
    ...r,
    hideWalls: hideWalls === 1, // stored 1 / 0
    templateColors: { ...DEFAULT_TEMPLATE_COLORS, ...(template_colors ? JSON.parse(template_colors) : {}) },
    grid: grid ? { ...DEFAULT_GRID, ...JSON.parse(grid) } : DEFAULT_GRID,
    background: r.background ? { ...DEFAULT_BACKGROUND, ...JSON.parse(r.background) } : DEFAULT_BACKGROUND,
    mapImage: map_image ? { ...DEFAULT_MAP_IMAGE, ...JSON.parse(map_image) } : DEFAULT_MAP_IMAGE,
    hidden: db
      .prepare<[number], { layer: MapLayer }>("SELECT layer FROM level_hidden_layers WHERE level_id = ?")
      .all(r.id)
      .map((h) => h.layer),
  }));
}

/** Adds a level directly above or below `relativeTo` (or at the top when there is none yet). */
export function addLevel(locationId: number, name: string, relativeTo?: { levelId: number; where: "above" | "below" }): number {
  const positions = db
    .prepare<[number], { id: number; position: number }>("SELECT id, position FROM map_levels WHERE location_id = ? ORDER BY position")
    .all(locationId);
  let position = (positions.at(-1)?.position ?? 0) + 1;
  const i = relativeTo ? positions.findIndex((p) => p.id === relativeTo.levelId) : -1;
  if (i >= 0) {
    const here = positions[i].position;
    const neighbour = relativeTo!.where === "above" ? positions[i + 1]?.position ?? here + 2 : positions[i - 1]?.position ?? here - 2;
    position = (here + neighbour) / 2;
  }
  return Number(
    db.prepare<[number, string, number]>("INSERT INTO map_levels (location_id, name, position) VALUES (?, ?, ?)").run(locationId, name, position)
      .lastInsertRowid
  );
}

export function removeLevel(levelId: number): void {
  db.transaction(() => {
    db.prepare<[number]>("DELETE FROM map_tiles WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM map_structures WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM run_tokens WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM map_placements WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM ambient_clips WHERE sound_id IN (SELECT id FROM ambient_sounds WHERE level_id = ?)").run(levelId);
    db.prepare<[number]>("DELETE FROM ambient_sounds WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM positional_sounds WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM light_sources WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM map_notes WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM map_vfx WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM world_party_start WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM map_secrets WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM map_controls WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM run_encounters WHERE level_id = ?").run(levelId); // every run's: the level is gone
    db.prepare<[number]>("UPDATE map_structures SET target_level_id = NULL WHERE target_level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM level_hidden_layers WHERE level_id = ?").run(levelId);
    db.prepare<[number]>("DELETE FROM map_levels WHERE id = ?").run(levelId);
  })();
}

export function setLayerVisible(levelId: number, layer: MapLayer, visible: boolean): void {
  if (visible) {
    db.prepare<[number, string]>("DELETE FROM level_hidden_layers WHERE level_id = ? AND layer = ?").run(levelId, layer);
  } else {
    db.prepare<[number, string]>("INSERT OR IGNORE INTO level_hidden_layers (level_id, layer) VALUES (?, ?)").run(levelId, layer);
  }
}

export function saveBackground(levelId: number, background: MapBackground): void {
  db.prepare<[string, number]>("UPDATE map_levels SET background = ? WHERE id = ?").run(JSON.stringify(background), levelId);
}

export function saveMapImage(levelId: number, mapImage: MapImage): void {
  db.prepare<[string, number]>("UPDATE map_levels SET map_image = ? WHERE id = ?").run(JSON.stringify(mapImage), levelId);
}

export function saveGrid(levelId: number, grid: MapGrid): void {
  db.prepare<[string, number]>("UPDATE map_levels SET grid = ? WHERE id = ?").run(JSON.stringify(grid), levelId);
}

export function saveTemplateColors(levelId: number, colors: TemplateColors): void {
  db.prepare<[string, number]>("UPDATE map_levels SET template_colors = ? WHERE id = ?").run(JSON.stringify(colors), levelId);
}

/** Whether a map level is drawn side-on (portrait), where gravity applies. */
export function isPortraitLevel(levelId: number, at: Pin = runPin()): boolean {
  const row = db.prepare<[number], { map_image: string | null }>(`SELECT map_image FROM ${byId("map_levels", at)} AS m WHERE id = ?`).get(levelId);
  return !!row?.map_image && JSON.parse(row.map_image).perspective === "portrait";
}

/** A gridless level: positions anywhere, distances in straight lines (MapGrid.gridless). */
export function isGridlessLevel(levelId: number, at: Pin = runPin()): boolean {
  const row = db.prepare<[number], { grid: string | null }>(`SELECT grid FROM ${byId("map_levels", at)} AS m WHERE id = ?`).get(levelId);
  return !!row?.grid && !!JSON.parse(row.grid).gridless;
}

export interface PartyStart {
  level_id: number;
  location_id: number;
  location: string;
  level: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The party's starting area, if the GM has marked one (and its level still exists). */
export function getPartyStart(): PartyStart | undefined {
  return db
    .prepare<[number], PartyStart>(
      `SELECT p.level_id, l.id AS location_id, l.name AS location, m.name AS level, p.x, p.y, p.w, p.h
       FROM ${from("world_party_start", runPin())} p JOIN ${inPlay("map_levels")} m ON m.id = p.level_id JOIN ${inPlay("locations")} l ON l.id = m.location_id
       WHERE p.world_id = ?`
    )
    .get(runPin().worldId); // the run's world's, at its pin (part of the map, P5b-7d-3b)
}

export function savePartyStart(levelId: number, a: { x: number; y: number; w: number; h: number }): void {
  db.prepare(`INSERT OR REPLACE INTO world_party_start (world_id, level_id, x, y, w, h)
    SELECT l.world_id, ?, ?, ?, ?, ? FROM map_levels m JOIN locations l ON l.id = m.location_id WHERE m.id = ?`).run(levelId, a.x, a.y, a.w, a.h, levelId); // its map's world
}

export function clearPartyStart(worldId: number): void {
  db.prepare("DELETE FROM world_party_start WHERE world_id = ?").run(worldId);
}

export function saveFigureHeight(levelId: number, cells: number): void {
  db.prepare<[number, number]>("UPDATE map_levels SET figure_height = ? WHERE id = ?").run(Math.min(20, Math.max(0.1, cells)), levelId);
}

export function saveHideWalls(levelId: number, hide: boolean): void {
  db.prepare<[number, number]>("UPDATE map_levels SET hide_walls = ? WHERE id = ?").run(hide ? 1 : 0, levelId);
}

export function saveIllumination(levelId: number, illumination: number): void {
  db.prepare<[number, number]>("UPDATE map_levels SET illumination = ? WHERE id = ?").run(Math.min(1, Math.max(0, illumination)), levelId);
}

export function getIllumination(levelId: number, at: Pin = runPin()): number {
  return db.prepare<[number], { illumination: number }>(`SELECT illumination FROM ${byId("map_levels", at)} AS m WHERE id = ?`).get(levelId)?.illumination ?? 1;
}

/** Where the party is now: the level holding the most player characters' tokens, else the party start level. */
export function getCurrentLevelId(): number | undefined {
  const row = db
    .prepare<[], { level_id: number }>(
      `SELECT t.level_id FROM run_tokens t JOIN run_character_sheets c ON c.id = t.character_id
       WHERE c.player_id IS NOT NULL GROUP BY t.level_id ORDER BY COUNT(*) DESC, MAX(t.id) DESC LIMIT 1`
    )
    .get();
  return row?.level_id ?? getPartyStart()?.level_id;
}

export function setGmViewLevel(levelId: number | null): void {
  db.prepare("INSERT OR REPLACE INTO run_gm_view (run_id, level_id) VALUES (?, ?)").run(Number(runOneUntilConverted().runId), levelId); // TRANSITIONAL (P5b-7d-6)
}

/** The map the GM is working on: the level they loaded, else the party's. Encounters and the console use it. */
export function getGmLevelId(): number | undefined {
  const loaded = db.prepare<[], { level_id: number | null }>(`SELECT m.id AS level_id FROM run_gm_view g JOIN ${inPlay("map_levels")} m ON m.id = g.level_id WHERE g.run_id = ${Number(runOneUntilConverted().runId)}`).get()?.level_id; // TRANSITIONAL (P5b-7d-6)
  return loaded ?? getCurrentLevelId();
}
