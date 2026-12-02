import type { Action, ActionGrantor, ActionId } from "@tew/domain";
import type { ActionFields, ActionRepository } from "./catalog.ts";
import type { WorldScope } from "./scope.ts";

/** What ranks, items and creature kinds grant (an attack, a heal, a reaction): each action has exactly one grantor. */
export interface ActionsService {
  /** What this rank, item or creature kind grants, by name. */
  actions(scope: WorldScope, grantedBy: ActionGrantor): Action[];
  /** Adds (id null) an action granted by `grantedBy`, or saves one (who grants it never changes); returns its id. */
  save(scope: WorldScope, id: ActionId | null, grantedBy: ActionGrantor, a: ActionFields): ActionId;
  remove(scope: WorldScope, id: ActionId): void;
}

export function actionsService(repo: ActionRepository): ActionsService {
  return {
    actions: (scope, by) => repo.actions(scope, by),
    save: (scope, id, by, a) => repo.saveAction(scope, id, by, a),
    remove: (scope, id) => repo.removeAction(scope, id),
  };
}
