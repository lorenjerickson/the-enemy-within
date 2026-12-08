import type { LevelId, ScriptTrigger } from "@tew/domain";
import type { ScriptStateRepository } from "@tew/services/scriptState";
import type { RunScope } from "@tew/services/scope";
import { knownRun } from "@/lib/db/worldsRepository";
import { addScriptTrigger, deleteScriptTrigger, failScriptTrigger, getVars, listActiveScriptTriggers, listScriptTriggers, recordScriptTriggerCheck, saveVars, type ScriptTrigger as Row } from "@/lib/db/story";

/** A run's script state in SQLite (P5b-7d-1): its game variables and waiting triggers. */
const toTrigger = (scope: RunScope, t: Row): ScriptTrigger => ({
  id: t.id, campaignId: scope.campaignId, prelude: t.prelude, condition: t.condition, action: t.action, watches: t.watches,
  levelId: t.level_id as LevelId | null, created: t.created, heldAtLastCheck: t.held_at_last_check, fired: t.fired, error: t.error,
});

export const sqliteScriptState: ScriptStateRepository = {
  vars(scope) { knownRun(scope); return getVars(scope); },
  saveVars(scope, vars) { knownRun(scope); saveVars(scope, vars); },
  addTrigger(scope, t) { knownRun(scope); return addScriptTrigger(scope, { prelude: t.prelude, condition: t.condition, action: t.action, watches: t.watches, level_id: t.levelId, created: t.created }); },
  triggers(scope) { knownRun(scope); return listScriptTriggers(scope).map((t) => toTrigger(scope, t)); },
  activeTriggers(scope) { knownRun(scope); return listActiveScriptTriggers(scope).map((t) => toTrigger(scope, t)); },
  recordCheck(scope, id, held, watches, firedAt) { knownRun(scope); recordScriptTriggerCheck(scope, id, held, watches, firedAt); },
  failTrigger(scope, id, error) { knownRun(scope); failScriptTrigger(scope, id, error); },
  deleteTrigger(scope, id) { knownRun(scope); deleteScriptTrigger(scope, id); },
};
