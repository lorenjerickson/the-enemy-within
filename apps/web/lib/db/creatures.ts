/**
 * The creature catalogue as stored (the creature_kinds table, its snake_case columns read as the domain's fields).
 * The app reaches it through services.creatures (the ratchet bars app/ from this file); characters, made from
 * creatures, stay in lib/db/catalog.ts for the characters area.
 */
import { db } from "@/lib/db/connection";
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

export function listCreatures(): Creature[] {
  return db.prepare<[], CreatureRow>(`SELECT ${CREATURE_KIND_COLUMNS} FROM creature_kinds ORDER BY name`).all().map(parseCreature);
}

export function getCreature(id: number): Creature | undefined {
  const row = db.prepare<[number], CreatureRow>(`SELECT ${CREATURE_KIND_COLUMNS} FROM creature_kinds WHERE id = ?`).get(id);
  return row && parseCreature(row);
}

export const toParams = (c: Omit<Creature, "id">) => ({
  ...c,
  attributes: JSON.stringify(c.attributes),
  equipment: JSON.stringify(c.equipment),
  movement: JSON.stringify(c.movement),
});

/** Inserts when id is null, otherwise updates. */
export function saveCreature(id: number | null, c: Omit<Creature, "id">): void {
  const params = toParams(c);
  if (id === null) {
    db.prepare<Omit<CreatureRow, "id">>(
      `INSERT INTO creature_kinds (name, description, image, token_overhead, token_side, height, type, attributes, equipment, health, movement)
       VALUES (@name, @description, @image, @tokenOverhead, @tokenSide, @height, @type, @attributes, @equipment, @health, @movement)`
    ).run(params);
  } else {
    db.prepare<CreatureRow>(
      `UPDATE creature_kinds SET name = @name, description = @description, image = @image, token_overhead = @tokenOverhead,
         token_side = @tokenSide, height = @height, type = @type,
         attributes = @attributes, equipment = @equipment, health = @health, movement = @movement WHERE id = @id`
    ).run({ ...params, id });
  }
}
