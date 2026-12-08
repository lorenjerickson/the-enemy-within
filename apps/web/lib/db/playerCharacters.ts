/**
 * Players' characters (P5b-7d-2b-2; docs/work-areas.md, "Characters"): each is its player's, an instance of a creature.
 * In a run it has a row in run_characters (state and the run's own values there, its containers in run_container_items).
 * Leaving folds what it gained back into the player's character, and the run's row stays as that run's record
 * (`departed`); joining again later, here or in another run, starts from what it has now (Loren, 2026-12-08).
 */
import type { CharacterId, CreatureId, UserId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { baseOf, ownValues, sheetValues } from "@/lib/db/runCharacters";
import { toParams } from "@/lib/db/creatures";
import type { Creature } from "@/lib/catalog";
import { knownRun } from "@/lib/db/worldsRepository";

export type PlayerCharacterId = number & { readonly __brand: "PlayerCharacterId" };

/** A new character of a player's: an instance of `creature` with its own values (in no run yet: the Tavern). */
export function createPlayerCharacter(player: UserId, creature: CreatureId, own: Record<string, unknown>): PlayerCharacterId {
  return Number(db.prepare("INSERT INTO player_characters (user_id, creature_id, own) VALUES (?, ?, ?)").run(player, creature, JSON.stringify(own)).lastInsertRowid) as PlayerCharacterId;
}

/** A player's new character from the sheet they filled in: what differs from its template is its own (their rank too). */
export function playerCharacterFromSheet(scope: RunScope, player: UserId, creature: CreatureId, sheet: Omit<Creature, "id">, rankId: number | null): PlayerCharacterId {
  const own = ownValues(sheetValues(toParams(sheet) as unknown as Record<string, unknown>), baseOf(scope, null, creature));
  return createPlayerCharacter(player, creature, rankId === null ? own : { ...own, rank_id: rankId });
}

/** The run a player's character is in now (undefined: the Tavern). */
export const runOf = (pc: PlayerCharacterId): number | undefined =>
  db.prepare<[number], { run: number }>("SELECT run_id AS run FROM run_characters WHERE player_character_id = ? AND departed = 0").get(pc)?.run;

/**
 * Brings a player's character into a run: its row there (the one it had, if it was here before), with its health and
 * containers as it has them now, played by its player. One run at a time. Returns its character id in the run.
 */
export function joinRun(scope: RunScope, pc: PlayerCharacterId): CharacterId {
  knownRun(scope);
  return db.transaction(() => {
    const p = db.prepare<[number], { user: number; creature: number; hp: number | null; max: number | null; temp: number | null }>(
      "SELECT user_id AS user, creature_id AS creature, hp, hp_max AS max, hp_temp AS temp FROM player_characters WHERE id = ?").get(pc);
    if (!p) throw new Error("No such character");
    const at = runOf(pc);
    if (at !== undefined) throw new Error(at === scope.runId ? "Already in this run" : "In another run: leave it first");
    db.prepare(`INSERT INTO run_characters (run_id, creature_id, player_character_id, player_id, in_party, hp, hp_max, hp_temp, own)
      VALUES (@run, @creature, @pc, @user, 1, @hp, @max, @temp, '{}')
      ON CONFLICT (run_id, player_character_id) DO UPDATE SET departed = 0, player_id = @user, in_party = 1, hp = @hp, hp_max = @max, hp_temp = @temp, own = '{}'`)
      .run({ run: scope.runId, creature: p.creature, pc, user: p.user, hp: p.hp, max: p.max, temp: p.temp });
    const id = db.prepare<[number, number], { id: number }>("SELECT id FROM run_characters WHERE run_id = ? AND player_character_id = ?").get(scope.runId, pc)!.id;
    db.prepare("DELETE FROM run_container_items WHERE run_id = ? AND character_id = ?").run(scope.runId, id); // a stale record's
    db.prepare(`INSERT INTO run_container_items (run_id, character_id, container_id, item_id, qty)
      SELECT ?, ?, container_id, item_id, qty FROM player_container_items WHERE player_character_id = ? ORDER BY id`).run(scope.runId, id, pc);
    return id as CharacterId;
  })();
}

/**
 * Takes a player's character out of a run: what it gained there (its own values, health, containers) becomes its
 * player's character's, and the run's row stays as the run's record. Returns the player's character.
 */
export function leaveRun(scope: RunScope, id: CharacterId): PlayerCharacterId {
  knownRun(scope);
  return db.transaction(() => {
    const r = db.prepare<[number, number], { pc: number | null; own: string; hp: number | null; max: number | null; temp: number | null }>(
      "SELECT player_character_id AS pc, own, hp, hp_max AS max, hp_temp AS temp FROM run_characters WHERE id = ? AND run_id = ? AND departed = 0").get(id, scope.runId);
    if (!r) throw new Error("Not a character in this run");
    if (r.pc === null) throw new Error("Only a player's character leaves a run");
    const had = JSON.parse(db.prepare<[number], { own: string }>("SELECT own FROM player_characters WHERE id = ?").get(r.pc)!.own);
    const own = JSON.stringify({ ...had, ...JSON.parse(r.own) }); // the run's values win (an image taken away stays away)
    db.prepare("UPDATE player_characters SET own = ?, hp = ?, hp_max = ?, hp_temp = ? WHERE id = ?").run(own, r.hp, r.max, r.temp, r.pc);
    db.prepare("DELETE FROM player_container_items WHERE player_character_id = ?").run(r.pc);
    db.prepare(`INSERT INTO player_container_items (player_character_id, container_id, item_id, qty)
      SELECT ?, container_id, item_id, qty FROM run_container_items WHERE run_id = ? AND character_id = ? ORDER BY id`).run(r.pc, scope.runId, id);
    db.prepare("UPDATE run_characters SET departed = 1, in_party = 0 WHERE id = ?").run(id);
    return r.pc as PlayerCharacterId;
  })();
}
