/**
 * The structures service's SQLite repository (productization Phase 2, M-B): walls, doors, windows, stairs and level
 * links, each door's state, and tiles. A door's open and locked on the structure is how a run starts; play's is the
 * run's (lib/db/runState.ts).
 */
import type { AssetId, LevelId, StructureId } from "@tew/domain";
import type { PlacedStructure, PlacedTile, StructureRepository } from "@tew/services/structures";
import { assertSingle } from "@tew/services/scope";
import { db, nameUnnamed } from "@/lib/db/connection";
import { PLAY_RUN, inPlayScope } from "@/lib/db/runState";
import { from, mapPin } from "@/lib/db/versions";

/** A structure as stored (flags as 1 / 0), under the domain's names. */
type Row = Omit<PlacedStructure, "open" | "locked"> & { open: number; locked: number };
const asPlaced = (r: Row): PlacedStructure => ({ ...r, open: r.open === 1, locked: r.locked === 1 });
/** Walls and doors as the scope reads the map (lib/db/versions.ts, mapPin), with play's door state over them. */
const selectStructures = (scope: { worldId: number }) => {
  const at = mapPin(scope), play = inPlayScope(scope);
  return `SELECT s.id, s.level_id AS levelId, s.kind, s.x1, s.y1, s.x2, s.y2, s.target_level_id AS targetLevelId, s.name, s.lock_dc AS lockDc,
    ${play ? "COALESCE(r.open, s.open) AS open, COALESCE(r.locked, s.locked) AS locked" : "s.open, s.locked"}, l.name AS targetName
    FROM ${from("map_structures", at)} s LEFT JOIN ${from("map_levels", at)} l ON l.id = s.target_level_id
    ${play ? `LEFT JOIN run_structures r ON r.structure_id = s.id AND r.run_id = ${PLAY_RUN}` : ""}`;
};
const selectTiles = (scope: { worldId: number }) => `SELECT t.id, t.level_id AS levelId, t.asset_id AS assetId, t.col, t.row, t.cols, t.rows, a.name, a.url
  FROM ${from("map_tiles", mapPin(scope))} t JOIN assets a ON a.id = t.asset_id`;

export const sqliteStructures: StructureRepository = {
  structures(scope, levelId) {
    assertSingle(scope);
    return db.prepare<[number], Row>(`${selectStructures(scope)} WHERE s.level_id = ? ORDER BY s.id`).all(levelId).map(asPlaced);
  },
  structure(scope, id) {
    assertSingle(scope);
    const r = db.prepare<[number], Row>(`${selectStructures(scope)} WHERE s.id = ?`).get(id);
    return r ? asPlaced(r) : undefined;
  },
  addStructure(scope, levelId, s) {
    assertSingle(scope);
    const id = db
      .prepare("INSERT INTO map_structures (level_id, kind, x1, y1, x2, y2, target_level_id) VALUES (@levelId, @kind, @x1, @y1, @x2, @y2, @targetLevelId)")
      .run({ ...s, levelId }).lastInsertRowid;
    nameUnnamed();
    return Number(id) as StructureId;
  },
  removeStructure(scope, id) {
    assertSingle(scope);
    db.prepare<[number]>("DELETE FROM map_structures WHERE id = ?").run(id);
    db.prepare<[number]>("DELETE FROM run_structures WHERE structure_id = ?").run(id);
  },
  removeLevelStructures(scope, levelId) {
    assertSingle(scope);
    return db.prepare<[number]>("DELETE FROM map_structures WHERE level_id = ?").run(levelId).changes;
  },
  setEnds(scope, id, e) {
    assertSingle(scope);
    db.prepare("UPDATE map_structures SET x1 = @x1, y1 = @y1, x2 = @x2, y2 = @y2 WHERE id = @id").run({ ...e, id });
  },
  renameStructure(scope, id, name) {
    assertSingle(scope);
    db.prepare<[string, number]>("UPDATE map_structures SET name = ? WHERE id = ?").run(name.trim(), id);
    nameUnnamed();
  },
  splitStructure(scope, id, at) {
    assertSingle(scope);
    return db.transaction(() => {
      const made = db
        .prepare(
          `INSERT INTO map_structures (level_id, kind, x1, y1, x2, y2, target_level_id, open, locked, lock_dc)
           SELECT level_id, kind, ?, ?, x2, y2, target_level_id, open, locked, lock_dc FROM map_structures WHERE id = ?`
        )
        .run(at.x, at.y, id).lastInsertRowid;
      db.prepare("UPDATE map_structures SET x2 = ?, y2 = ? WHERE id = ?").run(at.x, at.y, id);
      db.prepare("INSERT INTO run_structures (run_id, structure_id, open, locked) SELECT run_id, ?, open, locked FROM run_structures WHERE structure_id = ?").run(made, id); // both halves keep a run's state
      nameUnnamed();
      return Number(made) as StructureId;
    })();
  },
  saveDoorState(scope, id, state) {
    assertSingle(scope);
    if (inPlayScope(scope)) db.prepare("INSERT INTO run_structures (run_id, structure_id, open, locked) VALUES (?, ?, ?, ?) ON CONFLICT (run_id, structure_id) DO UPDATE SET open = excluded.open, locked = excluded.locked")
      .run(PLAY_RUN, id, state.open ? 1 : 0, state.locked ? 1 : 0);
    else db.prepare("UPDATE map_structures SET open = ?, locked = ? WHERE id = ?").run(state.open ? 1 : 0, state.locked ? 1 : 0, id);
  },
  setLockDc(scope, id, dc) {
    assertSingle(scope);
    db.prepare("UPDATE map_structures SET lock_dc = ? WHERE id = ?").run(dc, id);
  },
  tiles(scope, levelId) {
    assertSingle(scope);
    return db.prepare<[number], PlacedTile>(`${selectTiles(scope)} WHERE t.level_id = ? ORDER BY t.id`).all(levelId);
  },
  tile(scope, id) {
    assertSingle(scope);
    return db.prepare<[number], PlacedTile>(`${selectTiles(scope)} WHERE t.id = ?`).get(id);
  },
  addTile(scope, levelId, t) {
    assertSingle(scope);
    return Number(db.prepare("INSERT INTO map_tiles (level_id, asset_id, col, row, cols, rows) VALUES (@levelId, @assetId, @col, @row, @cols, @rows)").run({ ...t, levelId }).lastInsertRowid);
  },
  moveTile(scope, id, col, row) {
    assertSingle(scope);
    db.prepare<[number, number, number]>("UPDATE map_tiles SET col = ?, row = ? WHERE id = ?").run(col, row, id);
  },
  removeTile(scope, id) {
    assertSingle(scope);
    db.prepare<[number]>("DELETE FROM map_tiles WHERE id = ?").run(id);
  },
};

/** For the contract: a picture tiles can show. */
export const testAsset = (): AssetId =>
  Number(db.prepare("INSERT INTO assets (name, type, usage, url) VALUES ('tile', 'image', 'tile', '/tile.png')").run().lastInsertRowid) as AssetId;
