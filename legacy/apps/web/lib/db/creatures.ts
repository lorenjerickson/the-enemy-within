/**
 * The creature catalogue as stored (the creatures table, its snake_case columns read as the domain's fields).
 * The app reaches it through services.creatures (the ratchet bars app/ from this file); characters, made from
 * creatures, stay in lib/db/catalog.ts for the characters area.
 */
import { db } from "@/lib/db/connection";
import { SEEN, seenBy } from "@/lib/db/campaignRows";
import { byId, from, runPin, type Pin } from "@/lib/db/versions";
import type { Creature } from "@tew/engine/catalog";
import { MOVEMENT_TYPES, type Movement } from "@/lib/creatureTypes";
import { asSpeed } from "@/lib/speed";

export type CreatureRow = Omit<Creature, "attributes" | "equipment" | "movement"> & {
  attributes: string;
  equipment: string;
  movement: string;
};

const CREATURE_KIND_COLUMNS = "id, name, description, image, token_overhead AS tokenOverhead, token_side AS tokenSide, height, type, attributes, equipment, health, movement";

export const parseCreature = (row: CreatureRow): Creature => ({
  ...row,
  attributes: JSON.parse(row.attributes),
  equipment: JSON.parse(row.equipment),
  movement: movementOf(JSON.parse(row.movement)),
});

/** Stored movement as speeds (an old plain number: feet per round). */
export const movementOf = (raw: Record<string, unknown>): Movement => Object.fromEntries(MOVEMENT_TYPES.map((m) => [m, asSpeed(raw?.[m] ?? 0)])) as Movement;

/** A world's bestiary (at a pinned version, in a campaign or run), and in a campaign its own too. */
export function listCreatures(at: Pin): Creature[] {
  return db.prepare<[number, number], CreatureRow>(`SELECT ${CREATURE_KIND_COLUMNS} FROM ${from("creatures", at)} AS creatures WHERE world_id = ? AND ${SEEN} ORDER BY name`).all(at.worldId, seenBy(at.campaignId)).map(parseCreature);
}

/** One creature: as play sees it unless told where; one it doesn't have, as it is now. */
export function getCreature(id: number, at: Pin = runPin()): Creature | undefined {
  const row = db.prepare<[number], CreatureRow>(`SELECT ${CREATURE_KIND_COLUMNS} FROM ${byId("creatures", at)} AS creatures WHERE id = ?`).get(id);
  return row && parseCreature(row);
}

export const toParams = (c: Omit<Creature, "id">) => ({
  ...c,
  attributes: JSON.stringify(c.attributes),
  equipment: JSON.stringify(c.equipment),
  movement: JSON.stringify(c.movement),
});

/** Inserts when id is null, otherwise updates. */
export function saveCreature(id: number | null, c: Omit<Creature, "id">, worldId = 1, campaignId?: number): void {
  const params = toParams(c);
  if (id === null) {
    db.prepare<Omit<CreatureRow, "id"> & { worldId: number; campaignId: number | null }>(
      `INSERT INTO creatures (name, description, image, token_overhead, token_side, height, type, attributes, equipment, health, movement, world_id, campaign_id)
         VALUES (@name, @description, @image, @tokenOverhead, @tokenSide, @height, @type, @attributes, @equipment, @health, @movement, @worldId, @campaignId)`
    ).run({ ...params, worldId, campaignId: campaignId ?? null });
  } else {
    db.prepare<CreatureRow>(
      `UPDATE creatures SET name = @name, description = @description, image = @image, token_overhead = @tokenOverhead,
         token_side = @tokenSide, height = @height, type = @type,
         attributes = @attributes, equipment = @equipment, health = @health, movement = @movement WHERE id = @id`
    ).run({ ...params, id });
  }
}
