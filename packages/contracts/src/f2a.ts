import { z } from "zod";
import { Origin, Revision } from "./base.ts";

/**
 * F2a's API contracts: effects authored in a world or a campaign, like items (G3), at `…/effects`. An effect's rules are
 * kept as the sentences they were written as (each a sentence's filled blanks, in the engine's grammar), so they read
 * back as written; the engine compiles them to what it runs, and the API refuses a rule it can't run. There are no
 * built-in effects: the common conditions are a starter library of ordinary effects (Loren, 2026-12-12). Zod only.
 */
const Id = z.uuid();

/** One rule as written: the sentence's blanks and what fills them (the engine's grammar names the blanks). */
export const Rule = z.record(z.string(), z.union([z.string(), z.number()]));
export type Rule = z.infer<typeof Rule>;

/** The domain's attributes (packages/domain basics.ts). */
const Attribute = z.enum(["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"]);
const NoneOr = <T extends z.ZodType>(t: T) => z.union([t, z.literal("")]);
export const TimeUnit = z.enum(["rounds", "seconds", "minutes", "hours", "days", "weeks"]);
export type TimeUnit = z.infer<typeof TimeUnit>;
/** How long it lasts once on someone: at once and gone, for so long, or until something ends it. */
export const Duration = z.union([z.literal("instant"), z.literal("permanent"), z.object({ n: z.number().int().positive(), unit: TimeUnit })]);
export type Duration = z.infer<typeof Duration>;

/** An effect's own fields: what it's called, its rules, and its lifecycle (the domain's Effect, minus its id). */
export const EffectFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(4000),
  rules: z.array(Rule).max(40),
  duration: Duration,
  /** A save as it lands: success negates it or halves how long it lasts. */
  applySaveAttr: NoneOr(Attribute),
  applySaveDc: z.number().int().min(0).max(40),
  applySaveOutcome: z.enum(["negates", "halves"]),
  /** A save to shake it off, and when it's rolled; one success ends it. */
  saveAttr: NoneOr(Attribute),
  saveDc: z.number().int().min(0).max(40),
  saveWhen: z.enum(["end", "start", "damaged"]),
  saveAction: z.boolean(),
  endsOnDamage: z.boolean(),
  endsOnAttack: z.boolean(),
  endsOnTrigger: z.boolean(),
  concentration: z.boolean(),
  /** Put on again while it's on. */
  reapply: z.enum(["refresh", "stack", "ignore"]),
  /** Stacking: at most this many at once (0: no limit). */
  stackLimit: z.number().int().min(0).max(99),
});
export type EffectFields = z.infer<typeof EffectFields>;

/** An effect as a screen shows it, folded through the scope's layers, with its rules read back as sentences. */
export const Effect = z.object({ id: Id, fields: EffectFields, revision: Revision, origin: Origin, sentences: z.array(z.string()) });
export type Effect = z.infer<typeof Effect>;

/** POST …/effects. */
export const CreateEffect = z.object({ fields: EffectFields });
export type CreateEffect = z.infer<typeof CreateEffect>;
/** PATCH …/effects/:id with `If-Match`: only the fields given change. */
export const ChangeEffect = z.object({ fields: EffectFields.partial() });
export type ChangeEffect = z.infer<typeof ChangeEffect>;

/** A rule the engine can't run: which one (its place in `rules`) and why, in words. Sent with `invalid`. */
export const RuleProblem = z.object({ index: z.number().int().nonnegative(), problem: z.string() });
export type RuleProblem = z.infer<typeof RuleProblem>;
