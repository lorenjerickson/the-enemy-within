/**
 * The characters service's SQLite repository (productization Phase 2, P2-6a): characters with their player, rank, tags
 * and health, whether each is in the party, and the stacks in their containers. One world and one campaign until
 * Phase 5, so "in the party" is a column on the character.
 */
import type { CharacterId, CreatureId, ItemId, RankId, UserId } from "@tew/domain";
import type { CampaignCharacter, CharacterRepository, Stack } from "@tew/services/characters";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { parseCreature, toParams, type CreatureRow } from "@/lib/db/creatures";
import { inPlay } from "@/lib/db/versions";

type Row = CreatureRow & {
  startedFrom: number | null; startedFromName: string | null; playerId: number | null; rankId: number | null; tags: string;
  hp: number | null; hpMax: number | null; hpTemp: number | null; inParty: number;
};
const SELECT = () => `SELECT c.id, c.started_from AS startedFrom, k.name AS startedFromName, c.name, c.description, c.image,
  c.token_overhead AS tokenOverhead, c.token_side AS tokenSide, c.height, c.type, c.attributes, c.equipment, c.health, c.movement,
  c.player_id AS playerId, c.rank_id AS rankId, c.tags, c.hp, c.hp_max AS hpMax, c.hp_temp AS hpTemp, c.in_party AS inParty
  FROM characters c LEFT JOIN ${inPlay("creatures")} k ON k.id = c.started_from`;
/** Health as stored: none until rolled (an older row with only `hp` keeps it, as current and maximum). */
const healthOf = (r: Row) => (r.hp === null && r.hpMax === null ? null : { current: r.hp ?? r.hpMax!, maximum: r.hpMax ?? r.hp!, temporary: r.hpTemp ?? 0 });
const asCharacter = (r: Row, worldId: number): CampaignCharacter => {
  const { hp: _h, hpMax: _m, hpTemp: _t, ...rest } = r;
  return {
    ...rest, ...parseCreature(r), id: r.id as CharacterId, worldId: worldId, startedFrom: r.startedFrom as CreatureId | null,
    playerId: r.playerId as UserId | null, rankId: r.rankId as RankId | null, tags: JSON.parse(r.tags), currentHealth: healthOf(r), inParty: r.inParty === 1,
  } as CampaignCharacter; // the engine's creature fields (plain item ids) under the domain's branded ones
};

export const sqliteCharacters: CharacterRepository = {
  characters(scope) { assertSingle(scope); return db.prepare<[], Row>(`${SELECT()} ORDER BY c.name`).all().map((r) => asCharacter(r, scope.worldId)); },
  character(scope, id) { assertSingle(scope); const r = db.prepare<[number], Row>(`${SELECT()} WHERE c.id = ?`).get(id); return r ? asCharacter(r, scope.worldId) : undefined; },
  saveCharacter(scope, id, startedFrom, c) {
    assertSingle(scope);
    const { startedFrom: _s, ...sheet } = c;
    const params = toParams(sheet);
    if (id === null)
      return Number(db.prepare(`INSERT INTO characters (started_from, name, description, image, token_overhead, token_side, height, type, attributes, equipment, health, movement)
        VALUES (@startedFrom, @name, @description, @image, @tokenOverhead, @tokenSide, @height, @type, @attributes, @equipment, @health, @movement)`).run({ ...params, startedFrom }).lastInsertRowid) as CharacterId;
    db.prepare(`UPDATE characters SET name = @name, description = @description, image = @image, token_overhead = @tokenOverhead, token_side = @tokenSide,
      height = @height, type = @type, attributes = @attributes, equipment = @equipment, health = @health, movement = @movement WHERE id = @id`).run({ ...params, id });
    return id;
  },
  removeCharacter(scope, id) { assertSingle(scope); db.prepare<[number]>("DELETE FROM characters WHERE id = ?").run(id); },
  setPlayer(scope, id, playerId) { assertSingle(scope); db.prepare("UPDATE characters SET player_id = ? WHERE id = ?").run(playerId, id); },
  setRank(scope, id, rankId) { assertSingle(scope); db.prepare("UPDATE characters SET rank_id = ? WHERE id = ?").run(rankId, id); },
  setInParty(scope, id, inParty) { assertSingle(scope); db.prepare("UPDATE characters SET in_party = ? WHERE id = ?").run(inParty ? 1 : 0, id); },
  saveHealth(scope, id, h) { assertSingle(scope); db.prepare("UPDATE characters SET hp = ?, hp_max = ?, hp_temp = ? WHERE id = ?").run(h.current, h.maximum, h.temporary, id); },
  saveScriptState(scope, id, st) { assertSingle(scope); db.prepare("UPDATE characters SET attributes = ?, tags = ? WHERE id = ?").run(JSON.stringify(st.attributes), JSON.stringify(st.tags), id); },
  stacks(scope, characterId) {
    assertSingle(scope);
    return db.prepare<[number], Stack>("SELECT id, container_id AS containerId, item_id AS itemId, qty FROM container_items WHERE character_id = ? ORDER BY id").all(characterId)
      .map((s) => ({ ...s, containerId: s.containerId as ItemId, itemId: s.itemId as ItemId }));
  },
  addStack(scope, characterId, containerId, itemId, qty) {
    assertSingle(scope);
    return Number(db.prepare("INSERT INTO container_items (character_id, container_id, item_id, qty) VALUES (?, ?, ?, ?)").run(characterId, containerId, itemId, qty).lastInsertRowid);
  },
  addToStack(scope, id, qty) { assertSingle(scope); db.prepare("UPDATE container_items SET qty = qty + ? WHERE id = ?").run(qty, id); },
  takeFromStack(scope, id, qty) {
    assertSingle(scope);
    db.transaction(() => {
      db.prepare("UPDATE container_items SET qty = qty - ? WHERE id = ?").run(qty, id);
      db.prepare("DELETE FROM container_items WHERE id = ? AND qty <= 0").run(id);
    })();
  },
};
