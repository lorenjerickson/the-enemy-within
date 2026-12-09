/**
 * Tokens in SQLite (productization Phase 2, P2-6b-3; P5b-7d-3a). Who's asking decides, as for doors and lights
 * (lib/db/runState.ts): play (a run's scope) reads and changes its run's tokens (`run_tokens`); the map editor (an
 * authoring scope) its placements (`map_placements`), where every run's tokens start. Each is named and drawn from the
 * creature or character it is.
 */
import "@/lib/db/runCharacters"; // run_character_sheets
import type { LevelId, TokenId } from "@tew/domain";
import type { MapToken, TokenRepository } from "@tew/services/tokens";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { inPlayScope } from "@/lib/db/runState";
import { byId, from, inPlay, mapPin } from "@/lib/db/versions";
import { knownRun } from "@/lib/db/worldsRepository";

const SELECT = () => `SELECT t.id, t.level_id AS levelId, t.creature_id AS creatureId, t.character_id AS characterId, COALESCE(ch.name, cr.name) AS name,
    COALESCE(ch.image, cr.image) AS image, t.col, t.row, t.hp, CASE WHEN t.character_id IS NULL THEN t.hp ELSE ch.hp END AS currentHealth,
    CASE WHEN t.character_id IS NULL THEN cr.token_overhead ELSE ch.token_overhead END AS tokenOverhead,
    CASE WHEN t.character_id IS NULL THEN cr.token_side ELSE ch.token_side END AS tokenSide,
    CASE WHEN t.character_id IS NULL THEN cr.height ELSE ch.height END AS height, t.allegiance,
    (SELECT u.name FROM users u WHERE u.id = ch.player_id) AS playerName
  FROM run_tokens t LEFT JOIN ${inPlay("creatures")} cr ON cr.id = t.creature_id LEFT JOIN run_character_sheets ch ON ch.id = t.character_id`; // the run's creatures (its pin)

/** The map editor's placements, as tokens: a campaign character's named and drawn from it (its own values over its creature). */
const PLACED = (scope: Parameters<typeof mapPin>[0]) => {
  const pin = mapPin(scope), cr = byId("creatures", pin);
  const own = (f: string) => `COALESCE(json_extract(cc.own, '$.${f}'), ccr.${f}, cr.${f})`;
  return `SELECT p.id, p.level_id AS levelId, COALESCE(p.creature_id, cc.creature_id) AS creatureId, NULL AS characterId, ${own("name")} AS name,
    ${own("image")} AS image, p.col, p.row, NULL AS hp, NULL AS currentHealth, ${own("token_overhead")} AS tokenOverhead, ${own("token_side")} AS tokenSide,
    ${own("height")} AS height, p.allegiance, NULL AS playerName
  FROM ${from("map_placements", pin)} p LEFT JOIN ${cr} cr ON cr.id = p.creature_id
  LEFT JOIN ${from("campaign_characters", pin)} cc ON cc.id = p.campaign_character_id LEFT JOIN ${cr} ccr ON ccr.id = cc.creature_id`;
};
/** The editor's own placements: its world's, and its campaign's when it's the Campaign area's map. */
const MINE = (scope: { worldId: number; pinCampaign?: number }) =>
  `((p.campaign_id IS NULL AND p.world_id = ${Number(scope.worldId)})${scope.pinCampaign === undefined ? "" : ` OR p.campaign_id = ${Number(scope.pinCampaign)}`})`;
const runOf = (scope: unknown): number => { const s = scope as RunScope; knownRun(s); return s.runId; };

export const sqliteTokens: TokenRepository = {
  tokens(scope, levelId) {
    if (!inPlayScope(scope)) return db.prepare<[number], MapToken>(`${PLACED(scope)} WHERE p.level_id = ? AND ${MINE(scope)} ORDER BY p.id`).all(levelId);
    return db.prepare<[number, number], MapToken>(`${SELECT()} WHERE t.level_id = ? AND t.run_id = ? ORDER BY t.id`).all(levelId, runOf(scope));
  },
  token(scope, id) {
    if (!inPlayScope(scope)) return db.prepare<[number], MapToken>(`${PLACED(scope)} WHERE p.id = ? AND ${MINE(scope)}`).get(id);
    return db.prepare<[number, number], MapToken>(`${SELECT()} WHERE t.id = ? AND t.run_id = ?`).get(id, runOf(scope));
  },
  addToken(scope, levelId, who, col, row) {
    if (!inPlayScope(scope)) {
      if (!("creatureId" in who)) throw new Error("The world's maps place creatures; a campaign places its characters");
      return Number(db.prepare("INSERT INTO map_placements (level_id, creature_id, col, row, world_id) VALUES (?, ?, ?, ?, ?)").run(levelId, who.creatureId, col, row, scope.worldId).lastInsertRowid) as TokenId;
    }
    const [creature, character] = "creatureId" in who ? [who.creatureId, null] : [null, who.characterId];
    return Number(db.prepare("INSERT INTO run_tokens (run_id, level_id, creature_id, character_id, col, row) VALUES (?, ?, ?, ?, ?, ?)").run(runOf(scope), levelId, creature, character, col, row).lastInsertRowid) as TokenId;
  },
  moveToken(scope, id, levelId: LevelId, col, row) {
    if (!inPlayScope(scope)) db.prepare("UPDATE map_placements SET level_id = ?, col = ?, row = ? WHERE id = ? AND world_id = ? AND campaign_id IS NULL").run(levelId, col, row, id, scope.worldId);
    else db.prepare("UPDATE run_tokens SET level_id = ?, col = ?, row = ? WHERE id = ? AND run_id = ?").run(levelId, col, row, id, runOf(scope));
  },
  removeToken(scope, id) {
    if (!inPlayScope(scope)) db.prepare("DELETE FROM map_placements WHERE id = ? AND world_id = ? AND campaign_id IS NULL").run(id, scope.worldId);
    else db.prepare("DELETE FROM run_tokens WHERE id = ? AND run_id = ?").run(id, runOf(scope));
  },
  setAllegiance(scope, id, allegiance) {
    if (!inPlayScope(scope)) db.prepare("UPDATE map_placements SET allegiance = ? WHERE id = ? AND world_id = ? AND campaign_id IS NULL").run(allegiance, id, scope.worldId);
    else db.prepare("UPDATE run_tokens SET allegiance = ? WHERE id = ? AND run_id = ?").run(allegiance, id, runOf(scope));
  },
};
