import type { CreatureKind, CreatureKindId } from "@tew/domain";
import type { CreatureKindFields, CreatureKindRepository } from "./catalog.ts";
import type { WorldScope } from "./scope.ts";

/** The world's creature kinds (stat blocks: "Rat", "Cultist"), which creatures on maps and characters are made from. */
export interface CreatureKindsService {
  /** By name. */
  creatureKinds(scope: WorldScope): CreatureKind[];
  creatureKind(scope: WorldScope, id: CreatureKindId): CreatureKind | undefined;
  /** Adds (id null) or saves a creature kind; returns its id. */
  save(scope: WorldScope, id: CreatureKindId | null, kind: CreatureKindFields): CreatureKindId;
}

export function creatureKindsService(repo: CreatureKindRepository): CreatureKindsService {
  return {
    creatureKinds: (scope) => repo.creatureKinds(scope),
    creatureKind: (scope, id) => repo.creatureKind(scope, id),
    save: (scope, id, kind) => repo.saveCreatureKind(scope, id, kind),
  };
}
