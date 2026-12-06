import { Effect, type Action, type ActionGrantor, type ActionId, type Creature, type CreatureId, type EffectId, type Equipment, type Item, type ItemId, type ModifierTarget, type Profession, type ProfessionId, type Rank, type RankId } from "@tew/domain";
import type { ActionFields, ActionRepository, EffectRepository, CreatureFields, CreatureRepository, ItemFields, ItemRepository, ProfessionRepository, RankGrantRepository } from "@tew/services/catalog";
import { knownWorld } from "@/lib/db/worldsRepository";
import { removeEffectDef } from "@/lib/db/effects";
import { getEffectDef, listEffectDefs, saveEffectDef } from "@/lib/db/effectCatalog";
import { db } from "@/lib/db/connection";
import { type Action as ActionRow, type ActionOwner, type Creature as KindRow, type Item as Row, type Profession as ProfessionRow, type Rank as RankRow } from "@/lib/catalog";
import { addRankModifier, deleteProfession, deleteRank, grantItem, listRankItems, listRankModifiers, removeRankModifier, revokeItem, getProfession, getRank, linkRanks, listAllRanks, listNextRanks, listPreviousRanks, listProfessions, listRanks, moveRank, saveProfession, saveRank, unlinkRanks } from "@/lib/db/professions";
import { listActions, removeAction, saveAction } from "@/lib/db/actions";
import { getCreature, listCreatures, saveCreature } from "@/lib/db/creatures";
import { getItem, listItems, saveItem } from "@/lib/db/items";
import { assertEditable, assertGrantorEditable, assertRankEditable, campaignOf } from "@/lib/db/campaignRows";
import { pinOf } from "@/lib/db/versions";

/** The catalogue in SQLite: today's one world (any other is refused until Phase 5). */
const toItem = (r: Row): Item => ({ ...r, id: r.id as ItemId }); // the item as stored is the domain's (since I1)
const itemRow = (i: ItemFields): Omit<Row, "id"> => i;

export const sqliteItems: ItemRepository = {
  items(scope) { knownWorld(scope); return listItems(pinOf(scope)).map(toItem); },
  item(scope, id) { knownWorld(scope); const r = getItem(id, pinOf(scope)); return r && toItem(r); },
  saveItem(scope, id, item) {
    knownWorld(scope);
    if (id !== null) { assertEditable("items", id, campaignOf(scope)); saveItem(id, itemRow(item)); return id; }
    return db.transaction(() => {
      saveItem(null, itemRow(item), scope.worldId, campaignOf(scope));
      return Number(db.prepare<[], { id: number }>("SELECT last_insert_rowid() AS id").get()!.id) as ItemId;
    })();
  },
};

/** Creatures: the `creatures` table. */
const toKind = (r: KindRow): Creature => ({
  id: r.id as CreatureId, name: r.name, description: r.description, image: r.image, tokenOverhead: r.tokenOverhead,
  tokenSide: r.tokenSide, height: r.height, type: r.type, attributes: r.attributes, equipment: r.equipment as Equipment,
  health: r.health, movement: r.movement,
});
const kindRow = (k: CreatureFields): Omit<KindRow, "id"> => ({
  name: k.name, description: k.description, image: k.image, tokenOverhead: k.tokenOverhead, tokenSide: k.tokenSide, height: k.height,
  type: k.type, attributes: k.attributes as KindRow["attributes"], equipment: k.equipment, health: k.health, movement: k.movement as KindRow["movement"],
});
const lastId = () => Number(db.prepare<[], { id: number }>("SELECT last_insert_rowid() AS id").get()!.id);

export const sqliteCreatures: CreatureRepository = {
  creatures(scope) { knownWorld(scope); return listCreatures(pinOf(scope)).map(toKind); },
  creature(scope, id) { knownWorld(scope); const r = getCreature(id, pinOf(scope)); return r && toKind(r); },
  saveCreature(scope, id, kind) {
    knownWorld(scope);
    if (id !== null) { assertEditable("creatures", id, campaignOf(scope)); saveCreature(id, kindRow(kind)); return id; }
    return db.transaction(() => { saveCreature(null, kindRow(kind), scope.worldId, campaignOf(scope)); return lastId() as CreatureId; })();
  },
};

