import type { EquipSlot } from "@/lib/itemTypes";
// The catalogue's types are the engine's (packages/engine/src/catalog.ts): its rules work with them.
import type { CreatureKind, Equipment, Item } from "@tew/engine/catalog";
export type { CreatureKind, Equipment, Item } from "@tew/engine/catalog";
import { db } from "@/lib/db/connection";
import { parseCreatureKind, toParams, type CreatureKindRow } from "@/lib/db/creatureKinds";
import { getItem } from "@/lib/db/items";
import { fillStacks } from "@/lib/containers";
import type { Attribute } from "@/lib/attributes";
import type { ModifierTarget } from "@/lib/modifiers";
import type { RollMode, DamageType, Boost, RollGrant, DurationUnit } from "@/lib/actions";
import type { AreaShape } from "@/lib/aoe";
import type { Effect } from "@tew/engine/effects";
import type { TargetWho, TargetCount } from "@/lib/sides";

/** A single-instance creature, copied from a creature template. */
export type Character = CreatureKind & { started_from: number | null; started_from_name: string | null };

const CHARACTER_SELECT = `SELECT c.id, c.started_from, k.name AS started_from_name, c.name, c.description, c.image,
  c.token_overhead AS tokenOverhead, c.token_side AS tokenSide, c.height, c.type,
  c.attributes, c.equipment, c.health, c.movement FROM characters c LEFT JOIN creature_kinds k ON k.id = c.started_from`;

type CharacterRow = CreatureKindRow & { started_from: number | null; started_from_name: string | null };

export function listCharacters(): Character[] {
  return db.prepare<[], CharacterRow>(`${CHARACTER_SELECT} ORDER BY c.name`).all().map((r) => ({ ...r, ...parseCreatureKind(r) }));
}

export function getCharacter(id: number): Character | undefined {
  const row = db.prepare<[number], CharacterRow>(`${CHARACTER_SELECT} WHERE c.id = ?`).get(id);
  return row && { ...row, ...parseCreatureKind(row) };
}

/** Inserts (based on creatureId) when id is null, otherwise updates. Returns the id. */
export function saveCharacter(id: number | null, startedFrom: number | null, c: Omit<CreatureKind, "id">): number {
  const params = toParams(c);
  if (id === null) {
    return Number(
      db.prepare<Omit<CreatureKindRow, "id"> & { started_from: number | null }>(
        `INSERT INTO characters (started_from, name, description, image, token_overhead, token_side, height, type, attributes, equipment, health, movement)
         VALUES (@started_from, @name, @description, @image, @tokenOverhead, @tokenSide, @height, @type, @attributes, @equipment, @health, @movement)`
      ).run({ ...params, started_from: startedFrom }).lastInsertRowid
    );
  } else {
    db.prepare<CreatureKindRow>(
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

/**
 * A profession (Law Enforcement, Military): a progression of ranks. Its ranks are the rows of `professions` (Beat
 * Cop → Detective → Private Eye); `Profession` below is one rank.
 */
export interface Profession {
  id: number;
  name: string;
  description: string;
}

/** A rank within a profession. */
export interface Rank {
  id: number;
  name: string;
  description: string;
  professionId: number | null; // its profession (Profession)
}

/** Characters at a rank. */
export const charactersAtRank = (rankId: number) => db.prepare<[number], { id: number; name: string }>("SELECT id, name FROM characters WHERE rank_id = ? ORDER BY name").all(rankId);

export interface RankModifier {
  id: number;
  rank_id: number;
  target: ModifierTarget;
  value: string;
}

export type ActionOwnerColumn = "rank_id" | "item_id" | "creature_kind_id";

/** Who grants an action: exactly one of { rank_id }, { item_id } or { creature_kind_id }. */
export type ActionOwner = { [K in ActionOwnerColumn]: Record<K, number> }[ActionOwnerColumn];

export const ownerOf = (owner: ActionOwner) => Object.entries(owner)[0] as [ActionOwnerColumn, number];

/** A declared intent granted by a profession, item or creature, with its own roll bonuses/penalties. */
export interface Action extends Record<ActionOwnerColumn, number | null> {
  id: number;
  name: string;
  description: string;
  roll: RollMode;
  attack: string | null;
  damage: string | null;
  damageType: DamageType | "";
  radius: number;
  split: boolean;
  boosts: Boost[];
  rollGrants: RollGrant[];
  durationAmount: number;
  durationUnit: DurationUnit;
  seconds: number; // time it takes in a combat round
  rangeFt: number; // how far away its target may be (5 = within reach)
  areaShape: AreaShape | ""; // an area attack (everyone caught rolls a save); '' = single target
  areaFt: number;
  saveDc: number;
  saveAttr: Attribute;
  saveHalf: boolean;
  areaLasts: boolean; // the area stays on the map for the action's duration
  areaAt?: "" | "self"; // a circle: aimed at a spot within range (''), or where its user stands
  areaFires: string; // when a lasting area catches someone: "enter", "start", "end", comma-separated
  targetWho: TargetWho; // only friendlies / enemies ("" = anyone)
  targetCount: TargetCount; // one, exactly N, up to N, or all
  targetN: number;
  targets: ActionTargets; // who it can be used on ('' = worked out: damage or effects on a target → others, else self)
  effects: { id: number; on: "self" | "target"; copy?: Effect }[]; // catalog effects it puts on its user / its target (on a hit, or a failed save); the column kept its old name
  kind?: "action" | "bonus" | "reaction" | "free"; // a reaction is planned as the round's reaction and only affects its user: it readies effects whose triggers do the reacting
}

/** Who an action can be used on: only its user, anyone but its user, or either; '' = worked out from what it does. */
export type ActionTargets = "" | "self" | "others" | "anyone";

export const ACTION_TARGETS = ["", "self", "others", "anyone"] as const;

export interface ContainerStack {
  id: number;
  item: Item;
  qty: number;
}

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
