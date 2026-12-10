/**
 * The catalogue's and characters' types for the app (productization Phase 2, P2-6a-5): what pages and lib/ pass about.
 * Types and constants only (no database), so client components may import it.
 */
import type { EquipSlot } from "@/lib/itemTypes";
import type { Creature, Equipment, Item } from "@tew/engine/catalog";
import type { Attribute } from "@/lib/attributes";
import type { ModifierTarget } from "@/lib/modifiers";
import type { RollMode, DamageType, Boost, RollGrant, DurationUnit } from "@/lib/actions";
import type { AreaShape } from "@/lib/aoe";
import type { Effect } from "@tew/engine/effects";
import type { TargetWho, TargetCount } from "@/lib/sides";
export type { Creature, Equipment, Item } from "@tew/engine/catalog";

/** A single-instance creature, copied from a creature template. */
export type Character = Creature & { startedFrom: number | null; startedFromName: string | null };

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

export interface RankModifier {
  id: number;
  rank_id: number;
  target: ModifierTarget;
  value: string;
}

export type ActionOwnerColumn = "rank_id" | "item_id" | "creature_id";

/** Who grants an action: exactly one of { rank_id }, { item_id } or { creature_id }. */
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