/** Professions and their ranks: the `professions` and `ranks` tables (rank_advancements: which rank leads to which). */
const toRank = (r: RankRow): Rank => ({ id: r.id as RankId, professionId: r.professionId as ProfessionId | null, name: r.name, description: r.description });
const toProfession = (p: ProfessionRow): Profession => ({ id: p.id as ProfessionId, name: p.name, description: p.description });

export const sqliteProfessions: ProfessionRepository = {
  professions(scope) { knownWorld(scope); return listProfessions(pinOf(scope)).map(toProfession); },
  profession(scope, id) { knownWorld(scope); const p = getProfession(id, pinOf(scope)); return p && toProfession(p); },
  saveProfession(scope, id, p) { knownWorld(scope); if (id !== null) assertEditable("professions", id, campaignOf(scope)); return saveProfession(id, p, scope.worldId, campaignOf(scope)) as ProfessionId; },
  deleteProfession(scope, id) { knownWorld(scope); assertEditable("professions", id, campaignOf(scope)); deleteProfession(id); },
  ranks(scope, professionId) { knownWorld(scope); return (professionId === undefined ? listAllRanks(pinOf(scope)) : listRanks(professionId, pinOf(scope))).map(toRank); },
  rank(scope, id) { knownWorld(scope); const r = getRank(id, pinOf(scope)); return r && toRank(r); },
  saveRank(scope, id, r) { knownWorld(scope); if (id !== null) assertRankEditable(id, campaignOf(scope)); if (r.professionId !== null) assertEditable("professions", r.professionId, campaignOf(scope)); return saveRank(id, { name: r.name, description: r.description, professionId: r.professionId }) as RankId; },
  nextRanks(scope, id) { knownWorld(scope); return listNextRanks(id, pinOf(scope)).map(toRank); },
  previousRanks(scope, id) { knownWorld(scope); return listPreviousRanks(id, pinOf(scope)).map(toRank); },
  link(scope, from, to) { knownWorld(scope); assertRankEditable(from, campaignOf(scope)); assertRankEditable(to, campaignOf(scope)); linkRanks(from, to); },
  unlink(scope, from, to) { knownWorld(scope); assertRankEditable(from, campaignOf(scope)); unlinkRanks(from, to); },
  moveRank(scope, id, after, professionId) { knownWorld(scope); assertRankEditable(id, campaignOf(scope)); if (professionId !== null) assertEditable("professions", professionId, campaignOf(scope)); moveRank(id, after, professionId); },
  deleteRank(scope, id) { knownWorld(scope); assertRankEditable(id, campaignOf(scope)); deleteRank(id); },
};

/** What ranks grant: the `rank_modifiers` and `rank_items` tables. */
export const sqliteRankGrants: RankGrantRepository = {
  modifiers(scope, rankId) {
    knownWorld(scope);
    return listRankModifiers(rankId, pinOf(scope)).map((m) => ({ id: m.id, rankId: m.rank_id as RankId, target: m.target as ModifierTarget, value: m.value }));
  },
  addModifier(scope, rankId, m) { knownWorld(scope); assertRankEditable(rankId, campaignOf(scope)); return addRankModifier({ rank_id: rankId, target: m.target, value: m.value }); },
  removeModifier(scope, id) {
    knownWorld(scope);
    const r = db.prepare<[number], { r: number }>("SELECT rank_id AS r FROM rank_modifiers WHERE id = ?").get(id)?.r;
    if (r !== undefined) assertRankEditable(r, campaignOf(scope));
    removeRankModifier(id);
  },
  startingItems(scope, rankId) { knownWorld(scope); return listRankItems(rankId, pinOf(scope)).map(toItem); },
  grantItem(scope, rankId, itemId) { knownWorld(scope); assertRankEditable(rankId, campaignOf(scope)); grantItem(rankId, itemId); },
  revokeItem(scope, rankId, itemId) { knownWorld(scope); assertRankEditable(rankId, campaignOf(scope)); revokeItem(rankId, itemId); },
};

/** Actions: the `actions` table; who grants one is its rank_id, item_id or creature_id. */
type ActionOwnerRow = { rank_id: number | null; item_id: number | null; creature_id: number | null };
const ownerOf = (by: ActionGrantor): ActionOwner =>
  by.kind === "rank" ? { rank_id: by.id } : by.kind === "item" ? { item_id: by.id } : { creature_id: by.id };
