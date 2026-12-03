/**
 * The hazards service's SQLite repository (productization Phase 2, M-E): hazards on levels (a hazard's settings in its
 * `spec`), and who is exposed to lingering harm. One world and one campaign until Phase 5, so a hazard's state is in
 * its spec too.
 */
import type { HazardId, LevelId } from "@tew/domain";
import type { HazardFields, HazardRepository, PlacedHazard } from "@tew/services/hazards";
import type { Exposure } from "@tew/engine/exposure";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";

type Row = { id: number; levelId: number; name: string; ends: number; spec: string };
const asHazard = (r: Row): PlacedHazard => ({ ...JSON.parse(r.spec), id: r.id, levelId: r.levelId as LevelId, name: r.name, ends: r.ends });
const SELECT = "SELECT id, level_id AS levelId, name, ends, spec FROM hazards";
/** Its id and level are columns, never part of its spec (a placed hazard passed back whole). */
const withoutPlace = (h: object) => { const { id: _i, levelId: _l, level_id: _ll, ...rest } = h as Record<string, unknown>; return rest as HazardFields; };

export const sqliteHazards: HazardRepository = {
  hazards(scope, levelId, now) { assertSingle(scope); return db.prepare<[number, number], Row>(`${SELECT} WHERE level_id = ? AND ends > ? ORDER BY id`).all(levelId, now).map(asHazard); },
  everyHazard(scope, now) { assertSingle(scope); return db.prepare<[number], Row>(`${SELECT} WHERE ends > ? ORDER BY id`).all(now).map(asHazard); },
  hazard(scope, id) { assertSingle(scope); const r = db.prepare<[number], Row>(`${SELECT} WHERE id = ?`).get(id); return r ? asHazard(r) : undefined; },
  addHazard(scope, levelId, h) {
    assertSingle(scope);
    const { name, ends, ...spec } = withoutPlace(h);
    return Number(db.prepare("INSERT INTO hazards (level_id, name, ends, spec) VALUES (?, ?, ?, ?)").run(levelId, name, ends, JSON.stringify(spec)).lastInsertRowid) as HazardId;
  },
  saveHazard(scope, id, h) {
    assertSingle(scope);
    const { name, ends, ...spec } = withoutPlace(h);
    db.prepare("UPDATE hazards SET name = ?, ends = ?, spec = ? WHERE id = ?").run(name, ends, JSON.stringify(spec), id);
  },
  removeHazard(scope, id) { assertSingle(scope); db.prepare<[number]>("DELETE FROM hazards WHERE id = ?").run(id); },
  runOut(scope, now) { assertSingle(scope); return db.prepare<[number], { id: number }>("SELECT id FROM hazards WHERE ends <= ?").all(now).map((r) => r.id as HazardId); },
  exposures(scope, levelId) {
    assertSingle(scope);
    const r = db.prepare<[number], { data: string }>("SELECT data FROM level_exposure WHERE level_id = ?").get(levelId);
    return new Map(r ? (JSON.parse(r.data) as [number, Exposure[]][]) : []);
  },
  saveExposures(scope, levelId, all) {
    assertSingle(scope);
    db.prepare("INSERT INTO level_exposure (level_id, data) VALUES (?, ?) ON CONFLICT (level_id) DO UPDATE SET data = excluded.data").run(levelId, JSON.stringify([...all]));
  },
  exposedLevels(scope) { assertSingle(scope); return db.prepare<[], { level_id: number }>("SELECT level_id FROM level_exposure WHERE data != '[]'").all().map((r) => r.level_id as LevelId); },
};
