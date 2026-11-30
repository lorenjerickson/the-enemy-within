import type { CreatureKind, CreatureKindId, Item, ItemId } from "@tew/domain";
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
