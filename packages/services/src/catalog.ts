import type { Item, ItemId } from "@tew/domain";
import type { WorldScope } from "./scope.ts";

/** An item as written by the GM (the repository gives it its id). */
export type ItemFields = Omit<Item, "id">;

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
