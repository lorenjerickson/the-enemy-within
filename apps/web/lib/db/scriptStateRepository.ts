import type { LevelId, ScriptTrigger } from "@tew/domain";
import type { ScriptStateRepository } from "@tew/services/scriptState";
import { assertSingle, type CampaignScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { deleteScriptTrigger, failScriptTrigger, getVars, listActiveScriptTriggers, listScriptTriggers, recordScriptTriggerCheck, saveVars, type ScriptTrigger as Row } from "@/lib/db/story";

/** Scripts' state in SQLite: today's one campaign (any other scope is refused until Phase 5). */
const toTrigger = (scope: CampaignScope, t: Row): ScriptTrigger => ({
  id: t.id, campaignId: scope.campaignId, prelude: t.prelude, condition: t.condition, action: t.action, watches: t.watches,
  levelId: t.level_id as LevelId | null, created: t.created, heldAtLastCheck: t.held_at_last_check, fired: t.fired, error: t.error,
});

export const sqliteScriptState: ScriptStateRepository = {
  vars(scope) { assertSingle(scope); return getVars(); },
  saveVars(scope, vars) { assertSingle(scope); saveVars(vars); },
  addTrigger(scope, t) {
    assertSingle(scope);
    return Number(db.prepare<[string, string, string, string, number | null, number]>(
      "INSERT INTO script_triggers (prelude, condition, action, watches, level_id, created) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(JSON.stringify(t.prelude), t.condition, t.action, JSON.stringify(t.watches), t.levelId, t.created).lastInsertRowid);
  },
  triggers(scope) { assertSingle(scope); return listScriptTriggers().map((t) => toTrigger(scope, t)); },
  activeTriggers(scope) { assertSingle(scope); return listActiveScriptTriggers().map((t) => toTrigger(scope, t)); },
  recordCheck(scope, id, held, watches, firedAt) { assertSingle(scope); recordScriptTriggerCheck(id, held, watches, firedAt); },
  failTrigger(scope, id, error) { assertSingle(scope); failScriptTrigger(id, error); },
  deleteTrigger(scope, id) { assertSingle(scope); deleteScriptTrigger(id); },
};
