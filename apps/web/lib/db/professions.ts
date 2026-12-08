/**
 * Professions and ranks as stored (profession_groups → professions, ranks, rank_advancements, rank_modifiers,
 * rank_items). The app reaches them through services.professions (the ratchet bars app/ from this file); a character's
 * rank stays in lib/db/catalog.ts for the characters area. Reads take where to look (a pin: P5b-7a-2) and default to
 * play's (Run 1's); edits read the working state (HEAD).
 */
import { db } from "@/lib/db/connection";
import { SEEN, seenBy } from "@/lib/db/campaignRows";
import { ITEM_COLUMNS, parseItem, type ItemRow } from "@/lib/db/items";
import type { CharacterId } from "@tew/domain";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { type Item, type Profession, type Rank, type RankModifier } from "@/lib/catalog";
import { HEAD, byId, from, runPin, type Pin } from "@/lib/db/versions";
import { runOneUntilConverted } from "@/lib/db/runState";

/** A rank and the ranks before it (following the first rank that advances to each), first rank first. */
export function rankChain(rankId: number, pin: Pin = runPin()): number[] {
  const chain: number[] = [];
  for (let at: number | undefined = rankId; at !== undefined && !chain.includes(at); ) {
    chain.unshift(at);
    at = db.prepare<[number], { from_id: number }>(`SELECT from_id FROM ${from("rank_advancements", pin)} AS a WHERE to_id = ? ORDER BY from_id LIMIT 1`).get(at)?.from_id;
  }
  return chain;
}

/** A world's professions, and in a campaign its own too. */
export function listProfessions(at: Pin): Profession[] {
  return db.prepare<[number, number], Profession>(`SELECT id, name, description FROM ${from("professions", at)} AS professions WHERE world_id = ? AND ${SEEN} ORDER BY name`).all(at.worldId, seenBy(at.campaignId));
}

export function getProfession(id: number, at: Pin = runPin()): Profession | undefined {
  return db.prepare<[number], Profession>(`SELECT id, name, description FROM ${byId("professions", at)} AS professions WHERE id = ?`).get(id);
}

/** Inserts when id is null, otherwise updates. Returns the id. */
export function saveProfession(id: number | null, g: Omit<Profession, "id">, worldId = 1, campaignId?: number): number {
  if (id === null) return Number(db.prepare<Omit<Profession, "id"> & { worldId: number; campaignId: number | null }>("INSERT INTO professions (name, description, world_id, campaign_id) VALUES (@name, @description, @worldId, @campaignId)").run({ ...g, worldId, campaignId: campaignId ?? null }).lastInsertRowid);
  db.prepare<Profession>("UPDATE professions SET name = @name, description = @description WHERE id = @id").run({ ...g, id });
  return id;
}

export function listAllRanks(at: Pin): Rank[] {
  return db.prepare<[number, number], Rank>(`SELECT r.id, r.name, r.description, r.profession_id AS professionId FROM ${from("ranks", at)} r JOIN ${from("professions", at)} p ON p.id = r.profession_id WHERE p.world_id = ? AND (p.campaign_id IS NULL OR p.campaign_id = ?) ORDER BY r.name`).all(at.worldId, seenBy(at.campaignId));
}

/** A profession's ranks. */
export function listRanks(professionId: number, at: Pin = runPin()): Rank[] {
  return db.prepare<[number], Rank>(`SELECT id, name, description, profession_id AS professionId FROM ${from("ranks", at)} AS ranks WHERE profession_id = ? ORDER BY name`).all(professionId);
}

/** A profession's first ranks: those no other rank advances to (usually one: the starting rank). */
export function startingRanks(professionId: number, at: Pin = runPin()): Rank[] {
  return listRanks(professionId, at).filter((r) => !db.prepare<[number], { n: number }>(`SELECT 1 AS n FROM ${from("rank_advancements", at)} AS a WHERE to_id = ?`).get(r.id));
}

