/**
 * The triggers service's SQLite repository (productization Phase 2, M-D): map triggers on a level, with whom each has
 * fired for and whether it's found. One world and one campaign until Phase 5, so that state lives on the trigger.
 */
import type { TriggerId } from "@tew/domain";
import type { PlacedTrigger, TriggerRepository } from "@tew/services/triggers";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { areaFires } from "@/lib/aoe";

type Row = Omit<PlacedTrigger, "area" | "firesWhen" | "outcomes" | "firedFor" | "interact" | "found"> & { area: string; firesWhen: string; outcomes: string; firedFor: string; interact: number; found: number };
const asTrigger = (r: Row): PlacedTrigger => ({
  ...r, area: JSON.parse(r.area), firesWhen: areaFires(r.firesWhen), outcomes: JSON.parse(r.outcomes), firedFor: JSON.parse(r.firedFor), interact: r.interact === 1, found: r.found === 1,
});
const SELECT = `SELECT id, level_id AS levelId, name, area, springs AS firesWhen, who, often, outcomes, sprung AS firedFor, interact, visibility,
  find_dc AS findDc, found FROM map_triggers`;

export const sqliteTriggers: TriggerRepository = {
  triggers(scope, levelId) { assertSingle(scope); return db.prepare<[number], Row>(`${SELECT} WHERE level_id = ? ORDER BY id`).all(levelId).map(asTrigger); },
  trigger(scope, id) { assertSingle(scope); const r = db.prepare<[number], Row>(`${SELECT} WHERE id = ?`).get(id); return r ? asTrigger(r) : undefined; },
  addTrigger(scope, levelId, area, name) {
    assertSingle(scope);
    return Number(db.prepare("INSERT INTO map_triggers (level_id, name, area) VALUES (?, ?, ?)").run(levelId, name, JSON.stringify(area)).lastInsertRowid) as TriggerId;
  },
  saveTrigger(scope, id, t) {
    assertSingle(scope);
    db.prepare("UPDATE map_triggers SET name = ?, springs = ?, who = ?, often = ?, outcomes = ?, interact = ?, visibility = ?, find_dc = ? WHERE id = ?")
      .run(t.name, t.firesWhen.join(","), t.who, t.often, JSON.stringify(t.outcomes), t.interact ? 1 : 0, t.visibility, t.findDc, id);
  },
  removeTrigger(scope, id) { assertSingle(scope); db.prepare<[number]>("DELETE FROM map_triggers WHERE id = ?").run(id); },
  saveFiredFor(scope, id, firedFor) { assertSingle(scope); db.prepare("UPDATE map_triggers SET sprung = ? WHERE id = ?").run(JSON.stringify(firedFor), id); },
  setFound(scope, id, found) { assertSingle(scope); db.prepare("UPDATE map_triggers SET found = ? WHERE id = ?").run(found ? 1 : 0, id); },
};

