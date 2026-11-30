import type { CreatureKind, CreatureKindId, Equipment, Item, ItemId } from "@tew/domain";
import type { CreatureKindFields, CreatureKindRepository, ItemFields, ItemRepository } from "@tew/services/catalog";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { getCreature, getItem, listCreatures, listItems, saveCreature, saveItem, type Creature as KindRow, type Item as Row } from "@/lib/db/catalog";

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

/** Creature kinds are the `creatures` table (the database keeps its name). */
const toKind = (r: KindRow): CreatureKind => ({
  id: r.id as CreatureKindId, name: r.name, description: r.description, image: r.image, tokenOverhead: r.token_overhead,
  tokenSide: r.token_side, height: r.height, type: r.type, attributes: r.attributes, equipment: r.equipment as Equipment,
  health: r.health, movement: r.movement,
});
const kindRow = (k: CreatureKindFields): Omit<KindRow, "id"> => ({
  name: k.name, description: k.description, image: k.image, token_overhead: k.tokenOverhead, token_side: k.tokenSide, height: k.height,
  type: k.type, attributes: k.attributes as KindRow["attributes"], equipment: k.equipment, health: k.health, movement: k.movement as KindRow["movement"],
});
const lastId = () => Number(db.prepare<[], { id: number }>("SELECT last_insert_rowid() AS id").get()!.id);

export const sqliteCreatureKinds: CreatureKindRepository = {
  creatureKinds(scope) { assertSingle(scope); return listCreatures().map(toKind); },
  creatureKind(scope, id) { assertSingle(scope); const r = getCreature(id); return r && toKind(r); },
  saveCreatureKind(scope, id, kind) {
    assertSingle(scope);
    if (id !== null) { saveCreature(id, kindRow(kind)); return id; }
    return db.transaction(() => { saveCreature(null, kindRow(kind)); return lastId() as CreatureKindId; })();
  },
};