export function getRank(id: number, at: Pin = runPin()): Rank | undefined {
  return db.prepare<[number], Rank>(`SELECT id, name, description, profession_id AS professionId FROM ${byId("ranks", at)} AS ranks WHERE id = ?`).get(id);
}

/** Inserts when id is null, otherwise updates (its profession stays). Returns the id. */
export function saveRank(id: number | null, p: Omit<Rank, "id">): number {
  if (id === null) {
    return Number(db.prepare<Omit<Rank, "id">>("INSERT INTO ranks (name, description, profession_id) VALUES (@name, @description, @professionId)").run(p).lastInsertRowid);
  }
  db.prepare<Omit<Rank, "professionId">>("UPDATE ranks SET name = @name, description = @description WHERE id = @id").run({ name: p.name, description: p.description, id });
  return id;
}

/** Professions this one advances to (its next-level advancements). */
export function listNextRanks(professionId: number, at: Pin = runPin()): Rank[] {
  return db
    .prepare<[number], Rank>(
      `SELECT p.id, p.name, p.description, p.profession_id AS professionId FROM ${from("rank_advancements", at)} a
       JOIN ${from("ranks", at)} p ON p.id = a.to_id WHERE a.from_id = ? ORDER BY p.name`
    )
    .all(professionId);
}

/** Professions that advance to this one. */
export function listPreviousRanks(professionId: number, at: Pin = runPin()): Rank[] {
  return db
    .prepare<[number], Rank>(
      `SELECT p.id, p.name, p.description, p.profession_id AS professionId FROM ${from("rank_advancements", at)} a
       JOIN ${from("ranks", at)} p ON p.id = a.from_id WHERE a.to_id = ? ORDER BY p.name`
    )
    .all(professionId);
}

/** The ranks a rank leads to, at any depth (not itself). */
export function laterRanks(rankId: number, pin: Pin = runPin()): number[] {
  const out: number[] = [], todo = [rankId];
  while (todo.length) {
    const at = todo.pop()!;
    for (const { to_id } of db.prepare<[number], { to_id: number }>(`SELECT to_id FROM ${from("rank_advancements", pin)} AS a WHERE from_id = ?`).all(at))
      if (to_id !== rankId && !out.includes(to_id)) { out.push(to_id); todo.push(to_id); }
  }
  return out;
}

/**
 * Moves a rank (and the ranks it leads to) to come after `parentId`, or to be a starting rank of profession
 * `professionId`. Moved to another profession, the ranks it leads to go with it (and lose links from ranks left behind).
 */
export function moveRank(rankId: number, parentId: number | null, professionId: number): void {
  db.transaction(() => {
    const moving = [rankId, ...laterRanks(rankId, HEAD)];
    if (parentId !== null && moving.includes(parentId)) throw new Error("A rank can't come after itself or a rank it leads to");
    db.prepare("DELETE FROM rank_advancements WHERE to_id = ?").run(rankId);
    if (getRank(rankId, HEAD)?.professionId !== professionId) {
      const marks = moving.map(() => "?").join(", ");
      db.prepare(`DELETE FROM rank_advancements WHERE to_id IN (${marks}) AND from_id NOT IN (${marks})`).run(...moving, ...moving);
      db.prepare(`UPDATE ranks SET profession_id = ? WHERE id IN (${marks})`).run(professionId, ...moving);
    }
    if (parentId !== null) linkRanks(parentId, rankId);
  })();
}

/**
 * Removes a rank: the ranks it led to come after the rank before it instead (or become starting ranks), characters
 * at it drop back to the rank before it (or have no profession), and what it gave (modifiers, items, actions) goes.
 */
