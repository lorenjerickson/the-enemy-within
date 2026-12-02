import { z } from "zod";
import { EffectId, HazardId, TokenId } from "./ids.ts";
import { Attribute, DamageType, Look, ModifierTarget, RollKind, TargetWho } from "./basics.ts";

/**
 * Effects (Poisoned, Hobbled, Bless): what they change while they last (modifiers), how long they last and what ends
 * them (the lifecycle), and an effect as it sits on a creature.
 */

/** How a creature takes a kind of damage: half, double, or none. */
export const Resist = z.enum(["resistant", "vulnerable", "immune"]);
export type Resist = z.infer<typeof Resist>;
/** What an effect stops them doing. */
export const Forbid = z.enum(["actions", "bonus", "reactions", "movement", "attack-source"]);
export type Forbid = z.infer<typeof Forbid>;
/** Senses: blind (perceives only so far), invisible, sees invisible, darkvision. */
export const Sense = z.enum(["blind", "invisible", "seeinvisible", "darkvision"]);
export type Sense = z.infer<typeof Sense>;
/** When a trigger fires (the other creature: the attacker, whoever they hit, whoever dealt the damage…). */
export const TriggerEvent = z.enum(["hit", "hitting", "moves", "start", "damaged", "attacked", "would_hit"]);
export type TriggerEvent = z.infer<typeof TriggerEvent>;

const NoneOr = <T extends z.ZodType>(t: T) => z.union([t, z.literal("")]); // "" = none

/** Something that fires on an event: damage (or healing) to someone, an effect put on someone, its own end. */
export const Trigger = z.object({
  kind: z.literal("trigger"),
  on: TriggerEvent,
  reach: z.enum(["melee", "any"]),
  damage: z.string(), // dice to the other creature ("" = none)
  damageType: NoneOr(DamageType),
  saveAttr: NoneOr(Attribute), // the other creature's save against the damage
  saveDc: z.number(),
  saveHalves: z.boolean(), // a save halves it (else negates it)
  effect: z.union([EffectId, z.literal(0)]), // an effect put on someone (0 = none)
  effectOn: z.enum(["other", "self"]),
  damageTo: z.enum(["other", "self"]).optional(), // who takes the damage: the other creature (default), or whoever has it
  heal: z.boolean().optional(),
  amountMod: z.object({ whose: z.enum(["self", "other"]), attr: Attribute }).optional(), // adds an attribute's modifier to the amount
  from: z.enum(["anyone", "source"]).optional(), // only when the other creature put the effect on them
  savePct: z.number().optional(), // what a successful save leaves of the damage, %
  reroll: z.boolean().optional(), // the attacker rerolls and uses the lower (would_hit)
  reaction: z.boolean().optional(), // uses their reaction (only if it's unspent)
});
export type Trigger = z.infer<typeof Trigger>;

/**
 * What a grant does with its effect when its activation ends (E6-4: unequipped, out of the aura or the area): the effect
 * ends at once, or it runs its own duration from then. Each grant whose activation can end says which.
 */
export const WhenEnds = z.enum(["ends", "runs"]);
export type WhenEnds = z.infer<typeof WhenEnds>;

/** One change while an effect lasts. */
export const Modifier = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("boost"), target: ModifierTarget, value: z.string(), unit: z.string().optional() }), // add a number or dice
  z.object({ kind: z.literal("roll"), roll: RollKind, mode: z.enum(["advantage", "disadvantage"]) }),
  z.object({ kind: z.literal("periodic"), value: z.string(), heal: z.boolean(), damageType: NoneOr(DamageType), saveAttr: NoneOr(Attribute).optional(), saveDc: z.number().optional(), savePct: z.number().optional() }), // at the end of each round
  z.object({ kind: z.literal("instant"), value: z.string(), heal: z.boolean(), damageType: NoneOr(DamageType) }), // once, as it lands
  z.object({ kind: z.literal("resist"), damageType: DamageType, level: Resist }),
  z.object({ kind: z.literal("extra"), value: z.string(), damageType: NoneOr(DamageType), when: z.enum(["dealing", "taking"]) }), // extra dice on hits
  z.object({ kind: z.literal("forbid"), what: Forbid }),
  z.object({ kind: z.literal("autofail"), save: Attribute }),
  z.object({ kind: z.literal("speed"), factor: z.number() }), // speed multiplied, after boosts
  z.object({ kind: z.literal("set"), target: ModifierTarget, value: z.number(), plus: Attribute.optional(), unit: z.string().optional() }), // becomes at least this
  z.object({ kind: z.literal("multiply"), target: ModifierTarget, factor: z.number() }),
  z.object({ kind: z.literal("temphp"), value: z.string() }), // temporary health as it lands
  z.object({ kind: z.literal("maxhp"), value: z.number() }),
  Trigger,
  z.object({ kind: z.literal("reroll"), roll: RollKind, at: z.number() }), // reroll a d20 at or below this
  z.object({ kind: z.literal("minroll"), roll: RollKind, min: z.number() }), // a d20 counts as at least this
  z.object({ kind: z.literal("crit"), range: z.number() }), // criticals from this roll up
  z.object({ kind: z.literal("nocrit") }), // criticals against them are normal hits
  z.object({ kind: z.literal("strain"), attribute: Attribute, points: z.number() }), // strain points as it lands
  z.object({ kind: z.literal("sense"), sense: Sense, range: z.number().optional() }),
  z.object({ kind: z.literal("cap"), target: z.union([ModifierTarget, z.literal("darkvision")]), value: z.number(), unit: z.string().optional() }), // at most this
  z.object({ kind: z.literal("aura"), effect: EffectId, radius: z.number(), who: TargetWho, self: z.boolean(), whenEnds: WhenEnds, look: Look.optional() }), // an effect on those within radius ft
]);
export type Modifier = z.infer<typeof Modifier>;

