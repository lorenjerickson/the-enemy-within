import type { Attribute } from "./attributes.ts";
import type { Equipment } from "./catalog.ts";
import type { Allegiance } from "./sides.ts";
import type { Status } from "./status.ts";
import type { RollMode } from "./actions.ts";
import type { GearAction, PlanStep } from "./roundPlan.ts";
import type { Modifier, Senses, Trigger, Extra, Resist, Restrictions } from "./conditions.ts";
import type { AuraModifier } from "./auras.ts";

/**
 * An actor (docs/domain-language.md): an individual (a character or a creature) whose token is where play is happening,
 * seen through its capabilities. Never stored: put together for a round or an action, and thrown away after.
 *
 * Three parts, each with one job:
 * - ActorState: how it's doing now (health, what's on it, its side);
 * - Capabilities: what it can do (attack, defend, deal damage, save) and what it carries into every rule (resistances,
 *   extra damage, restrictions, auras, triggers, senses), combined from its capability sources (professions, gear, its
 *   kind, the effects on it); built by `fighterOf` today, by a pure capabilities function from Phase 2;
 * - ActorPlan: its plan for a round (where it starts, its steps, its speed).
 * (Today's Fighter, Combatant and Mover were three overlapping versions of these: they're now aliases, gone in Phase 2.)
 */

/** A d20 attack roll: its total, how it went for the log, the natural roll, a critical, a natural 1. */
export type AttackRoll = { total: number; text: string; natural?: number; crit?: boolean; fumble?: boolean };

/** How an actor is doing now. */
export interface ActorState {
  hp: number;
  maxHp?: number; // full health (for how bad a wound sounds)
  statuses?: Status[]; // what actions left on it (a status added mid-round counts straight away)
  allegiance?: Allegiance; // whose side it's on (actions aimed at friendlies or enemies)
}

/** What an actor can do, and what it carries into every rule. */
export interface Capabilities {
  attack: (use?: GearAction, against?: { statuses?: Status[] }, more?: RollMode[]) => AttackRoll; // more: advantage / disadvantage from elsewhere (not being seen)
  defense: () => { total: number; text: string };
  damage: (use?: GearAction, crit?: boolean) => { total: number; text: string }; // crit: the damage dice twice
  save?: (attr: Attribute, more?: RollMode[]) => { total: number; text: string }; // d20 + that attribute's modifier (more: Assist…)
  saveMod?: (attr: Attribute) => number; // that attribute's modifier alone (one throw re-used for a save of another kind)
  attrMod?: (a: Attribute) => number; // an attribute's modifier now (with boosts and settings)
  wear?: (equipment: Equipment) => void; // a refit mid-round: attacks, damage and defense use the new gear from then on
  resist?: Record<string, Resist[]>; // how it takes each kind of damage, by type
  extras?: { dealing: Extra[]; taking: Extra[] }; // extra damage on its hits, and on hits against it
  limits?: Restrictions; // what effects stop it doing (and saves it fails)
  auras?: AuraModifier[]; // auras it gives off of its own (or from what it wears)
  triggers?: { mod: Trigger; name: string }[]; // triggers of its own (or from what it wears)
  senses?: Senses; // its own senses (and its gear's)
  senseMods?: Modifier[]; // the modifiers behind them
}

/** An actor: its state and its capabilities. */
export type Actor = ActorState & Capabilities;

/** An actor built from an individual (`fighterOf`): everything a full sheet gives it. */
export type FullActor = Actor & Required<Pick<Actor, "statuses" | "save" | "saveMod" | "attrMod" | "wear">>;

/** An actor's plan for a round: where it starts, its steps and its speed. */
export interface ActorPlan {
  tokenId: number;
  name: string;
  initiative: number; // tie breaker only; not rolled yet = lowest
  start: { col: number; row: number };
  plan: PlanStep[];
  fps: number; // walking speed, feet per second
  attackRange?: number; // squares a plain Attack reaches (its main-hand weapon's range); 1 = within reach
  equipment?: Equipment; // what it wears (refits change it mid-round)
}
