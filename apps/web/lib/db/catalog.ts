import type { EquipSlot } from "@/lib/itemTypes";
// The catalogue's types are the engine's (packages/engine/src/catalog.ts): its rules work with them.
import type { Creature, Item } from "@tew/engine/catalog";
import type { Character, ContainerStack } from "@/lib/catalog";
import { db } from "@/lib/db/connection";
import { parseCreature, toParams, type CreatureRow } from "@/lib/db/creatures";
import { getItem } from "@/lib/db/items";
import { fillStacks } from "@/lib/containers";


const CHARACTER_SELECT = `SELECT c.id, c.started_from AS startedFrom, k.name AS startedFromName, c.name, c.description, c.image,
  c.token_overhead AS tokenOverhead, c.token_side AS tokenSide, c.height, c.type,
  c.attributes, c.equipment, c.health, c.movement FROM characters c LEFT JOIN creatures k ON k.id = c.started_from`;

type CharacterRow = CreatureRow & { startedFrom: number | null; startedFromName: string | null };

export function listCharacters(): Character[] {
  return db.prepare<[], CharacterRow>(`${CHARACTER_SELECT} ORDER BY c.name`).all().map((r) => ({ ...r, ...parseCreature(r) }));
}

export function getCharacter(id: number): Character | undefined {
  const row = db.prepare<[number], CharacterRow>(`${CHARACTER_SELECT} WHERE c.id = ?`).get(id);
  return row && { ...row, ...parseCreature(row) };
}

/** Inserts (based on creatureId) when id is null, otherwise updates. Returns the id. */
export function saveCharacter(id: number | null, startedFrom: number | null, c: Omit<Creature, "id">): number {
  const params = toParams(c);
  if (id === null) {
    return Number(
      db.prepare<Omit<CreatureRow, "id"> & { started_from: number | null }>(
        `INSERT INTO characters (started_from, name, description, image, token_overhead, token_side, height, type, attributes, equipment, health, movement)
         VALUES (@started_from, @name, @description, @image, @tokenOverhead, @tokenSide, @height, @type, @attributes, @equipment, @health, @movement)`
      ).run({ ...params, started_from: startedFrom }).lastInsertRowid
    );
  } else {
    db.prepare<CreatureRow>(
      `UPDATE characters SET name = @name, description = @description, image = @image, token_overhead = @tokenOverhead,
         token_side = @tokenSide, height = @height, type = @type,
         attributes = @attributes, equipment = @equipment, health = @health, movement = @movement WHERE id = @id`
    ).run({ ...params, id });
    return id;
  }
}

/** A character's rank (a row of `professions`), or null. */
export function getCharacterRank(characterId: number): number | null {
  return db.prepare<[number], { rank_id: number | null }>("SELECT rank_id FROM characters WHERE id = ?").get(characterId)?.rank_id ?? null;
}


export function setCharacterRank(characterId: number, rankId: number | null): void {
  db.prepare<[number | null, number]>("UPDATE characters SET rank_id = ? WHERE id = ?").run(rankId, characterId);
}

/** Characters at a rank. */
export const charactersAtRank = (rankId: number) => db.prepare<[number], { id: number; name: string }>("SELECT id, name FROM characters WHERE rank_id = ? ORDER BY name").all(rankId);



/** Equipped containers and their contents: one entry per container worn (a container item with a capacity). */
export function characterContainers(characterId: number): { slot: EquipSlot; container: Item; stacks: ContainerStack[] }[] {
  const c = getCharacter(characterId);
  if (!c) return [];
  const rows = db.prepare<[number], { id: number; container_id: number; item_id: number; qty: number }>("SELECT id, container_id, item_id, qty FROM container_items WHERE character_id = ? ORDER BY id").all(characterId);
  return (Object.entries(c.equipment ?? {}) as [EquipSlot, number | null][]).flatMap(([slot, id]) => {
    const container = id ? getItem(id) : undefined;
    if (!container || !container.capacity) return [];
    const stacks = rows.filter((r) => r.container_id === container.id).flatMap((r) => {
      const item = getItem(r.item_id);
      return item ? [{ id: r.id, item, qty: r.qty }] : [];
    });
    return [{ slot, container, stacks }];
  });
}

/** Puts items in a container: onto a stack of the same item with room first, then into free slots. Returns how many didn't fit. */
export function addToContainer(characterId: number, containerId: number, itemId: number, qty: number): number {
  const container = getItem(containerId), item = getItem(itemId);
  if (!container?.capacity || !item || item.id === containerId) return qty;
  const max = Math.max(1, item.maxStack ?? 1);
  return db.transaction(() => {
    const stacks = db.prepare<[number, number], { id: number; item_id: number; qty: number }>("SELECT id, item_id, qty FROM container_items WHERE character_id = ? AND container_id = ?").all(characterId, containerId);
    const fill = fillStacks(stacks, itemId, qty, max, container.capacity!);
    for (const t of fill.topUps) db.prepare("UPDATE container_items SET qty = qty + ? WHERE id = ?").run(t.put, t.id);
    for (const put of fill.newStacks) db.prepare("INSERT INTO container_items (character_id, container_id, item_id, qty) VALUES (?, ?, ?, ?)").run(characterId, containerId, itemId, put);
    return fill.left;
  })();
}

/** Takes up to `qty` off a stack (the stack goes when it's empty). */
export function takeFromStack(stackId: number, qty = 1): void {
  db.transaction(() => {
    db.prepare("UPDATE container_items SET qty = qty - ? WHERE id = ?").run(qty, stackId);
    db.prepare("DELETE FROM container_items WHERE id = ? AND qty <= 0").run(stackId);
  })();
}

/** Takes one of an item out of whichever of their worn containers has it; the container it came from, or null. */
export function takeCarried(characterId: number, itemId: number): number | null {
  for (const c of characterContainers(characterId)) {
    const s = c.stacks.find((x) => x.item.id === itemId);
    if (s) {
      takeFromStack(s.id);
      return c.container.id;
    }
  }
  return null;
}
