import { z } from "zod";
import { ActionId, CreatureKindId, EffectId, ItemId, ProfessionId, RankId } from "./ids.ts";
import { Effect } from "./effects.ts";
import { AreaShape, Attribute, Attributes, Boost, DamageType, DurationUnit, Movement, RollGrant, RollMode, TargetCount, TargetWho, ModifierTarget } from "./basics.ts";

/** A world's catalogue: items, creatures and the actions they (and professions) grant. */

export const ItemType = z.enum(["consumable", "armor", "weapon", "ingredient", "tool", "utility", "container"]);
export type ItemType = z.infer<typeof ItemType>;
export const Rarity = z.enum(["unique", "legendary", "epic", "fine", "common", "ramshackle"]);
export type Rarity = z.infer<typeof Rarity>;
export const EquipSlot = z.enum(["head", "neck", "shoulders", "back", "chest", "arms", "hands", "off hand", "main hand", "legs", "feet", "waist", "finger", "container"]);
export type EquipSlot = z.infer<typeof EquipSlot>;

/** Dice ("2d6", "d8-1", "3d4+2") or a plain number. */
const Dice = z.string();

export const Item = z.object({
  id: ItemId,
  name: z.string(),
  description: z.string(),
  image: z.string().nullable(),
  type: ItemType,
  weight: z.number(), // kg
  value: z.number(),
  rarity: Rarity,
  durability: z.number(), // 1–100
  defense: Dice.nullable(), // armour only
  damage: Dice.nullable(), // weapons only
  attack: z.string().nullable(), // to-hit modifier (dice or flat), weapons only
  maxStack: z.number().nullable(), // consumables only; 1 = not stackable
  capacity: z.number().nullable(), // containers only: item slots (a stack fills one)
  slots: z.array(EquipSlot), // where it can be equipped; none = not equippable
  rangeFt: z.number(), // weapons: effective range (5 = melee reach)
  hands: z.union([z.literal(0), z.literal(1), z.literal(2)]), // held in one hand, both, or not held
});
export type Item = z.infer<typeof Item>;

/** Equipment: each enabled slot holds an item, or nothing. */
export const Equipment = z.partialRecord(EquipSlot, ItemId.nullable());
export type Equipment = z.infer<typeof Equipment>;

export const CreatureType = z.enum(["humanoid", "beast", "aquatic", "elemental"]);
export type CreatureType = z.infer<typeof CreatureType>;

/** A stat block in the world's catalogue ("Rat", "Cultist"): what any creature of that kind is like (docs/domain-language.md). */
export const CreatureKind = z.object({
  id: CreatureKindId,
  name: z.string(),
  description: z.string(),
  image: z.string().nullable(), // portrait: an artistic rendering, not a token
  tokenOverhead: z.string().nullable(), // map token seen from above
  tokenSide: z.string().nullable(), // map token seen side-on (portrait maps)
  height: z.number(), // metres; sizes side-on tokens
  type: CreatureType,
  attributes: Attributes,
  equipment: Equipment,
  health: Dice, // rolled for its starting health
  movement: Movement,
});
export type CreatureKind = z.infer<typeof CreatureKind>;

/**
 * A profession: a progression of ranks a character can follow (Law Enforcement: Beat Cop → Detective → Private Eye).
 * (The database calls professions profession_groups, and ranks professions: docs/domain-language.md.)
 */
export const Profession = z.object({ id: ProfessionId, name: z.string(), description: z.string() });
export type Profession = z.infer<typeof Profession>;

/**
 * A rank: one step in a profession (Detective). Ranks lead on to further ranks (advancements); a rank grants
 * modifiers, starting items and actions; a character holds one rank.
 */
export const Rank = z.object({ id: RankId, professionId: ProfessionId.nullable(), name: z.string(), description: z.string() });
export type Rank = z.infer<typeof Rank>;

/** What a rank adds while held: a target (an attribute, a skill, health…) and a signed number or dice ("+1", "1d4"). */
export const RankModifier = z.object({ id: z.number().int().positive(), rankId: RankId, target: ModifierTarget, value: z.string() });
export type RankModifier = z.infer<typeof RankModifier>;

/** Who grants an action: exactly one rank, item or creature kind. */
export const ActionGrantor = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("rank"), id: RankId }),
  z.object({ kind: z.literal("item"), id: ItemId }),
  z.object({ kind: z.literal("creatureKind"), id: CreatureKindId }),
]);
export type ActionGrantor = z.infer<typeof ActionGrantor>;

/** Who an action can be used on: only its user, anyone but its user, or either; "" = worked out from what it does. */
export const ActionTargets = z.enum(["", "self", "others", "anyone"]);
export type ActionTargets = z.infer<typeof ActionTargets>;

/** A declared intent (Aimed shot, Bite, Healing draught): its roll, damage, area, targeting and the effects it puts on. */
export const Action = z.object({
  id: ActionId,
  grantedBy: ActionGrantor,
  name: z.string(),
  description: z.string(),
  roll: RollMode,
  attack: z.string().nullable(),
  damage: Dice.nullable(),
  damageType: z.union([DamageType, z.literal("")]),
  radius: z.number(),
  split: z.boolean(),
  boosts: z.array(Boost),
  rollGrants: z.array(RollGrant),
  durationAmount: z.number(),
  durationUnit: DurationUnit,
  seconds: z.number(), // time it takes in a round
  rangeFt: z.number(), // how far away its target may be (5 = within reach)
  areaShape: z.union([AreaShape, z.literal("")]), // an area attack (everyone caught saves); "" = one target
  areaFt: z.number(),
  saveDc: z.number(),
  saveAttr: Attribute,
  saveHalf: z.boolean(),
  areaLasts: z.boolean(), // the area stays on the map for the action's duration
  areaAt: z.enum(["", "self"]).optional(), // a circle: aimed at a spot in range (""), or where its user stands
  areaFires: z.string(), // when a lasting area catches someone: "enter", "start", "end", comma-separated
  targetWho: TargetWho,
  targetCount: TargetCount,
  targetN: z.number(),
  targets: ActionTargets,
  conditions: z.array(z.object({ id: EffectId, on: z.enum(["self", "target"]), copy: Effect.optional() })), // the effects it puts on its user / target; `copy`: its own copy of the effect (backlog W)
  kind: z.enum(["action", "bonus", "reaction", "free"]).optional(),
});
export type Action = z.infer<typeof Action>;
