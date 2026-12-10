import type { Item, ItemId } from "@wanderlust/domain";
import type { ItemFields, ItemRepository } from "./catalog.ts";
import type { WorldScope } from "./scope.ts";

/** The world's item catalogue (a lantern, a revolver, a satchel): what characters and creatures carry and equip. */
export interface ItemsService {
  /** By name. */
  items(scope: WorldScope): Item[];
  item(scope: WorldScope, id: ItemId): Item | undefined;
  /** Adds (id null) or saves an item; returns its id. */
  save(scope: WorldScope, id: ItemId | null, item: ItemFields): ItemId;
}

export function itemsService(repo: ItemRepository): ItemsService {
  return {
    items: (scope) => repo.items(scope),
    item: (scope, id) => repo.item(scope, id),
    save: (scope, id, item) => repo.saveItem(scope, id, item),
  };
}
