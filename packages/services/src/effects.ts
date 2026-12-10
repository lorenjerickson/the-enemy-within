import type { Effect, EffectId } from "@wanderlust/domain";
import type { EffectFields, EffectRepository } from "./catalog.ts";
import type { WorldScope } from "./scope.ts";
import { NotAllowed } from "./users.ts";

/**
 * The world's effect catalogue (Poisoned, Hobbled), with its rules: a built-in effect's rules are fixed (its
 * lifecycle, name and description are the GM's), and a built-in can't be deleted. An effect read here has every
 * lifecycle field (the domain fills defaults in as it's read: deferred until E6 stores them all), so it's ready to
 * put on a creature as it is.
 */
export interface EffectsService {
  /** By name. */
  effects(scope: WorldScope): Effect[];
  effect(scope: WorldScope, id: EffectId): Effect | undefined;
  /** Adds (id null) or saves an effect; returns its id. A built-in keeps its rules and its key; a new effect can't claim one. */
  save(scope: WorldScope, id: EffectId | null, e: EffectFields): EffectId;
  /** Takes an effect out of the catalogue (uses with their own copy keep it). Throws NotAllowed for a built-in. */
  remove(scope: WorldScope, id: EffectId): void;
}

export function effectsService(repo: EffectRepository): EffectsService {
  return {
    effects: (scope) => repo.effects(scope),
    effect: (scope, id) => repo.effect(scope, id),
    save(scope, id, e) {
      const was = id === null ? undefined : repo.effect(scope, id);
      const { builtin: _claimed, ...fields } = e;
      return repo.saveEffect(scope, id, was?.builtin ? { ...fields, modifiers: was.modifiers, builtin: was.builtin } : fields);
    },
    remove(scope, id) {
      if (repo.effect(scope, id)?.builtin) throw new NotAllowed("Built-in effects can't be deleted");
      repo.removeEffect(scope, id);
    },
  };
}
