/**
 * Tokens in SQLite (productization Phase 2, P2-6b-3): `map_tokens`, named and drawn from the creature or character
 * each one is.
 */
import "@/lib/db/runCharacters"; // run_character_sheets
import type { LevelId, TokenId } from "@tew/domain";
import type { MapToken, TokenRepository } from "@tew/services/tokens";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { inPlay } from "@/lib/db/versions";

const SELECT = () => `SELECT t.id, t.level_id AS levelId, t.creature_id AS creatureId, t.character_id AS characterId, COALESCE(ch.name, cr.name) AS name,
    COALESCE(ch.image, cr.image) AS image, t.col, t.row, t.hp, CASE WHEN t.character_id IS NULL THEN t.hp ELSE ch.hp END AS currentHealth,
    CASE WHEN t.character_id IS NULL THEN cr.token_overhead ELSE ch.token_overhead END AS tokenOverhead,
    CASE WHEN t.character_id IS NULL THEN cr.token_side ELSE ch.token_side END AS tokenSide,
    CASE WHEN t.character_id IS NULL THEN cr.height ELSE ch.height END AS height, t.allegiance,
    (SELECT u.name FROM users u WHERE u.id = ch.player_id) AS playerName
  FROM map_tokens t LEFT JOIN ${inPlay("creatures")} cr ON cr.id = t.creature_id LEFT JOIN run_character_sheets ch ON ch.id = t.character_id`; // the run's creatures (its pin)

export const sqliteTokens: TokenRepository = {
  tokens(scope, levelId) { assertSingle(scope); return db.prepare<[number], MapToken>(`${SELECT()} WHERE t.level_id = ? ORDER BY t.id`).all(levelId); },
  token(scope, id) { assertSingle(scope); return db.prepare<[number], MapToken>(`${SELECT()} WHERE t.id = ?`).get(id); },
  addToken(scope, levelId, who, col, row) {
    assertSingle(scope);
    const [creature, character] = "creatureId" in who ? [who.creatureId, null] : [null, who.characterId];
    return Number(db.prepare("INSERT INTO map_tokens (level_id, creature_id, character_id, col, row) VALUES (?, ?, ?, ?, ?)").run(levelId, creature, character, col, row).lastInsertRowid) as TokenId;
  },
  moveToken(scope, id, levelId: LevelId, col, row) { assertSingle(scope); db.prepare("UPDATE map_tokens SET level_id = ?, col = ?, row = ? WHERE id = ?").run(levelId, col, row, id); },
  removeToken(scope, id) { assertSingle(scope); db.prepare("DELETE FROM map_tokens WHERE id = ?").run(id); },
  setAllegiance(scope, id, allegiance) { assertSingle(scope); db.prepare("UPDATE map_tokens SET allegiance = ? WHERE id = ?").run(allegiance, id); },
};
