import { z } from "zod";
import { Origin, Revision } from "./base.ts";
import { ItemAction } from "./f2c.ts";

/**
 * F2e's contracts: professions and their ranks (the frozen app's), in a world or one campaign. A profession is a chain
 * of ranks; a rank follows one or more ranks (none: it starts the profession), and gives whoever holds it modifiers,
 * the items they start with, and actions (its own copies, as an item's). Its profession, the ranks it follows and its
 * items are references: links (D14a), given here as ids and resolved in the scope. Zod only.
 */

const Id = z.uuid();

/** What a rank adds: a target (an attribute, a skill, health, attack, damage, defense, saves, checks, a speed) and "+1" or "1d4". */
export const RankModifier = z.object({
  target: z.string().regex(/^(health|attack|damage|defense|save|check|(attribute|save):(might|intellect|wisdom|charisma|fortitude|sanity|agility)|skill:.+|movement:(walking|running|swimming|climbing|crawling|jumping|flying))$/),
  value: z.string().trim().min(1).max(20),
});
export type RankModifier = z.infer<typeof RankModifier>;

export const ProfessionFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(4000),
});
export type ProfessionFields = z.infer<typeof ProfessionFields>;

/** A profession as the API answers it; `card` names its ranks in chain order. */
export const Profession = z.object({ id: Id, fields: ProfessionFields, revision: Revision, origin: Origin, card: z.string() });
export type Profession = z.infer<typeof Profession>;

/** A new profession comes with its starting rank (the frozen app's). */
export const CreateProfession = z.object({ fields: ProfessionFields, firstRank: z.string().trim().min(1).max(120) });
export type CreateProfession = z.infer<typeof CreateProfession>;
export const ChangeProfession = z.object({ fields: ProfessionFields.partial() });
export type ChangeProfession = z.infer<typeof ChangeProfession>;

export const RankFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(4000),
  /** The profession it's in. */
  profession: Id,
  /** The ranks it follows (none: it starts the profession). */
  follows: z.array(Id).max(20),
  modifiers: z.array(RankModifier).max(40),
  /** Items of the scope's that whoever holds it starts with. */
  startsWith: z.array(Id).max(40),
  actions: z.array(ItemAction).max(20),
});
export type RankFields = z.infer<typeof RankFields>;

/** A rank as the API answers it; `card` says what it gives in one line. */
export const Rank = z.object({ id: Id, fields: RankFields, revision: Revision, origin: Origin, card: z.string() });
export type Rank = z.infer<typeof Rank>;

export const CreateRank = z.object({ fields: RankFields });
export type CreateRank = z.infer<typeof CreateRank>;
export const ChangeRank = z.object({ fields: RankFields.partial() });
export type ChangeRank = z.infer<typeof ChangeRank>;