const grantorOf = (r: ActionRow): ActionGrantor =>
  r.rank_id !== null ? { kind: "rank", id: r.rank_id as RankId } : r.item_id !== null ? { kind: "item", id: r.item_id as ItemId } : { kind: "creature", id: r.creature_id as CreatureId };
const toAction = (r: ActionRow): Action => ({
  id: r.id as ActionId, grantedBy: grantorOf(r), name: r.name, description: r.description, roll: r.roll, attack: r.attack, damage: r.damage,
  damageType: r.damageType, radius: r.radius, split: r.split, boosts: r.boosts, rollGrants: r.rollGrants, durationAmount: r.durationAmount,
  durationUnit: r.durationUnit, seconds: r.seconds, rangeFt: r.rangeFt, areaShape: r.areaShape, areaFt: r.areaFt, saveDc: r.saveDc,
  saveAttr: r.saveAttr, saveHalf: r.saveHalf, areaLasts: r.areaLasts, areaAt: r.areaAt ?? "", areaFires: r.areaFires,
  targetWho: r.targetWho, targetCount: r.targetCount, targetN: r.targetN, targets: r.targets,
  effects: r.effects.map(({ copy, ...c }) => ({ ...c, id: c.id as EffectId, ...(copy ? { copy: Effect.parse(copy) } : {}) })), kind: r.kind ?? "action",
});
const actionRow = (a: ActionFields): Omit<ActionRow, "id" | "rank_id" | "item_id" | "creature_id"> => ({
  name: a.name, description: a.description, roll: a.roll, attack: a.attack, damage: a.damage, damageType: a.damageType, radius: a.radius,
  split: a.split, boosts: a.boosts, rollGrants: a.rollGrants, durationAmount: a.durationAmount, durationUnit: a.durationUnit,
  seconds: a.seconds, rangeFt: a.rangeFt, areaShape: a.areaShape, areaFt: a.areaFt, saveDc: a.saveDc, saveAttr: a.saveAttr,
  saveHalf: a.saveHalf, areaLasts: a.areaLasts, areaAt: a.areaAt, areaFires: a.areaFires, targetWho: a.targetWho,
  targetCount: a.targetCount, targetN: a.targetN, targets: a.targets, kind: a.kind,
  effects: a.effects.map(({ copy, ...c }) => ({ ...c, ...(copy ? { copy } : {}) })) as ActionRow["effects"],
});

export const sqliteActions: ActionRepository = {
  actions(scope, by) { knownWorld(scope); return listActions(ownerOf(by), pinOf(scope)).map(toAction); },
  saveAction(scope, id, by, a) {
    knownWorld(scope);
    assertGrantorEditable(ownerOf(by), campaignOf(scope));
    if (id !== null) { saveAction(id, ownerOf(by), actionRow(a)); return id; }
    return db.transaction(() => { saveAction(null, ownerOf(by), actionRow(a)); return lastId() as ActionId; })();
  },
  removeAction(scope, id) {
    knownWorld(scope);
    const r = db.prepare<[number], ActionOwnerRow>("SELECT rank_id, item_id, creature_id FROM actions WHERE id = ?").get(id);
    if (r) assertGrantorEditable(r.item_id !== null ? { item_id: r.item_id } : r.creature_id !== null ? { creature_id: r.creature_id } : { rank_id: r.rank_id! }, campaignOf(scope));
    removeAction(id);
  },
};

/** The effect catalogue: the `effects` table (its lifecycle as columns, its rules as JSON). */
const toEffect = (e: object): Effect => {
  const { builtin, ...rest } = e as { builtin?: string };
  return Effect.parse(builtin ? { ...rest, builtin } : rest); // "" in the table: not a built-in
};

export const sqliteEffects: EffectRepository = {
  effects(scope) { knownWorld(scope); return listEffectDefs(pinOf(scope)).map(toEffect); },
  effect(scope, id) { knownWorld(scope); const e = getEffectDef(id, pinOf(scope)); return e && toEffect(e); },
  saveEffect(scope, id, e) {
    knownWorld(scope);
    if (id !== null) assertEditable("effects", id, campaignOf(scope));
    return saveEffectDef(id, e as unknown as Parameters<typeof saveEffectDef>[1], scope.worldId, campaignOf(scope)) as EffectId;
  },
  removeEffect(scope, id) { knownWorld(scope); assertEditable("effects", id, campaignOf(scope)); removeEffectDef(id); },
};
