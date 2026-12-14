import { z } from "zod";
import { Origin, Revision } from "./base.ts";
import { EffectCopy, EquipSlot, ItemAction } from "./f2c.ts";

/**
 * F2d's contracts: a creature (the frozen app's stat block), in a world or one campaign. Like an item (F2c) it holds
 * its own copies of the effects it always has and of its actions. Its portrait, map tokens and equipped items are
 * references: links (D14a), given here as ids and resolved in the scope the creature is read in, so a campaign's
 * creature can equip the campaign's own items. Zod only.
 */

const Id = z.uuid();

export const CreatureType = z.enum(["humanoid", "beast", "aquatic", "elemental"]);
export type CreatureType = z.infer<typeof CreatureType>;

export const Attribute = z.enum(["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"]);
export type Attribute = z.infer<typeof Attribute>;

export const MovementType = z.enum(["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"]);
export type MovementType = z.infer<typeof MovementType>;

/** Distance over time, in its own units (0: can't move that way). */
export const Speed = z.object({ value: z.number().min(0).max(100000), dist: z.enum(["ft", "yd", "m", "mi", "km"]), per: z.enum(["s", "round", "min", "h"]) });
export type Speed = z.infer<typeof Speed>;

export const CreatureFields = z.object({
  name: z.string().trim().min(1).max(120),
  type: CreatureType,
  description: z.string().max(4000),
  /** Metres; sizes side-on tokens. */
  height: z.number().min(0.05).max(50),
  /** Dice rolled for its starting health. */
  health: z.string().trim().min(1).max(20),
  attributes: z.record(Attribute, z.number().int().min(1).max(20)),
  movement: z.record(MovementType, Speed),
  /** Media assets (images) of the world's (G6), or none: the portrait, and the tokens seen from above and side-on. */
  image: Id.nullable(),
  tokenOverhead: Id.nullable(),
  tokenSide: Id.nullable(),
  /** The slots it has, each holding an item of the scope's (one that fits the slot), or nothing. */
  equipment: z.partialRecord(EquipSlot, Id.nullable()),
  /** Effects it always has: its own copies. */
  effects: z.array(EffectCopy).max(20),
  actions: z.array(ItemAction).max(20),
  /** F3c: a world creature players can start their character as (absent: not). */
  playable: z.boolean().optional(),
});
export type CreatureFields = z.infer<typeof CreatureFields>;

/** A creature as the API answers it: `origin` says whose it is in a campaign; `card` what it is, in one line. */
export const Creature = z.object({ id: Id, fields: CreatureFields, revision: Revision, origin: Origin, card: z.string() });
export type Creature = z.infer<typeof Creature>;

export const CreateCreature = z.object({ fields: CreatureFields });
export type CreateCreature = z.infer<typeof CreateCreature>;

export const ChangeCreature = z.object({ fields: CreatureFields.partial() });
export type ChangeCreature = z.infer<typeof ChangeCreature>;

const still = { value: 0, dist: "ft", per: "s" } as const;
/** A new creature's fields before anything is written (and what a creature's missing fields read as). */
export const NEW_CREATURE: CreatureFields = {
  name: "", type: "humanoid", description: "", height: 1.8, health: "1d8",
  attributes: { might: 10, intellect: 10, wisdom: 10, charisma: 10, fortitude: 10, sanity: 10, agility: 10 },
  movement: { walking: { value: 5, dist: "ft", per: "s" }, running: { value: 10, dist: "ft", per: "s" }, swimming: still, climbing: still, crawling: still, jumping: still, flying: still },
  image: null, tokenOverhead: null, tokenSide: null, equipment: {}, effects: [], actions: [],
};
