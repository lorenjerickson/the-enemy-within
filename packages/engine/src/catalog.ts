import type { ItemType, Rarity, EquipSlot } from "./itemTypes.ts";
import type { CreatureType, Movement } from "./creatureTypes.ts";
import type { Attributes } from "./attributes.ts";

/** The catalogue as the rules see it: items, creature kinds (still called creatures here: docs/domain-language.md) and equipment. */

export interface Item {
  id: number;
  name: string;
  description: string;
  image: string | null;
  type: ItemType;
  weight: number; // kg
  value: number;
  rarity: Rarity;
  durability: number; // 1-100
  defense: string | null; // dice formula, armor only
  damage: string | null; // dice formula, weapons only
  attack: string | null; // to-hit modifier (dice or flat), weapons only
  max_stack: number | null; // consumables only; 1 = not stackable
  capacity: number | null; // containers only; number of item slots (a stack fills one slot)
  slots: EquipSlot[]; // slots this item can be equipped in; empty = not equippable
  range_ft: number; // weapons: effective range (5 = melee reach)
  hands: 0 | 1 | 2; // held in one hand, both hands, or not held
}

export interface Creature {
  id: number;
  name: string;
  description: string;
  image: string | null; // portrait: an artistic rendering, not a token
  token_overhead: string | null; // map token seen from above
  token_side: string | null; // map token seen side-on (portrait maps)
  height: number; // metres; sizes side-on tokens
  type: CreatureType;
  attributes: Attributes;
  equipment: Equipment;
  health: string; // dice formula rolled for initial health
  movement: Movement;
}

/** Enabled equipment slots; each holds an item id, or null when empty. */
export type Equipment = Partial<Record<EquipSlot, number | null>>;
