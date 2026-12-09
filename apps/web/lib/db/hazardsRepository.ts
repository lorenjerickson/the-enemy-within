/**
 * The hazards service's SQLite repository (productization Phase 2, M-E): hazards on levels (a hazard's settings in its
 * `spec`), and who is exposed to lingering harm. Authored hazards (run_id null) are the map's; play reads them through
 * its run's own rows: its copy of one it changed (overrides_id; `removed` when play took it away) and the areas play
 * made (lib/db/runState.ts). A run's copy is read under the authored hazard's id, so play keeps using that id.
 */
import type { HazardId, LevelId } from "@tew/domain";
import type { HazardFields, HazardRepository, PlacedHazard } from "@tew/services/hazards";
import type { Exposure } from "@tew/engine/exposure";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import type { RunScope } from "@tew/services/scope";
import { knownRun } from "@/lib/db/worldsRepository";
import { PLAY_RUN, inPlayScope } from "@/lib/db/runState";
import { from, mapPin } from "@/lib/db/versions";

type Row = { id: number; levelId: number; name: string; ends: number; spec: string };
const asHazard = (r: Row): PlacedHazard => ({ ...JSON.parse(r.spec), id: r.id, levelId: r.levelId as LevelId, name: r.name, ends: r.ends });
/** The map's hazards as the scope reads the map (lib/db/versions.ts, mapPin); in play, with the run's own over them. */
const defs = (scope: { worldId: number }) => `SELECT id, level_id AS levelId, name, ends, spec FROM ${from("hazards", mapPin(scope))} AS d WHERE run_id IS NULL`;
const played = (scope: { worldId: number }) => `${defs(scope)} AND id NOT IN (SELECT overrides_id FROM hazards WHERE run_id = ${PLAY_RUN} AND overrides_id IS NOT NULL)
  UNION ALL SELECT COALESCE(overrides_id, id), level_id, name, ends, spec FROM hazards WHERE run_id = ${PLAY_RUN} AND removed = 0`;
const SELECT = (scope: { worldId: number }) => `SELECT * FROM (${inPlayScope(scope) ? played(scope) : defs(scope)}) h`;
/** The run's row for a hazard play reads under `id`: its copy of an authored one, or one it made; undefined: still the map's. */
const runRow = (id: number) => db.prepare<[number, number, number], { id: number }>(
  "SELECT id FROM hazards WHERE run_id = ? AND (overrides_id = ? OR (id = ? AND overrides_id IS NULL))").get(PLAY_RUN, id, id)?.id;
/** Its id and level are columns, never part of its spec (a placed hazard passed back whole). */
const withoutPlace = (h: object) => { const { id: _i, levelId: _l, level_id: _ll, ...rest } = h as Record<string, unknown>; return rest as HazardFields; };

/** A run's exposure to lingering areas is its own (P5b-7d-3b). */
const exposureRun = (scope: unknown): number => { const s = scope as RunScope; knownRun(s); return s.runId; };

