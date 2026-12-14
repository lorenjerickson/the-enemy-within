import { z } from "zod";
import { EffectFields } from "./f2a.ts";
import { ActionFields } from "./f2b.ts";

/**
 * F2c's contracts: the rest of an item (the frozen app's), and what it holds as its own copies: the effects it grants
 * while equipped and its actions. A copy is the library's fields at the time, maybe tuned, plus the name it came from
 * (to say "tuned" and to put it back); nothing links back, so renaming the library's leaves the item alone. Zod only.
 */

export const EquipSlot = z.enum(["head", "neck", "shoulders", "back", "chest", "arms", "hands", "off hand", "main hand", "legs", "feet", "waist", "finger", "container"]);
export type EquipSlot = z.infer<typeof EquipSlot>;

/** When the item comes off: the effect ends, or runs out the time it has left. */
export const WhenUnequipped = z.enum(["ends", "runs"]);
export type WhenUnequipped = z.infer<typeof WhenUnequipped>;

/** An effect the item grants while it's equipped: its own copy. `from`: the library effect's name ("" if none). */
export const ItemEffect = z.object({ from: z.string().max(120), effect: EffectFields, whenUnequipped: WhenUnequipped });
export type ItemEffect = z.infer<typeof ItemEffect>;

/** An effect an item's action puts on, copied with the action (its `effects` name these copies). */
export const EffectCopy = z.object({ from: z.string().max(120), effect: EffectFields });
export type EffectCopy = z.infer<typeof EffectCopy>;

/** An action the item gives: its own copy, with copies of the effects it names. `from`: the library action's name. */
export const ItemAction = z.object({ from: z.string().max(120), action: ActionFields, effects: z.array(EffectCopy).max(20) });
export type ItemAction = z.infer<typeof ItemAction>;

/** An item's fields beyond G3's basics; each optional, so items saved before F2c still read (as the defaults). */
export const ItemGear = z.object({
  durability: z.number().int().min(1).max(100),
  /** Armour: defense dice ("" for none). */
  defense: z.string().max(20),
  /** A weapon: damage dice, to-hit (dice or a number) and its effective range in feet (5: melee reach). */
  damage: z.string().max(20),
  attack: z.string().max(20),
  rangeFt: z.number().int().min(5).max(1000),
  /** Held in no hands, one or two. */
  hands: z.number().int().min(0).max(2),
  /** Where it can be equipped (none: it can't be). */
  slots: z.array(EquipSlot).max(14),
  stackable: z.boolean(),
  maxStack: z.number().int().min(2).max(9999).nullable(),
  /** A container: how many items or stacks it holds. */
  capacity: z.number().int().min(1).max(9999).nullable(),
  /** A container's size (F3b): a container holds only containers smaller than itself; none reads as medium. */
  size: z.enum(["small", "medium", "large"]).nullable(),
  effects: z.array(ItemEffect).max(20),
  actions: z.array(ItemAction).max(20),
});
export type ItemGear = z.infer<typeof ItemGear>;

/** What an item saved before F2c reads as. */
export const NO_GEAR: ItemGear = {
  durability: 100, defense: "", damage: "", attack: "", rangeFt: 5, hands: 0, slots: [], stackable: false, maxStack: null,
  capacity: null, size: null, effects: [], actions: [],
};
