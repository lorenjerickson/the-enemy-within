import { z } from "zod";
import { Origin, Revision } from "./base.ts";

/**
 * F2b's API contracts: actions authored in a world or a campaign, like effects (F2a), at `…/actions`. The fields are
 * the frozen app's action, minus its ids: an action names the effects it puts on its user or its target (as an
 * effect's rules name other effects), and the API refuses a name that isn't there. Fields the interview doesn't ask
 * (roll mode, other bonuses, when a lasting area catches) are kept so an imported action loses nothing. Zod only.
 */
const Id = z.uuid();
/** The domain's attributes (packages/domain basics.ts). */
const Attribute = z.enum(["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"]);
/** The engine's damage types (packages/engine actions.ts). */
export const DamageType = z.enum(["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"]);
const Who = z.enum(["self", "target"]);
/** Dice or a signed number, as written: "1d8", "2d6+3", "+4", "-1". */
const Amount = z.string().trim().max(40);

export const ActionFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(4000),
  /** How it's planned in a round; a reaction only affects its user (it readies effects whose triggers react). */
  kind: z.enum(["action", "bonus", "reaction", "free"]),
  /** Seconds it takes in a six-second round. */
  seconds: z.number().int().min(0).max(60),
  roll: z.enum(["normal", "advantage", "disadvantage"]),
  /** An attack roll's bonus to hit (an area uses a save instead). */
  attack: Amount.nullable(),
  damage: Amount.nullable(),
  damageType: z.union([DamageType, z.literal("")]),
  /** Other bonuses: a target (health, defense, a skill, an attribute…), a signed number or dice, on whom. */
  boosts: z.array(z.object({ target: z.string().max(60), value: Amount, unit: z.string().max(20).optional(), on: Who.optional() })).max(20),
  /** Advantage or disadvantage it gives on a kind of roll. */
  rollGrants: z.array(z.object({ roll: z.string().max(60), mode: z.enum(["advantage", "disadvantage"]), on: Who.optional() })).max(20),
  /** How long what it leaves lasts ("": instant). */
  durationAmount: z.number().int().min(0).max(999),
  durationUnit: z.enum(["", "minute", "hour", "day", "turn", "round", "short rest", "long rest"]),
  /** How far away its target may be, in feet (0: as far as its item reaches). */
  rangeFt: z.number().int().min(0).max(5000),
  areaShape: z.enum(["", "circle", "cone", "line"]),
  areaFt: z.number().int().min(0).max(1000),
  /** A save against an area's damage (99: none, everyone caught takes it). */
  saveDc: z.number().int().min(0).max(99),
  saveAttr: Attribute,
  saveHalf: z.boolean(),
  areaLasts: z.boolean(),
  /** A circle: aimed at a spot in range (""), or where its user stands. */
  areaAt: z.enum(["", "self"]),
  /** When a lasting area catches someone: enter, start, end, inside, leave, comma-separated. */
  areaFires: z.string().max(60),
  targetWho: z.enum(["", "friendly", "enemy"]),
  targetCount: z.enum(["one", "exactly", "upto", "all"]),
  targetN: z.number().int().min(1).max(99),
  /** Who it can be used on ("": worked out from what it does). */
  targets: z.enum(["", "self", "others", "anyone"]),
  /** The effects it puts on its user or its target (on a hit, or a failed save), by name. */
  effects: z.array(z.object({ name: z.string().trim().min(1).max(120), on: Who })).max(20),
});
export type ActionFields = z.infer<typeof ActionFields>;

/** An action as a screen shows it, folded through the scope's layers, with its card: what it does, as a player reads it. */
export const Action = z.object({ id: Id, fields: ActionFields, revision: Revision, origin: Origin, card: z.string() });
export type Action = z.infer<typeof Action>;

/** POST …/actions. */
export const CreateAction = z.object({ fields: ActionFields });
export type CreateAction = z.infer<typeof CreateAction>;
/** PATCH …/actions/:id with `If-Match`: only the fields given change. */
export const ChangeAction = z.object({ fields: ActionFields.partial() });
export type ChangeAction = z.infer<typeof ChangeAction>;
