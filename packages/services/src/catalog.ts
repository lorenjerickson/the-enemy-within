import type { Action, ActionGrantor, ActionId, Effect, EffectId, CreatureKind, CreatureKindId, Item, ItemId, ModifierTarget, Profession, ProfessionId, Rank, RankId, RankModifier } from "@tew/domain";
import type { WorldScope } from "./scope.ts";

/** An item as written by the GM (the repository gives it its id). */
export type ItemFields = Omit<Item, "id">;
/** A creature kind (a stat block: "Rat", "Cultist") as written by the GM. */
export type CreatureKindFields = Omit<CreatureKind, "id">;

/**
 * A world's catalogue, as stored: what the GM builds once for every campaign in the world. Items first; creature kinds,
 * professions, actions and effects join it area by area (D2–D5). Contract: contracts/catalog.ts.
 */
export interface ItemRepository {
  /** By name. */
  items(scope: WorldScope): Item[];
  item(scope: WorldScope, id: ItemId): Item | undefined;
  /** Adds (id null) or replaces an item; returns its id. */
  saveItem(scope: WorldScope, id: ItemId | null, item: ItemFields): ItemId;
}

/**
 * The world's creature kinds: stat blocks ("Rat", "Cultist") that creatures placed in the world are individuals of
 * (docs/domain-language.md). Contract: contracts/catalog.ts.
 */
export interface CreatureKindRepository {
  /** By name. */
  creatureKinds(scope: WorldScope): CreatureKind[];
  creatureKind(scope: WorldScope, id: CreatureKindId): CreatureKind | undefined;
  /** Adds (id null) or replaces a creature kind; returns its id. */
  saveCreatureKind(scope: WorldScope, id: CreatureKindId | null, kind: CreatureKindFields): CreatureKindId;
}

/** A profession as written by the GM. */
export type ProfessionFields = Omit<Profession, "id">;
/** A rank as written by the GM (moving it to another profession is moveRank's). */
export type RankFields = Omit<Rank, "id">;

/**
 * The world's professions and their ranks, and how ranks lead on to others (advancements). Contract: contracts/catalog.ts.
 */
export interface ProfessionRepository {
  /** By name. */
  professions(scope: WorldScope): Profession[];
  profession(scope: WorldScope, id: ProfessionId): Profession | undefined;
  saveProfession(scope: WorldScope, id: ProfessionId | null, p: ProfessionFields): ProfessionId;
  /** Removes a profession with no ranks left (refused otherwise). */
  deleteProfession(scope: WorldScope, id: ProfessionId): void;

  /** A profession's ranks (or every rank), by name. */
  ranks(scope: WorldScope, professionId?: ProfessionId): Rank[];
  rank(scope: WorldScope, id: RankId): Rank | undefined;
  /** Adds (id null) or replaces a rank's name and description (its profession stays: moveRank changes it). */
  saveRank(scope: WorldScope, id: RankId | null, r: RankFields): RankId;
  /** The ranks this one leads to, by name. */
  nextRanks(scope: WorldScope, id: RankId): Rank[];
  /** The ranks that lead to this one, by name. */
  previousRanks(scope: WorldScope, id: RankId): Rank[];
  /** This rank leads to that one (a rank can't lead to itself). */
  link(scope: WorldScope, from: RankId, to: RankId): void;
  unlink(scope: WorldScope, from: RankId, to: RankId): void;
  /**
   * Moves a rank (and the ranks it leads to) to come after `after`, or (null) to be a starting rank of `professionId`.
   * Moved to another profession, the ranks it leads to go with it, losing links from ranks left behind. A rank can't
   * come after itself or a rank it leads to.
   */
  moveRank(scope: WorldScope, id: RankId, after: RankId | null, professionId: ProfessionId): void;
  /**
   * Removes a rank: the ranks it led to come after the rank before it instead (or become starting ranks), characters
   * at it drop back to the rank before it (or have none), and what it granted (modifiers, items, actions) goes.
   */
  deleteRank(scope: WorldScope, id: RankId): void;
}

/** What a rank grants while held: modifiers, and the items whoever reaches it starts with. Contract: contracts/catalog.ts. */
export interface RankGrantRepository {
  /** In the order added. */
  modifiers(scope: WorldScope, rankId: RankId): RankModifier[];
  /** Returns the new modifier's id. */
  addModifier(scope: WorldScope, rankId: RankId, m: { target: ModifierTarget; value: string }): number;
  removeModifier(scope: WorldScope, id: number): void;
  /** The items, by name. */
  startingItems(scope: WorldScope, rankId: RankId): Item[];
  /** Adds an item to them (once). */
  grantItem(scope: WorldScope, rankId: RankId, itemId: ItemId): void;
  revokeItem(scope: WorldScope, rankId: RankId, itemId: ItemId): void;
}

/** An action as written by the GM (who grants it is given separately and never changes). */
export type ActionFields = Omit<Action, "id" | "grantedBy">;

/** Actions: each granted by exactly one rank, item or creature kind. Contract: contracts/catalog.ts. */
export interface ActionRepository {
  /** What this rank, item or creature kind grants, by name. */
  actions(scope: WorldScope, grantedBy: ActionGrantor): Action[];
  /** Adds (id null) an action granted by `grantedBy`, or replaces one (who grants it stays); returns its id. */
  saveAction(scope: WorldScope, id: ActionId | null, grantedBy: ActionGrantor, a: ActionFields): ActionId;
  removeAction(scope: WorldScope, id: ActionId): void;
}

/** A catalogue effect as written by the GM. */
export type EffectFields = Omit<Effect, "id">;

/**
 * The world's effect catalogue (Poisoned, Hobbled): rules, duration and lifecycle. Actions, items and creature kinds that
 * use one keep their own copy, so editing or removing it here doesn't change them. Contract: contracts/catalog.ts.
 */
export interface EffectRepository {
  /** By name. */
  effects(scope: WorldScope): Effect[];
  effect(scope: WorldScope, id: EffectId): Effect | undefined;
  saveEffect(scope: WorldScope, id: EffectId | null, e: EffectFields): EffectId;
  removeEffect(scope: WorldScope, id: EffectId): void;
}
