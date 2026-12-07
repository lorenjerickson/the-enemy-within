/**
 * The triggers service's SQLite repository (productization Phase 2, M-D): map triggers on a level, with whom each has
 * fired for and whether it's found. That state on the trigger is how a run starts; play's is the run's
 * (lib/db/runState.ts).
 */
import type { TriggerId } from "@tew/domain";
import type { PlacedTrigger, TriggerRepository } from "@tew/services/triggers";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { PLAY_RUN, inPlayScope } from "@/lib/db/runState";
import { from, mapPin } from "@/lib/db/versions";
import { areaFires } from "@/lib/aoe";

type Row = Omit<PlacedTrigger, "area" | "firesWhen" | "outcomes" | "firedFor" | "interact" | "found"> & { area: string; firesWhen: string; outcomes: string; firedFor: string; interact: number; found: number };
const asTrigger = (r: Row): PlacedTrigger => ({
  ...r, area: JSON.parse(r.area), firesWhen: areaFires(r.firesWhen), outcomes: JSON.parse(r.outcomes), firedFor: JSON.parse(r.firedFor), interact: r.interact === 1, found: r.found === 1,
});
/** Triggers as the scope reads the map (lib/db/versions.ts, mapPin), with play's state over them. */
const select = (scope: { worldId: number }) => inPlayScope(scope)
  ? `SELECT t.id, t.level_id AS levelId, t.name, t.area, t.springs AS firesWhen, t.who, t.often, t.outcomes, COALESCE(r.sprung, t.sprung) AS firedFor,
     t.interact, t.visibility, t.find_dc AS findDc, COALESCE(r.found, t.found) AS found
     FROM ${from("map_triggers", mapPin(scope))} t LEFT JOIN run_triggers r ON r.trigger_id = t.id AND r.run_id = ${PLAY_RUN}`
  : `SELECT id, level_id AS levelId, name, area, springs AS firesWhen, who, often, outcomes, sprung AS firedFor, interact, visibility,
     find_dc AS findDc, found FROM ${from("map_triggers", mapPin(scope))} AS t`;
/** A run's state for a trigger, starting from the trigger's own where the run has none yet. */
const runState = (scope: { worldId: number }, id: number, set: { sprung?: string; found?: number }) => db.prepare(
  `INSERT INTO run_triggers (run_id, trigger_id, sprung, found) SELECT ?, id, COALESCE(?, sprung), COALESCE(?, found) FROM ${from("map_triggers", mapPin(scope))} AS t WHERE id = ?
   ON CONFLICT (run_id, trigger_id) DO UPDATE SET sprung = COALESCE(?, sprung), found = COALESCE(?, found)`,
).run(PLAY_RUN, set.sprung ?? null, set.found ?? null, id, set.sprung ?? null, set.found ?? null);

export const sqliteTriggers: TriggerRepository = {
  triggers(scope, levelId) { assertSingle(scope); return db.prepare<[number], Row>(`${select(scope)} WHERE level_id = ? ORDER BY id`).all(levelId).map(asTrigger); },
  trigger(scope, id) { assertSingle(scope); const r = db.prepare<[number], Row>(`${select(scope)} WHERE id = ?`).get(id); return r ? asTrigger(r) : undefined; },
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
  saveFiredFor(scope, id, firedFor) {
    assertSingle(scope);
    if (inPlayScope(scope)) runState(scope, id, { sprung: JSON.stringify(firedFor) });
    else db.prepare("UPDATE map_triggers SET sprung = ? WHERE id = ?").run(JSON.stringify(firedFor), id);
  },
  setFound(scope, id, found) {
    assertSingle(scope);
    if (inPlayScope(scope)) runState(scope, id, { found: found ? 1 : 0 });
    else db.prepare("UPDATE map_triggers SET found = ? WHERE id = ?").run(found ? 1 : 0, id);
  },
};

