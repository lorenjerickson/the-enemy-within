import type { CreatureKind, CreatureKindId, Equipment, Item, ItemId, ModifierTarget, Profession, ProfessionId, Rank, RankId } from "@tew/domain";
import type { CreatureKindFields, CreatureKindRepository, ItemFields, ItemRepository, ProfessionRepository, RankGrantRepository } from "@tew/services/catalog";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import {
  addRankModifier, deleteProfession, deleteRank, grantItem, listRankItems, listRankModifiers, removeRankModifier, revokeItem, getCreatureKind, getItem, getProfession, getRank, linkRanks, listAllRanks, listCreatureKinds, listItems, listNextRanks,
  listPreviousRanks, listProfessions, listRanks, moveRank, saveCreatureKind, saveItem, saveProfession, saveRank, unlinkRanks,
  type Creature as KindRow, type Item as Row, type Profession as ProfessionRow, type Rank as RankRow,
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

/** Creature kinds: the `creature_kinds` table. */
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
  creatureKinds(scope) { assertSingle(scope); return listCreatureKinds().map(toKind); },
  creatureKind(scope, id) { assertSingle(scope); const r = getCreatureKind(id); return r && toKind(r); },
  saveCreatureKind(scope, id, kind) {
    assertSingle(scope);
    if (id !== null) { saveCreatureKind(id, kindRow(kind)); return id; }
    return db.transaction(() => { saveCreatureKind(null, kindRow(kind)); return lastId() as CreatureKindId; })();
  },
};

/** Professions and their ranks: the `professions` and `ranks` tables (rank_advancements: which rank leads to which). */
const toRank = (r: RankRow): Rank => ({ id: r.id as RankId, professionId: r.profession_id as ProfessionId | null, name: r.name, description: r.description });
const toProfession = (p: ProfessionRow): Profession => ({ id: p.id as ProfessionId, name: p.name, description: p.description });

export const sqliteProfessions: ProfessionRepository = {
  professions(scope) { assertSingle(scope); return listProfessions().map(toProfession); },
  profession(scope, id) { assertSingle(scope); const p = getProfession(id); return p && toProfession(p); },
  saveProfession(scope, id, p) { assertSingle(scope); return saveProfession(id, p) as ProfessionId; },
  deleteProfession(scope, id) { assertSingle(scope); deleteProfession(id); },
  ranks(scope, professionId) { assertSingle(scope); return (professionId === undefined ? listAllRanks() : listRanks(professionId)).map(toRank); },
  rank(scope, id) { assertSingle(scope); const r = getRank(id); return r && toRank(r); },
  saveRank(scope, id, r) { assertSingle(scope); return saveRank(id, { name: r.name, description: r.description, profession_id: r.professionId }) as RankId; },
  nextRanks(scope, id) { assertSingle(scope); return listNextRanks(id).map(toRank); },
  previousRanks(scope, id) { assertSingle(scope); return listPreviousRanks(id).map(toRank); },
  link(scope, from, to) { assertSingle(scope); linkRanks(from, to); },
  unlink(scope, from, to) { assertSingle(scope); unlinkRanks(from, to); },
  moveRank(scope, id, after, professionId) { assertSingle(scope); moveRank(id, after, professionId); },
  deleteRank(scope, id) { assertSingle(scope); deleteRank(id); },
};

/** What ranks grant: the `rank_modifiers` and `rank_items` tables. */
export const sqliteRankGrants: RankGrantRepository = {
  modifiers(scope, rankId) {
    assertSingle(scope);
    return listRankModifiers(rankId).map((m) => ({ id: m.id, rankId: m.rank_id as RankId, target: m.target as ModifierTarget, value: m.value }));
  },
  addModifier(scope, rankId, m) { assertSingle(scope); return addRankModifier({ rank_id: rankId, target: m.target, value: m.value }); },
  removeModifier(scope, id) { assertSingle(scope); removeRankModifier(id); },
  startingItems(scope, rankId) { assertSingle(scope); return listRankItems(rankId).map(toItem); },
  grantItem(scope, rankId, itemId) { assertSingle(scope); grantItem(rankId, itemId); },
  revokeItem(scope, rankId, itemId) { assertSingle(scope); revokeItem(rankId, itemId); },
};
