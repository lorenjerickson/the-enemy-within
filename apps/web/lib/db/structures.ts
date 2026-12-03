/**
 * Walls, doors, windows and level links on a level (its structures), and its tiles: storage (productization Phase 2:
 * split from lib/db/maps.ts in M-A5; their own area is M-B).
 */
import { db, nameUnnamed } from "@/lib/db/connection";
import { DEFAULT_TEMPLATE_COLORS, DEFAULT_GRID, DEFAULT_BACKGROUND, DEFAULT_MAP_IMAGE } from "@/lib/maps";
import type { MapBackground, MapImage, MapGrid, TemplateColors, MapLayer, StructureKind } from "@/lib/maps";
/** A placed tile, in grid cells (col/row of the top-left cell, plus size in cells). */
export interface MapTile {
  id: number;
  assetId: number;
  name: string; // asset name
  url: string;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export function listTiles(levelId: number): MapTile[] {
  return db
    .prepare<[number], MapTile>(
      `SELECT t.id, t.asset_id AS assetId, a.name, a.url, t.col, t.row, t.cols, t.rows FROM map_tiles t
       JOIN assets a ON a.id = t.asset_id WHERE t.level_id = ? ORDER BY t.id`
    )
    .all(levelId);
}

export function addTile(levelId: number, t: Omit<MapTile, "id" | "url" | "name">): void {
  db.prepare<Omit<MapTile, "id" | "url" | "name"> & { level_id: number }>(
    "INSERT INTO map_tiles (level_id, asset_id, col, row, cols, rows) VALUES (@level_id, @assetId, @col, @row, @cols, @rows)"
  ).run({ ...t, level_id: levelId });
}

export function getTileLevel(id: number): number | undefined {
  return db.prepare<[number], { level_id: number }>("SELECT level_id FROM map_tiles WHERE id = ?").get(id)?.level_id;
}

export function moveTile(id: number, col: number, row: number): void {
  db.prepare<[number, number, number]>("UPDATE map_tiles SET col = ?, row = ? WHERE id = ?").run(col, row, id);
}

export function deleteTile(id: number): void {
  db.prepare<[number]>("DELETE FROM map_tiles WHERE id = ?").run(id);
}

export interface MapStructure {
  id: number;
  kind: StructureKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  targetLevelId: number | null; // a level link's other end
  targetName: string | null; // that level's name (joined in)
  open: boolean; // doors only
  name: string | null; // doors only, for scripts
  locked: boolean; // doors only: a locked door stays shut until the GM or a successful pick lock unlocks it
  lockDc: number; // doors only: the roll a pick lock needs
}

/** A structure as stored (flags as 1 / 0), under the domain's names. */
type StructureRow = Omit<MapStructure, "open" | "locked"> & { open: number; locked: number };
const asStructure = (r: StructureRow): MapStructure => ({ ...r, open: r.open === 1, locked: r.locked === 1 });
const STRUCTURE_COLUMNS = "s.id, s.kind, s.x1, s.y1, s.x2, s.y2, s.target_level_id AS targetLevelId, s.open, s.name, s.locked, s.lock_dc AS lockDc";

export function listStructures(levelId: number): MapStructure[] {
  return db
    .prepare<[number], StructureRow>(
      `SELECT ${STRUCTURE_COLUMNS}, l.name AS targetName
       FROM map_structures s LEFT JOIN map_levels l ON l.id = s.target_level_id WHERE s.level_id = ? ORDER BY s.id`
    )
    .all(levelId).map(asStructure);
}

export function addStructure(levelId: number, s: Omit<MapStructure, "id" | "targetName" | "open" | "name" | "locked" | "lockDc">): void {
  db.prepare<Omit<MapStructure, "id" | "targetName" | "open" | "name" | "locked" | "lockDc"> & { levelId: number }>(
    `INSERT INTO map_structures (level_id, kind, x1, y1, x2, y2, target_level_id)
     VALUES (@levelId, @kind, @x1, @y1, @x2, @y2, @targetLevelId)`
  ).run({ ...s, levelId });
  nameUnnamed();
}

export function deleteStructure(id: number): void {
  db.prepare<[number]>("DELETE FROM map_structures WHERE id = ?").run(id);
}

/** Moves a line's two ends (a wall made longer or shorter); level links don't move. */
export function setStructureEnds(id: number, e: { x1: number; y1: number; x2: number; y2: number }): void {
  db.prepare("UPDATE map_structures SET x1 = @x1, y1 = @y1, x2 = @x2, y2 = @y2 WHERE id = @id AND kind != 'staircase'").run({ ...e, id });
}

/**
 * Breaks a line in two at a point on it: the line now ends there, and a second piece of the same kind (a door: open
 * and locked the same) runs on to the old end. Returns the new piece's id; a level link or a point at an end: none.
 */
export function splitStructure(id: number, at: { x: number; y: number }): number | null {
  const s = db.prepare<[number], { level_id: number; kind: string; x1: number; y1: number; x2: number; y2: number; open: number; locked: number; lock_dc: number }>(
    "SELECT level_id, kind, x1, y1, x2, y2, open, locked, lock_dc FROM map_structures WHERE id = ?"
  ).get(id);
  if (!s || s.kind === "staircase" || (at.x === s.x1 && at.y === s.y1) || (at.x === s.x2 && at.y === s.y2)) return null;
  return db.transaction(() => {
    db.prepare("UPDATE map_structures SET x2 = ?, y2 = ? WHERE id = ?").run(at.x, at.y, id);
    const made = Number(db.prepare("INSERT INTO map_structures (level_id, kind, x1, y1, x2, y2, open, locked, lock_dc) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(s.level_id, s.kind, at.x, at.y, s.x2, s.y2, s.open, s.locked, s.lock_dc).lastInsertRowid);
    nameUnnamed();
    return made;
  })();
}

/** Removes every structure on a level (walls, doors, windows, stairs, level links); returns how many. */
export function deleteLevelStructures(levelId: number): number {
  return db.prepare<[number]>("DELETE FROM map_structures WHERE level_id = ?").run(levelId).changes;
}

/** Opens or closes a door. A locked door can't be opened (unlock it first). */
export function setDoorOpen(id: number, open: boolean): void {
  db.prepare<[number, number, number]>("UPDATE map_structures SET open = ? WHERE id = ? AND kind = 'door' AND (locked = 0 OR ? = 0)").run(open ? 1 : 0, id, open ? 1 : 0);
}

/** Locks (and shuts) or unlocks a door. */
export function setDoorLocked(id: number, locked: boolean): void {
  db.prepare<[number, number, number]>(
    "UPDATE map_structures SET locked = ?, open = CASE WHEN ? = 1 THEN 0 ELSE open END WHERE id = ? AND kind = 'door'"
  ).run(locked ? 1 : 0, locked ? 1 : 0, id);
}

export function setLockDc(id: number, dc: number): void {
  db.prepare<[number, number]>("UPDATE map_structures SET lock_dc = ? WHERE id = ? AND kind = 'door'").run(Math.max(1, Math.round(dc)), id);
}

/** A door as the structure list stores it, with its level (for pick lock). */
export function getDoor(id: number): (MapStructure & { level_id: number }) | undefined {
  const r = db
    .prepare<[number], StructureRow & { level_id: number }>(`SELECT ${STRUCTURE_COLUMNS}, NULL AS targetName, s.level_id FROM map_structures s WHERE s.id = ? AND s.kind = 'door'`)
    .get(id);
  return r ? { ...asStructure(r), level_id: r.level_id } : undefined;
}