export function deleteRank(rankId: number): void {
  db.transaction(() => {
    const chain = rankChain(rankId, HEAD), parent = chain.length > 1 ? chain[chain.length - 2] : null;
    const next = db.prepare<[number], { to_id: number }>("SELECT to_id FROM rank_advancements WHERE from_id = ?").all(rankId).map((r) => r.to_id);
    db.prepare("DELETE FROM rank_advancements WHERE from_id = ? OR to_id = ?").run(rankId, rankId);
    if (parent !== null) for (const n of next) linkRanks(parent, n);
    for (const t of ["run_characters", "campaign_characters"]) db.prepare(`UPDATE ${t} SET own = json_set(own, '$.rank_id', ?) WHERE json_extract(own, '$.rank_id') = ?`).run(parent, rankId);
    db.prepare("DELETE FROM rank_modifiers WHERE rank_id = ?").run(rankId);
    db.prepare("DELETE FROM rank_items WHERE rank_id = ?").run(rankId);
    db.prepare("DELETE FROM actions WHERE rank_id = ?").run(rankId);
    db.prepare("DELETE FROM ranks WHERE id = ?").run(rankId);
  })();
}

/** Removes a profession with no ranks left. */
export function deleteProfession(professionId: number): void {
  if (listRanks(professionId, HEAD).length) throw new Error("Remove its ranks first");
  db.prepare("DELETE FROM professions WHERE id = ?").run(professionId);
}

export function linkRanks(fromId: number, toId: number): void {
  if (fromId === toId) return;
  db.prepare<[number, number]>("INSERT OR IGNORE INTO rank_advancements (from_id, to_id) VALUES (?, ?)").run(fromId, toId);
}

export function unlinkRanks(fromId: number, toId: number): void {
  db.prepare<[number, number]>("DELETE FROM rank_advancements WHERE from_id = ? AND to_id = ?").run(fromId, toId);
}

export function listRankModifiers(rankId: number, at: Pin = runPin()): RankModifier[] {
  return db
    .prepare<[number], RankModifier>(`SELECT id, rank_id, target, value FROM ${from("rank_modifiers", at)} AS m WHERE rank_id = ? ORDER BY id`)
    .all(rankId);
}

/** Returns the new modifier's id. */
export function addRankModifier(m: Omit<RankModifier, "id">): number {
  return Number(db.prepare<Omit<RankModifier, "id">>(
    "INSERT INTO rank_modifiers (rank_id, target, value) VALUES (@rank_id, @target, @value)"
  ).run(m).lastInsertRowid);
}

export function removeRankModifier(id: number): void {
  db.prepare<[number]>("DELETE FROM rank_modifiers WHERE id = ?").run(id);
}

/** Items handed to whoever reaches this rank. */
export function listRankItems(rankId: number, at: Pin = runPin()): Item[] {
  return db
    .prepare<[number], ItemRow>(
      `SELECT ${ITEM_COLUMNS} FROM ${byId("items", at)} AS items WHERE id IN (SELECT item_id FROM ${from("rank_items", at)} AS g WHERE rank_id = ?) ORDER BY name`
    )
    .all(rankId)
    .map(parseItem);
}

export function grantItem(rankId: number, itemId: number): void {
  db.prepare<[number, number]>("INSERT OR IGNORE INTO rank_items (rank_id, item_id) VALUES (?, ?)").run(rankId, itemId);
}

export function revokeItem(rankId: number, itemId: number): void {
  db.prepare<[number, number]>("DELETE FROM rank_items WHERE rank_id = ? AND item_id = ?").run(rankId, itemId);
}

/**
 * The ranks a character holds: their rank and every rank before it in its profession (progression is cumulative:
 * a Private Eye keeps what Beat Cop and Detective gave them), first rank first.
 */
export function listCharacterRankIds(characterId: number): number[] {
  // TRANSITIONAL (P5b-7d-4): the rules asking (combat, effects) don't have their run yet.
  const rank = sqliteCharacters.character(runOneUntilConverted(), characterId as CharacterId)?.rankId ?? null;
  return rank === null ? [] : rankChain(rank);
}
