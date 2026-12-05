/**
 * The item catalogue as stored (the items table, its snake_case columns read as the domain's fields). The app reaches it
 * through services.items (the ratchet bars app/ from this file); rank grants and containers stay in lib/db/catalog.ts.
 */
import { cache } from "react"; // read once per render (P4-2): React keeps the answer for one server render only
import { db } from "@/lib/db/connection";
import type { Item } from "@tew/engine/catalog";
import { SEEN, seenBy } from "@/lib/db/campaignRows";

export const ITEM_COLUMNS = "id, name, description, image, type, weight, value, rarity, durability, defense, damage, attack, max_stack AS maxStack, capacity, slots, range_ft AS rangeFt, hands"; // the table keeps snake_case columns

export type ItemRow = Omit<Item, "slots"> & { slots: string };

export const parseItem = (row: ItemRow): Item => ({ ...row, slots: JSON.parse(row.slots) });

/** A world's items, and in a campaign its own too. */
export function listItems(worldId: number, campaignId?: number): Item[] {
  return db.prepare<[number, number], ItemRow>(`SELECT ${ITEM_COLUMNS} FROM items WHERE world_id = ? AND ${SEEN} ORDER BY name`).all(worldId, seenBy(campaignId)).map(parseItem);
}

/** One catalogue item (read once per render). */
export const getItem = cache(getItemNow);
function getItemNow(id: number): Item | undefined {
  const row = db.prepare<[number], ItemRow>(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`).get(id);
  return row && parseItem(row);
}

/** Inserts when id is null, otherwise updates. */
export function saveItem(id: number | null, item: Omit<Item, "id">, worldId = 1, campaignId?: number): void {
  const params = { ...item, slots: JSON.stringify(item.slots), worldId, campaignId: campaignId ?? null };
  if (id === null) {
    db.prepare<Omit<ItemRow, "id"> & { worldId: number; campaignId: number | null }>(
      `INSERT INTO items (name, description, image, type, weight, value, rarity, durability, defense, damage, attack, max_stack, capacity, slots, range_ft, hands, world_id, campaign_id) VALUES (@name, @description, @image, @type, @weight, @value, @rarity, @durability, @defense, @damage, @attack, @maxStack, @capacity, @slots, @rangeFt, @hands, @worldId, @campaignId)`
    ).run(params);
  } else {
    db.prepare<ItemRow>(
      `UPDATE items SET name = @name, description = @description, image = @image, type = @type, weight = @weight,
         value = @value, rarity = @rarity, durability = @durability, defense = @defense, damage = @damage,
         attack = @attack, max_stack = @maxStack, capacity = @capacity, slots = @slots, range_ft = @rangeFt, hands = @hands
       WHERE id = @id`
    ).run({ ...params, id });
  }
}
