/**
 * The characters service's SQLite repository (productization Phase 2, P2-6a): characters with their player, rank, tags
 * and health, whether each is in the party, and the stacks in their containers. A character is in one run at a time
 * (its run_id; none: the Tavern) and its sheet and containers travel with it (Loren, 2026-12-07): a run sees, and changes,
 * only its own characters (P5b-7d-2a).
 */
import type { CharacterId, CreatureId, ItemId, RankId, UserId } from "@tew/domain";
import type { CampaignCharacter, CharacterRepository, Stack } from "@tew/services/characters";
import { knownRun } from "@/lib/db/worldsRepository";
import "@/lib/db/runState";
import { OWN_FIELDS, ownValues, setOwn, type OwnField } from "@/lib/db/runCharacters";
import { db } from "@/lib/db/connection";
import { parseCreature, toParams, type CreatureRow } from "@/lib/db/creatures";
import { byId, from, inPlay, pinOf } from "@/lib/db/versions";

type Row = CreatureRow & {
  startedFrom: number | null; startedFromName: string | null; playerId: number | null; rankId: number | null; tags: string;
  hp: number | null; hpMax: number | null; hpTemp: number | null; inParty: number;
};
const SELECT = () => `SELECT c.id, c.started_from AS startedFrom, k.name AS startedFromName, c.name, c.description, c.image,
  c.token_overhead AS tokenOverhead, c.token_side AS tokenSide, c.height, c.type, c.attributes, c.equipment, c.health, c.movement,
  c.player_id AS playerId, c.rank_id AS rankId, c.tags, c.hp, c.hp_max AS hpMax, c.hp_temp AS hpTemp, c.in_party AS inParty
  FROM run_character_sheets c LEFT JOIN ${inPlay("creatures")} k ON k.id = c.started_from`;
/** Health as stored: none until rolled (an older row with only `hp` keeps it, as current and maximum). */
const healthOf = (r: Row) => (r.hp === null && r.hpMax === null ? null : { current: r.hp ?? r.hpMax!, maximum: r.hpMax ?? r.hp!, temporary: r.hpTemp ?? 0 });
const asCharacter = (r: Row, worldId: number): CampaignCharacter => {
  const { hp: _h, hpMax: _m, hpTemp: _t, ...rest } = r;
  return {
    ...rest, ...parseCreature(r), id: r.id as CharacterId, worldId: worldId, startedFrom: r.startedFrom as CreatureId | null,
    playerId: r.playerId as UserId | null, rankId: r.rankId as RankId | null, tags: JSON.parse(r.tags), currentHealth: healthOf(r), inParty: r.inParty === 1,
  } as CampaignCharacter; // the engine's creature fields (plain item ids) under the domain's branded ones
};

/**
 * What a character would have without its run's own values: its campaign character's (if it's a copy of one) over its
 * template, both at the run's pin. A save keeps as the run's own only what differs from this.
 */
function baseOf(scope: Parameters<typeof pinOf>[0], def: number | null, creature: number): Partial<Record<OwnField, unknown>> {
  const pin = pinOf(scope);
  const d = def === null ? undefined : db.prepare<[number], { own: string; creature: number }>(`SELECT own, creature_id AS creature FROM ${from("campaign_characters", pin)} WHERE id = ?`).get(def);
  const k = db.prepare<[number], Record<string, unknown>>(`SELECT name, description, image, token_overhead, token_side, height, attributes, equipment FROM ${byId("creatures", pin)} WHERE id = ?`).get(d?.creature ?? creature) ?? {};
  return { tags: "[]", rank_id: null, ...k, ...(d ? JSON.parse(d.own) : {}) };
}

/** A stack is the run's if its character is (containers travel with their character). Bind the run's id for its `?`. */
const MINE = "character_id IN (SELECT id FROM run_characters WHERE run_id = ?)";

