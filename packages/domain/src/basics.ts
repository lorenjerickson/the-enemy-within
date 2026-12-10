import { z } from "zod";

/** The building blocks the rest of the model is made of: attributes, damage, rolls, durations, speeds, who an action is for. */

export const ATTRIBUTES = ["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"] as const;
export const Attribute = z.enum(ATTRIBUTES);
export type Attribute = z.infer<typeof Attribute>;
/** A score per attribute (1–20). */
export const Attributes = z.record(Attribute, z.number().int());
export type Attributes = z.infer<typeof Attributes>;

/** D&D 5e damage types. */
export const DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"] as const;
export const DamageType = z.enum(DAMAGE_TYPES);
export type DamageType = z.infer<typeof DamageType>;

export const RollMode = z.enum(["normal", "advantage", "disadvantage"]);
export type RollMode = z.infer<typeof RollMode>;

/** "" = instant. Clock units, then units relative to play ("until the next turn / long rest"). */
export const DurationUnit = z.enum(["", "minute", "hour", "day", "turn", "round", "short rest", "long rest"]);
export type DurationUnit = z.infer<typeof DurationUnit>;

/** A speed as distance over time, in its own units ("5 ft/s", "70 mph"). */
export const Speed = z.object({ value: z.number(), dist: z.enum(["ft", "yd", "m", "mi", "km"]), per: z.enum(["s", "round", "min", "h"]) });
export type Speed = z.infer<typeof Speed>;
export const MovementType = z.enum(["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"]);
export type MovementType = z.infer<typeof MovementType>;
/** A speed per way of moving (0: can't move that way; most can't fly). */
export const Movement = z.record(MovementType, Speed);
export type Movement = z.infer<typeof Movement>;

/** What a boost changes: an attribute, a skill, health, attack, damage, defense, saves, checks, a speed. */
export const ModifierTarget = z.custom<`attribute:${Attribute}` | `skill:${string}` | "health" | "attack" | "damage" | "defense" | "save" | `save:${Attribute}` | "check" | `movement:${MovementType}`>(
  (v) => typeof v === "string" && (/^(health|attack|damage|defense|save|check)$/.test(v) || new RegExp(`^(attribute|save):(${ATTRIBUTES.join("|")})$`).test(v) || /^skill:.+$/.test(v) || /^movement:(walking|running|swimming|climbing|crawling|jumping|flying)$/.test(v)),
);
export type ModifierTarget = z.infer<typeof ModifierTarget>;

/** Which roll: an attack, being attacked, a save, an ability check or a skill check. */
export const RollKind = z.custom<"attack" | "attacked" | `save:${Attribute}` | `check:${Attribute}` | `skill:${string}`>(
  (v) => typeof v === "string" && (v === "attack" || v === "attacked" || new RegExp(`^(save|check):(${ATTRIBUTES.join("|")})$`).test(v) || /^skill:.+$/.test(v)),
);
export type RollKind = z.infer<typeof RollKind>;

/** Who something is for: whoever uses it, or who it's used on. */
const On = z.enum(["self", "target"]);

/** A temporary change an action applies (+2 to stealth). */
export const Boost = z.object({
  target: ModifierTarget,
  value: z.string(), // a signed number or dice
  unit: z.string().optional(), // a speed change's units; unsaid: feet per round
  on: On.optional(),
});
export type Boost = z.infer<typeof Boost>;

/** Advantage or disadvantage on a kind of roll. */
export const RollGrant = z.object({ roll: RollKind, mode: z.enum(["advantage", "disadvantage"]), on: On.optional() });
export type RollGrant = z.infer<typeof RollGrant>;

/** Who an action is for (only friendlies / enemies; "" = anyone), and how many: one, exactly N, up to N, or all. */
export const TargetWho = z.enum(["", "friendly", "enemy"]);
export type TargetWho = z.infer<typeof TargetWho>;
export const TargetCount = z.enum(["one", "exactly", "upto", "all"]);
export type TargetCount = z.infer<typeof TargetCount>;

export const AreaShape = z.enum(["circle", "cone", "line"]);
export type AreaShape = z.infer<typeof AreaShape>;

/** A look drawn on the map (a hazard's, an aura's, a map effect's): rain, fire, a green haze… */
export const Look = z.enum(["rain", "snow", "wind", "fog", "clouds", "fire", "lightning", "poison", "acid", "necrotic", "radiant", "psychic", "force", "oil"]);
export type Look = z.infer<typeof Look>;
