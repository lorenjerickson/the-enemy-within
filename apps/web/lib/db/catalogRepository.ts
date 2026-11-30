import type { CreatureKind, CreatureKindId, Equipment, Item, ItemId, Profession, ProfessionId, Rank, RankId } from "@tew/domain";
import type { CreatureKindFields, CreatureKindRepository, ItemFields, ItemRepository, ProfessionRepository } from "@tew/services/catalog";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import {
  deleteProfessionGroup, deleteRank, getCreature, getItem, getProfession, getProfessionGroup, linkAdvancement, listAdvancements, listCreatures, listItems,
  listPrerequisites, listProfessionGroups, listProfessions, listRanks, moveRank, saveCreature, saveItem, saveProfession, saveProfessionGroup, unlinkAdvancement,
  type Creature as KindRow, type Item as Row, type Profession as RankRow, type ProfessionGroup,
} from "@/lib/db/catalog";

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

/** Professions are the `profession_groups` table, ranks the `professions` table (the database keeps its names). */
const toRank = (r: RankRow): Rank => ({ id: r.id as RankId, professionId: r.group_id as ProfessionId | null, name: r.name, description: r.description });
const toProfession = (g: ProfessionGroup): Profession => ({ id: g.id as ProfessionId, name: g.name, description: g.description });

export const sqliteProfessions: ProfessionRepository = {
  professions(scope) { assertSingle(scope); return listProfessionGroups().map(toProfession); },
  profession(scope, id) { assertSingle(scope); const g = getProfessionGroup(id); return g && toProfession(g); },
  saveProfession(scope, id, p) { assertSingle(scope); return saveProfessionGroup(id, p) as ProfessionId; },
  deleteProfession(scope, id) { assertSingle(scope); deleteProfessionGroup(id); },
  ranks(scope, professionId) { assertSingle(scope); return (professionId === undefined ? listProfessions() : listRanks(professionId)).map(toRank); },
  rank(scope, id) { assertSingle(scope); const r = getProfession(id); return r && toRank(r); },
  saveRank(scope, id, r) { assertSingle(scope); return saveProfession(id, { name: r.name, description: r.description, group_id: r.professionId }) as RankId; },
  nextRanks(scope, id) { assertSingle(scope); return listAdvancements(id).map(toRank); },
  previousRanks(scope, id) { assertSingle(scope); return listPrerequisites(id).map(toRank); },
  link(scope, from, to) { assertSingle(scope); linkAdvancement(from, to); },
  unlink(scope, from, to) { assertSingle(scope); unlinkAdvancement(from, to); },
  moveRank(scope, id, after, professionId) { assertSingle(scope); moveRank(id, after, professionId); },
  deleteRank(scope, id) { assertSingle(scope); deleteRank(id); },
};
