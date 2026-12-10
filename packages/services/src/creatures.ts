import type { Creature, CreatureId } from "@wanderlust/domain";
import type { CreatureFields, CreatureRepository } from "./catalog.ts";
import type { WorldScope } from "./scope.ts";

/** The world's creatures (stat blocks: "Rat", "Cultist"), which creatures on maps and characters are made from. */
export interface CreaturesService {
  /** By name. */
  creatures(scope: WorldScope): Creature[];
  creature(scope: WorldScope, id: CreatureId): Creature | undefined;
  /** Adds (id null) or saves a creature; returns its id. */
  save(scope: WorldScope, id: CreatureId | null, kind: CreatureFields): CreatureId;
}

export function creaturesService(repo: CreatureRepository): CreaturesService {
  return {
    creatures: (scope) => repo.creatures(scope),
    creature: (scope, id) => repo.creature(scope, id),
    save: (scope, id, kind) => repo.saveCreature(scope, id, kind),
  };
}
