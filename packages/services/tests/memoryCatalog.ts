import type { Item, ItemId } from "@tew/domain";
import type { ItemRepository } from "../src/catalog.ts";

/** A catalogue in memory, for the service's tests (it keeps the contracts like any other repository). */
export function memoryItems(): ItemRepository {
  const items = new Map<number, Item>();
  let next = 1;
  const copy = (i: Item): Item => ({ ...i, slots: [...i.slots] });
  return {
    items: () => [...items.values()].sort((a, b) => a.name.localeCompare(b.name)).map(copy),
    item: (_s, id) => { const i = items.get(id); return i && copy(i); },
    saveItem(_s, id, item) { const at = (id ?? next++) as ItemId; items.set(at, copy({ ...item, id: at })); return at; },
  };
}