/** An effect's rules: a name and the modifiers it applies. `builtin`: a built-in effect's key (its rules are fixed). */
export const EffectRules = z.object({ id: EffectId, name: z.string(), description: z.string(), modifiers: z.array(Modifier), builtin: z.string().optional() });
export type EffectRules = z.infer<typeof EffectRules>;

/**
 * The units a duration is counted in: rounds (a unit of their own, kept as the GM wrote them; 6 s each out of an
 * encounter), then clock units. Months and years wait for the calendar to define them (productization, deferred).
 */
export const TimeUnit = z.enum(["rounds", "seconds", "minutes", "hours", "days", "weeks"]);
export type TimeUnit = z.infer<typeof TimeUnit>;

/**
 * How long an effect lasts once it's on someone, nothing implied (Loren, 2026-12-01, E6): instant (it does what it does
 * as it lands, then it's gone), permanent, or n of a unit. Whatever grants it says when it's active (activation).
 */
export const Duration = z.union([z.literal("instant"), z.literal("permanent"), z.object({ n: z.number().int().positive(), unit: TimeUnit })]);
export type Duration = z.infer<typeof Duration>;

/** An effect's lifecycle once it's on someone: the saves against it, what ends it (how long it lasts is its duration). */
export const Lifecycle = z.object({
  saveAttr: NoneOr(Attribute), // to end it; one success does
  saveDc: z.number(),
  applySaveAttr: NoneOr(Attribute).default(""), // as it lands: success negates it or halves its rounds
  applySaveDc: z.number().default(12),
  applySaveOutcome: z.enum(["negates", "halves"]).default("negates"),
  saveWhen: z.enum(["end", "start", "damaged"]).default("end"), // when the save to end it is rolled
  saveAction: z.boolean().default(false), // they can also spend their action to roll it (Shake off)
  endsOnDamage: z.boolean().default(false),
  endsOnAttack: z.boolean().default(false),
  endsOnTrigger: z.boolean().default(false), // ends once one of its triggers fires
  concentration: z.boolean().default(false), // whoever put it on must keep concentrating
  reapply: z.enum(["refresh", "stack", "ignore"]).default("refresh"), // put on again while it's on
  stackLimit: z.number().default(0), // stacking: at most this many at once (0 = no limit)
});
export type Lifecycle = z.infer<typeof Lifecycle>;

/** A catalogue effect: its rules, how long it lasts and its lifecycle. */
export const Effect = EffectRules.extend(Lifecycle.shape).extend({ duration: Duration });
export type Effect = z.infer<typeof Effect>;

/**
 * An effect instance: a specific manifestation of an effect on a creature (docs/domain-language.md, Effects). The effect
 * as it was when it landed (later catalogue edits don't reach it), rounds left, who put it there, and whether it lasts
 * only while they stay in an aura or a hazard.
 */
export const EffectInstance = z.object({
  effect: Effect,
  roundsLeft: z.number().nullable(), // null: permanent, or while within an aura or area (E6-3)
  by: TokenId.nullable(),
  aura: TokenId.optional(), // given by this creature's aura while they're within it
  area: HazardId.optional(), // given by this hazard while they stay in it
  whenEnds: WhenEnds.optional(), // an aura's or area's: what its grant does with it as they leave (E6-5); only those have it
});
export type EffectInstance = z.infer<typeof EffectInstance>;
