import type { Item, ItemId } from "@tew/domain";
import type { ItemFields, ItemRepository } from "@tew/services/catalog";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { getItem, listItems, saveItem, type Item as Row } from "@/lib/db/catalog";

/** The catalogue in SQLite: today's one world (any other is refused until Phase 5). */
const toItem = (r: Row): Item => ({
  id: r.id as ItemId, name: r.name, description: r.description, image: r.image, type: r.type, weight: r.weight, value: r.value,
  rarity: r.rarity, durability: r.durability, defense: r.defense, damage: r.damage, attack: r.attack, maxStack: r.max_stack,
  capacity: r.capacity, slots: r.slots, rangeFt: r.range_ft, hands: r.hands,
});
const itemRow = (i: ItemFields): Omit<Row, "id"> => ({
  name: i.name, description: i.description, image: i.image, type: i.type, weight: i.weight, value: i.value, rarity: i.rarity,
  durability: i.durability, defense: i.defense, damage: i.damage, attack: i.attack, max_stack: i.maxStack, capacity: i.capacity,
  slots: i.slots, range_ft: i.rangeFt, hands: i.hands,
});

export const sqliteItems: ItemRepository = {
  items(scope) { assertSingle(scope); return listItems().map(toItem); },
  item(scope, id) { assertSingle(scope); const r = getItem(id); return r && toItem(r); },
  saveItem(scope, id, item) {
    assertSingle(scope);
    if (id !== null) { saveItem(id, itemRow(item)); return id; }
    return db.transaction(() => {
      saveItem(null, itemRow(item));
      return Number(db.prepare<[], { id: number }>("SELECT last_insert_rowid() AS id").get()!.id) as ItemId;
    })();
  },
};
