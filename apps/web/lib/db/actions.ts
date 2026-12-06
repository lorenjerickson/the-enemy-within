/**
 * Actions as stored (the actions table, its snake_case columns read as the domain's fields; one owner column per
 * grantor). The app reaches them through services.actions (the ratchet bars app/ from this file).
 */
import { db } from "@/lib/db/connection";
import { from, runPin, type Pin } from "@/lib/db/versions";
import { ownerOf, type Action, type ActionOwner, type ActionOwnerColumn } from "@/lib/catalog";

type ActionFields = Omit<Action, "id" | ActionOwnerColumn>;

type ActionRow = Omit<Action, "boosts" | "rollGrants" | "effects" | "split" | "saveHalf" | "areaLasts"> & { boosts: string; rollGrants: string; effects: string; split: number; saveHalf: number; areaLasts: number }; // the table keeps snake_case columns (aliased)

const ACTION_COLUMNS =
  "id, rank_id, item_id, creature_id, name, description, roll, attack, damage, damage_type AS damageType, radius, split, boosts, roll_grants AS rollGrants, duration_amount AS durationAmount, duration_unit AS durationUnit, seconds, range_ft AS rangeFt, area_shape AS areaShape, area_ft AS areaFt, save_dc AS saveDc, save_attr AS saveAttr, save_half AS saveHalf, area_lasts AS areaLasts, area_at AS areaAt, area_fires AS areaFires, targets, target_who AS targetWho, target_count AS targetCount, target_n AS targetN, effects, kind";

/** A grantor's actions: as play sees them unless told where (a rank's: as they are now, until ranks are versioned). */
export function listActions(owner: ActionOwner, at: Pin = runPin()): Action[] {
  const [column, id] = ownerOf(owner);
  return db
    .prepare<[number], ActionRow>(`SELECT ${ACTION_COLUMNS} FROM ${column === "rank_id" ? "actions" : from("actions", at)} AS actions WHERE ${column} = ? ORDER BY name`)
    .all(id)
    .map((r) => ({ ...r, boosts: JSON.parse(r.boosts), rollGrants: JSON.parse(r.rollGrants), effects: JSON.parse(r.effects), split: !!r.split, saveHalf: !!r.saveHalf, areaLasts: !!r.areaLasts })); // the table keeps 1 / 0
}

/** Inserts when id is null, otherwise updates. */
export function saveAction(id: number | null, owner: ActionOwner, a: ActionFields): void {
  const params = { ...a, kind: a.kind ?? "action", areaAt: a.areaAt ?? "", areaFires: a.areaFires ?? "end", boosts: JSON.stringify(a.boosts), rollGrants: JSON.stringify(a.rollGrants), effects: JSON.stringify(a.effects), split: a.split ? 1 : 0, saveHalf: a.saveHalf ? 1 : 0, areaLasts: a.areaLasts ? 1 : 0 };
  if (id === null) {
    db.prepare<Omit<ActionRow, "id">>(
      `INSERT INTO actions (rank_id, item_id, creature_id, name, description, roll, attack, damage, damage_type, radius, split,
         boosts, roll_grants, duration_amount, duration_unit, seconds, range_ft, area_shape, area_ft, save_dc, save_attr, save_half, area_lasts, area_at, area_fires, targets, target_who, target_count, target_n, effects, kind)
       VALUES (@rank_id, @item_id, @creature_id, @name, @description, @roll, @attack, @damage, @damageType, @radius, @split,
         @boosts, @rollGrants, @durationAmount, @durationUnit, @seconds, @rangeFt, @areaShape, @areaFt, @saveDc, @saveAttr, @saveHalf, @areaLasts, @areaAt, @areaFires, @targets, @targetWho, @targetCount, @targetN, @effects, @kind)`
    ).run({ rank_id: null, item_id: null, creature_id: null, ...owner, ...params });
  } else {
    db.prepare<Omit<ActionRow, ActionOwnerColumn>>(
      `UPDATE actions SET name = @name, description = @description, roll = @roll, attack = @attack,
         damage = @damage, damage_type = @damageType, radius = @radius, split = @split,
         boosts = @boosts, roll_grants = @rollGrants, duration_amount = @durationAmount, duration_unit = @durationUnit,
         seconds = @seconds, range_ft = @rangeFt, area_shape = @areaShape, area_ft = @areaFt, save_dc = @saveDc,
         save_attr = @saveAttr, save_half = @saveHalf, area_lasts = @areaLasts, area_at = @areaAt, area_fires = @areaFires, targets = @targets, target_who = @targetWho, target_count = @targetCount, target_n = @targetN, effects = @effects, kind = @kind WHERE id = @id`
    ).run({ ...params, id });
  }
}

export function removeAction(id: number): void {
  db.prepare<[number]>("DELETE FROM actions WHERE id = ?").run(id);
}
