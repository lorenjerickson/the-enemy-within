/**
 * The item catalogue as stored (the items table, its snake_case columns read as the domain's fields). The app reaches it
 * through services.items (the ratchet bars app/ from this file); rank grants and containers stay in lib/db/catalog.ts.
 */
import { cache } from "react"; // read once per render (P4-2): React keeps the answer for one server render only
import { db } from "@/lib/db/connection";
import type { Item } from "@tew/engine/catalog";
import { SEEN, seenBy } from "@/lib/db/campaignRows";
import { byId, from, pinFromKey, pinKey, runPin, type Pin } from "@/lib/db/versions";

export const ITEM_COLUMNS = "id, name, description, image, type, weight, value, rarity, durability, defense, damage, attack, max_stack AS maxStack, capacity, slots, range_ft AS rangeFt, hands"; // the table keeps snake_case columns

export type ItemRow = Omit<Item, "slots"> & { slots: string };

export const parseItem = (row: ItemRow): Item => ({ ...row, slots: JSON.parse(row.slots) });

/** A world's items (at a pinned version, in a campaign or run), and in a campaign its own too. */
export function listItems(at: Pin): Item[] {
  return db.prepare<[number, number], ItemRow>(`SELECT ${ITEM_COLUMNS} FROM ${from("items", at)} AS items WHERE world_id = ? AND ${SEEN} ORDER BY name`).all(at.worldId, seenBy(at.campaignId)).map(parseItem);
}

/** One catalogue item (read once per render): as play sees it unless told where; one it doesn't have, as it is now. */
export const getItem = (id: number, at: Pin = runPin()): Item | undefined => getItemAt(id, pinKey(at));
const getItemAt = cache((id: number, key: string): Item | undefined => {
  const row = db.prepare<[number], ItemRow>(`SELECT ${ITEM_COLUMNS} FROM ${byId("items", pinFromKey(key))} AS items WHERE id = ?`).get(id);
  return row && parseItem(row);
});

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
