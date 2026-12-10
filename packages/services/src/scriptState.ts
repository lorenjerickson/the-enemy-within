import type { ScriptTrigger, VarValue } from "@wanderlust/domain";
import type { CalendarService } from "./calendar.ts";
import type { RunScope } from "./scope.ts";

/** A trigger as a script leaves it waiting (the repository gives it an id; it starts not held, never fired). */
export type NewTrigger = Pick<ScriptTrigger, "prelude" | "condition" | "action" | "watches" | "levelId" | "created">;

/**
 * What GM scripts keep between runs in a campaign, as stored: their variables (game.vars) and the ON triggers they
 * leave waiting. The script runner reads and writes these; the rules of running scripts stay with it.
 * Contract: contracts/scriptState.ts.
 */
export interface ScriptStateRepository {
  vars(scope: RunScope): Record<string, VarValue>;
  /** Replaces all the variables; a null removes one. */
  saveVars(scope: RunScope, vars: Record<string, VarValue>): void;

  /** Leaves a trigger waiting; returns its id. */
  addTrigger(scope: RunScope, t: NewTrigger): number;
  /** Every trigger, oldest first. */
  triggers(scope: RunScope): ScriptTrigger[];
  /** Triggers still watching (not failed), oldest first. */
  activeTriggers(scope: RunScope): ScriptTrigger[];
  /** Records a check: whether the condition held, the watched values seen, and (if it went off) when. */
  recordCheck(scope: RunScope, id: number, held: boolean, watches: Record<string, VarValue>, firedAt: number | null): void;
  /** Stops a trigger that failed, keeping why. */
  failTrigger(scope: RunScope, id: number, error: string): void;
  deleteTrigger(scope: RunScope, id: number): void;
}

/** Scripts' saved state, with the campaign's game time stamped where it's due. */
export interface ScriptStateService {
  vars(scope: RunScope): Record<string, VarValue>;
  saveVars(scope: RunScope, vars: Record<string, VarValue>): void;
  /** Leaves a trigger waiting, made now (the campaign's game time). */
  addTrigger(scope: RunScope, t: Omit<NewTrigger, "created">): number;
  triggers(scope: RunScope): ScriptTrigger[];
  activeTriggers(scope: RunScope): ScriptTrigger[];
  /** Records a check; if it fires, now is when it went off. */
  recordCheck(scope: RunScope, id: number, held: boolean, watches: Record<string, VarValue>, fires: boolean): void;
  failTrigger(scope: RunScope, id: number, error: string): void;
  deleteTrigger(scope: RunScope, id: number): void;
}

export function scriptStateService(repo: ScriptStateRepository, calendar: CalendarService): ScriptStateService {
  return {
    vars: (scope) => repo.vars(scope),
    saveVars: (scope, vars) => repo.saveVars(scope, vars),
    addTrigger: (scope, t) => repo.addTrigger(scope, { ...t, created: calendar.now(scope) }),
    triggers: (scope) => repo.triggers(scope),
    activeTriggers: (scope) => repo.activeTriggers(scope),
    recordCheck: (scope, id, held, watches, fires) => repo.recordCheck(scope, id, held, watches, fires ? calendar.now(scope) : null),
    failTrigger: (scope, id, error) => repo.failTrigger(scope, id, error),
    deleteTrigger: (scope, id) => repo.deleteTrigger(scope, id),
  };
}

