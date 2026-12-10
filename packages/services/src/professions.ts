import type { Item, ItemId, ModifierTarget, Profession, ProfessionId, Rank, RankId, RankModifier } from "@wanderlust/domain";
import type { ProfessionFields, ProfessionRepository, RankFields, RankGrantRepository } from "./catalog.ts";
import type { WorldScope } from "./scope.ts";

/**
 * Professions and their ranks (Law Enforcement: Beat Cop → Detective → Private Eye), how ranks lead on to others, and
 * what each rank grants while held (modifiers, starting items; its actions are services.actions'). The catalogue's
 * rules about rank chains live here: a profession's starting ranks, the chain up to a rank, the ranks after one.
 */
export interface ProfessionsService {
  /** By name. */
  professions(scope: WorldScope): Profession[];
  profession(scope: WorldScope, id: ProfessionId): Profession | undefined;
  saveProfession(scope: WorldScope, id: ProfessionId | null, p: ProfessionFields): ProfessionId;
  /** Removes a profession with no ranks left (refused otherwise). */
  deleteProfession(scope: WorldScope, id: ProfessionId): void;

  /** A profession's ranks (or every rank), by name. */
  ranks(scope: WorldScope, professionId?: ProfessionId): Rank[];
  rank(scope: WorldScope, id: RankId): Rank | undefined;
  saveRank(scope: WorldScope, id: RankId | null, r: RankFields): RankId;
  deleteRank(scope: WorldScope, id: RankId): void;
  nextRanks(scope: WorldScope, id: RankId): Rank[];
  previousRanks(scope: WorldScope, id: RankId): Rank[];
  link(scope: WorldScope, from: RankId, to: RankId): void;
  unlink(scope: WorldScope, from: RankId, to: RankId): void;
  moveRank(scope: WorldScope, id: RankId, after: RankId | null, professionId: ProfessionId): void;
  /** A profession's starting ranks: those no rank leads to. */
  startingRanks(scope: WorldScope, professionId: ProfessionId): Rank[];
  /** The ranks from a starting rank up to this one (following the first rank that leads to each), ending with it. */
  rankChain(scope: WorldScope, id: RankId): RankId[];
  /** Every rank this one leads to, directly or not. */
  laterRanks(scope: WorldScope, id: RankId): RankId[];

  /** A rank's modifiers, in the order added. */
  modifiers(scope: WorldScope, rankId: RankId): RankModifier[];
  addModifier(scope: WorldScope, rankId: RankId, m: { target: ModifierTarget; value: string }): number;
  removeModifier(scope: WorldScope, id: number): void;
  /** The items whoever reaches a rank starts with, by name. */
  startingItems(scope: WorldScope, rankId: RankId): Item[];
  grantItem(scope: WorldScope, rankId: RankId, itemId: ItemId): void;
  revokeItem(scope: WorldScope, rankId: RankId, itemId: ItemId): void;
}

export function professionsService(repo: ProfessionRepository, grants: RankGrantRepository): ProfessionsService {
  return {
    professions: (scope) => repo.professions(scope),
    profession: (scope, id) => repo.profession(scope, id),
    saveProfession: (scope, id, p) => repo.saveProfession(scope, id, p),
    deleteProfession: (scope, id) => repo.deleteProfession(scope, id),
    ranks: (scope, professionId) => repo.ranks(scope, professionId),
    rank: (scope, id) => repo.rank(scope, id),
    saveRank: (scope, id, r) => repo.saveRank(scope, id, r),
    deleteRank: (scope, id) => repo.deleteRank(scope, id),
    nextRanks: (scope, id) => repo.nextRanks(scope, id),
    previousRanks: (scope, id) => repo.previousRanks(scope, id),
    link: (scope, from, to) => repo.link(scope, from, to),
    unlink: (scope, from, to) => repo.unlink(scope, from, to),
    moveRank: (scope, id, after, professionId) => repo.moveRank(scope, id, after, professionId),
    startingRanks: (scope, professionId) => repo.ranks(scope, professionId).filter((r) => repo.previousRanks(scope, r.id).length === 0),
    rankChain(scope, id) {
      const chain: RankId[] = [];
      for (let at: RankId | undefined = id; at !== undefined && !chain.includes(at); ) {
        chain.unshift(at);
        at = repo.previousRanks(scope, at).map((r) => r.id).sort((a, b) => a - b)[0];
      }
      return chain;
    },
    laterRanks(scope, id) {
      const out: RankId[] = [], todo = [id];
      while (todo.length) {
        for (const next of repo.nextRanks(scope, todo.pop()!)) if (next.id !== id && !out.includes(next.id)) { out.push(next.id); todo.push(next.id); }
      }
      return out;
    },
    modifiers: (scope, rankId) => grants.modifiers(scope, rankId),
    addModifier: (scope, rankId, m) => grants.addModifier(scope, rankId, m),
    removeModifier: (scope, id) => grants.removeModifier(scope, id),
    startingItems: (scope, rankId) => grants.startingItems(scope, rankId),
    grantItem: (scope, rankId, itemId) => grants.grantItem(scope, rankId, itemId),
    revokeItem: (scope, rankId, itemId) => grants.revokeItem(scope, rankId, itemId),
  };
}