export const sqliteCharacters: CharacterRepository = {
  characters(scope) { knownRun(scope); return db.prepare<[number], Row>(`${SELECT()} WHERE c.run_id = ? ORDER BY c.name`).all(scope.runId).map((r) => asCharacter(r, scope.worldId)); },
  character(scope, id) { knownRun(scope); const r = db.prepare<[number, number], Row>(`${SELECT()} WHERE c.id = ? AND c.run_id = ?`).get(id, scope.runId); return r ? asCharacter(r, scope.worldId) : undefined; },
  saveCharacter(scope, id, startedFrom, c) {
    knownRun(scope);
    const { startedFrom: _s, ...sheet } = c;
    const p = toParams(sheet) as unknown as Record<string, unknown>;
    const given = Object.fromEntries((Object.entries(OWN_FIELDS) as [OwnField, string][]).filter(([, k]) => k in p).map(([f, k]) => [f, p[k]]));
    if (id === null) {
      if (startedFrom === null) throw new Error("A character is an instance of a creature: choose what it's based on");
      const own = ownValues(given, baseOf(scope, null, startedFrom));
      return Number(db.prepare("INSERT INTO run_characters (run_id, creature_id, own) VALUES (?, ?, ?)").run(scope.runId, startedFrom, JSON.stringify(own)).lastInsertRowid) as CharacterId;
    }
    const row = db.prepare<[number, number], { own: string; creature: number; def: number | null }>(
      "SELECT own, creature_id AS creature, campaign_character_id AS def FROM run_characters WHERE id = ? AND run_id = ?").get(id, scope.runId);
    if (!row) throw new Error("Not a character in this run");
    const kept = Object.fromEntries(Object.entries(JSON.parse(row.own) as Record<string, unknown>).filter(([f]) => !(f in given))); // tags, rank: set elsewhere
    const own = { ...kept, ...ownValues(given, baseOf(scope, row.def, row.creature)) };
    db.prepare("UPDATE run_characters SET own = ? WHERE id = ? AND run_id = ?").run(JSON.stringify(own), id, scope.runId);
    return id;
  },
  removeCharacter(scope, id) { knownRun(scope); db.prepare<[number, number]>("DELETE FROM run_characters WHERE id = ? AND run_id = ?").run(id, scope.runId); },
  setPlayer(scope, id, playerId) { knownRun(scope); db.prepare("UPDATE run_characters SET player_id = ? WHERE id = ? AND run_id = ?").run(playerId, id, scope.runId); },
  setRank(scope, id, rankId) { knownRun(scope); setOwn("run_characters", "id = ? AND run_id = ?", [id, scope.runId], { rank_id: rankId }); },
  setInParty(scope, id, inParty) { knownRun(scope); db.prepare("UPDATE run_characters SET in_party = ? WHERE id = ? AND run_id = ?").run(inParty ? 1 : 0, id, scope.runId); },
  saveHealth(scope, id, h) { knownRun(scope); db.prepare("UPDATE run_characters SET hp = ?, hp_max = ?, hp_temp = ? WHERE id = ? AND run_id = ?").run(h.current, h.maximum, h.temporary, id, scope.runId); },
  saveScriptState(scope, id, st) { knownRun(scope); setOwn("run_characters", "id = ? AND run_id = ?", [id, scope.runId], { attributes: st.attributes, tags: st.tags }); },
  stacks(scope, characterId) {
    knownRun(scope);
    return db.prepare<[number, number], Stack>(`SELECT id, container_id AS containerId, item_id AS itemId, qty FROM container_items WHERE character_id = ? AND ${MINE} ORDER BY id`).all(characterId, scope.runId)
      .map((s) => ({ ...s, containerId: s.containerId as ItemId, itemId: s.itemId as ItemId }));
  },
  addStack(scope, characterId, containerId, itemId, qty) {
    knownRun(scope);
    if (!db.prepare("SELECT 1 FROM run_characters WHERE id = ? AND run_id = ?").get(characterId, scope.runId)) throw new Error("Not a character in this run");
    return Number(db.prepare("INSERT INTO container_items (character_id, container_id, item_id, qty) VALUES (?, ?, ?, ?)").run(characterId, containerId, itemId, qty).lastInsertRowid);
  },
  addToStack(scope, id, qty) { knownRun(scope); db.prepare(`UPDATE container_items SET qty = qty + ? WHERE id = ? AND ${MINE}`).run(qty, id, scope.runId); },
  takeFromStack(scope, id, qty) {
    knownRun(scope);
    db.transaction(() => {
      db.prepare(`UPDATE container_items SET qty = qty - ? WHERE id = ? AND ${MINE}`).run(qty, id, scope.runId);
      db.prepare(`DELETE FROM container_items WHERE id = ? AND qty <= 0 AND ${MINE}`).run(id, scope.runId);
    })();
  },
};
