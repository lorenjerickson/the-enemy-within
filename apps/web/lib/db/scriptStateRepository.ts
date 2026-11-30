import type { LevelId, ScriptTrigger } from "@tew/domain";
import type { ScriptStateRepository } from "@tew/services/scriptState";
import { assertSingle, type CampaignScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { deleteTrigger, getVars, listActiveTriggers, listTriggers, saveVars, setTriggerError, setTriggerState, type Trigger } from "@/lib/db/story";

/** Scripts' state in SQLite: today's one campaign (any other scope is refused until Phase 5). */
const toTrigger = (scope: CampaignScope, t: Trigger): ScriptTrigger => ({
  id: t.id, campaignId: scope.campaignId, prelude: t.prelude, condition: t.condition, action: t.action, watches: t.watches,
  levelId: t.level_id as LevelId | null, created: t.created, heldAtLastCheck: t.last, fired: t.fired, error: t.error,
});

export const sqliteScriptState: ScriptStateRepository = {
  vars(scope) { assertSingle(scope); return getVars(); },
  saveVars(scope, vars) { assertSingle(scope); saveVars(vars); },
  addTrigger(scope, t) {
    assertSingle(scope);
    return Number(db.prepare<[string, string, string, string, number | null, number]>(
      "INSERT INTO triggers (prelude, condition, action, watches, level_id, created) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(JSON.stringify(t.prelude), t.condition, t.action, JSON.stringify(t.watches), t.levelId, t.created).lastInsertRowid);
  },
  triggers(scope) { assertSingle(scope); return listTriggers().map((t) => toTrigger(scope, t)); },
  activeTriggers(scope) { assertSingle(scope); return listActiveTriggers().map((t) => toTrigger(scope, t)); },
  recordCheck(scope, id, held, watches, firedAt) { assertSingle(scope); setTriggerState(id, held, watches, firedAt); },
  failTrigger(scope, id, error) { assertSingle(scope); setTriggerError(id, error); },
  deleteTrigger(scope, id) { assertSingle(scope); deleteTrigger(id); },
};