export const sqliteHazards: HazardRepository = {
  hazards(scope, levelId, now) { assertSingle(scope); return db.prepare<[number, number], Row>(`${SELECT(scope)} WHERE levelId = ? AND ends > ? ORDER BY id`).all(levelId, now).map(asHazard); },
  everyHazard(scope, now) { assertSingle(scope); return db.prepare<[number], Row>(`${SELECT(scope)} WHERE ends > ? ORDER BY id`).all(now).map(asHazard); },
  hazard(scope, id) { assertSingle(scope); const r = db.prepare<[number], Row>(`${SELECT(scope)} WHERE id = ?`).get(id); return r ? asHazard(r) : undefined; },
  addHazard(scope, levelId, h) {
    assertSingle(scope);
    const { name, ends, ...spec } = withoutPlace(h);
    return Number(db.prepare("INSERT INTO hazards (level_id, name, ends, spec, run_id) VALUES (?, ?, ?, ?, ?)").run(levelId, name, ends, JSON.stringify(spec), inPlayScope(scope) ? PLAY_RUN : null).lastInsertRowid) as HazardId;
  },
  saveHazard(scope, id, h) {
    assertSingle(scope);
    const { name, ends, ...spec } = withoutPlace(h);
    if (!inPlayScope(scope)) { db.prepare("UPDATE hazards SET name = ?, ends = ?, spec = ? WHERE id = ? AND run_id IS NULL").run(name, ends, JSON.stringify(spec), id); return; }
    const mine = runRow(id);
    if (mine !== undefined) db.prepare("UPDATE hazards SET name = ?, ends = ?, spec = ?, removed = 0 WHERE id = ?").run(name, ends, JSON.stringify(spec), mine);
    else db.prepare(`INSERT INTO hazards (level_id, name, ends, spec, run_id, overrides_id) SELECT level_id, ?, ?, ?, ?, id FROM ${from("hazards", mapPin(scope))} AS d WHERE id = ? AND run_id IS NULL`)
      .run(name, ends, JSON.stringify(spec), PLAY_RUN, id); // the run's copy, read under the authored id
  },
  removeHazard(scope, id) {
    assertSingle(scope);
    if (!inPlayScope(scope)) { db.prepare<[number]>("DELETE FROM hazards WHERE id = ? AND run_id IS NULL").run(id); db.prepare<[number]>("DELETE FROM hazards WHERE overrides_id = ?").run(id); return; }
    const mine = runRow(id), authored = db.prepare<[number], { id: number }>(`SELECT id FROM ${from("hazards", mapPin(scope))} AS d WHERE id = ? AND run_id IS NULL`).get(id);
    if (authored) {
      if (mine !== undefined) db.prepare("UPDATE hazards SET removed = 1 WHERE id = ?").run(mine);
      else db.prepare(`INSERT INTO hazards (level_id, name, ends, spec, run_id, overrides_id, removed) SELECT level_id, name, ends, spec, ?, id, 1 FROM ${from("hazards", mapPin(scope))} AS d WHERE id = ?`).run(PLAY_RUN, id);
    } else if (mine !== undefined) db.prepare<[number]>("DELETE FROM hazards WHERE id = ?").run(mine); // one play made
  },
  runOut(scope, now) { assertSingle(scope); return db.prepare<[number], { id: number }>(`${SELECT(scope)} WHERE ends <= ?`).all(now).map((r) => r.id as HazardId); },
  exposures(scope, levelId) {
    assertSingle(scope);
    const rows = db.prepare<[number, number], { token_id: number; data: string }>(
      "SELECT e.token_id, e.data FROM run_token_exposures e JOIN run_tokens t ON t.id = e.token_id WHERE t.level_id = ? AND e.run_id = ?").all(levelId, exposureRun(scope));
    return new Map(rows.map((r) => [r.token_id, JSON.parse(r.data) as Exposure[]]));
  },
  saveExposures(scope, levelId, all) {
    assertSingle(scope);
    const run = exposureRun(scope);
    db.transaction(() => { // the level's tokens' harm as it is now: each on its token
      db.prepare("DELETE FROM run_token_exposures WHERE run_id = ? AND token_id IN (SELECT id FROM run_tokens WHERE level_id = ?)").run(run, levelId);
      const put = db.prepare("INSERT OR REPLACE INTO run_token_exposures (run_id, token_id, data) VALUES (?, ?, ?)");
      for (const [token, list] of all) if (list.length) put.run(run, token, JSON.stringify(list));
    })();
  },
  exposedLevels(scope) { assertSingle(scope); return db.prepare<[number], { level_id: number }>("SELECT DISTINCT t.level_id FROM run_token_exposures e JOIN run_tokens t ON t.id = e.token_id WHERE e.run_id = ?").all(exposureRun(scope)).map((r) => r.level_id as LevelId); },
};
