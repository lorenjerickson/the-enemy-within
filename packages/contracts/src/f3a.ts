import { z } from "zod";
import { Origin, Revision } from "./base.ts";
import { CreatureFields } from "./f2d.ts";
import { Gear } from "./f3b.ts";

/**
 * F3a's contracts: the GM's named characters, a campaign's (G0b M27, M28; G0d D17). A character is an instance of a
 * creature: it holds only what's its own, and every other field reads through from its creature, so a later change to
 * the creature reaches every field the character hasn't made its own. It may hold a profession's rank. Zod only.
 */

const Id = z.uuid();

/**
 * The creature's fields a character can have of its own (all but the name, which is always the character's), and its
 * gear (F3b: what's in its slots and containers; when it's not its own, its gear is the creature's equipment).
 */
export const OwnFields = CreatureFields.omit({ name: true, playable: true }).extend({ gear: Gear, /** F3c2: a player's words on where their character comes from. */ background: z.string().max(4000) }).partial();
export type OwnFields = z.infer<typeof OwnFields>;
export type OwnKey = keyof OwnFields;

export const CharacterFields = z.object({
  name: z.string().trim().min(1).max(120),
  /** The creature it's an instance of: the world's or the campaign's. */
  creature: Id,
  /** The rank it holds (it has every rank before it in its profession's chain), or none. */
  rank: Id.nullable(),
  /** Its own values; a field not here reads from the creature. */
  own: OwnFields,
});
export type CharacterFields = z.infer<typeof CharacterFields>;

/** One line of what it can do, with what gives it ("Cave rat", "Detective (Law Enforcement)", "Ember sword (main hand)"). */
export const Sourced = z.object({ name: z.string(), value: z.string(), from: z.array(z.string()) });
export type Sourced = z.infer<typeof Sourced>;

/** The engine's assembled actor (G5) as words: attributes and speeds with what changed them, its actions and effects. */
export const Abilities = z.object({
  attributes: z.array(Sourced),
  speeds: z.array(Sourced),
  actions: z.array(Sourced),
  effects: z.array(Sourced),
});
export type Abilities = z.infer<typeof Abilities>;

/**
 * A character as the API answers it: its fields; `sheet`, the creature's fields with its own laid over them (and its
 * name); the names of its creature and rank; `card`, one line; `abilities`, what it can do.
 */
export const Character = z.object({
  id: Id, fields: CharacterFields, revision: Revision, origin: Origin, card: z.string(),
  sheet: CreatureFields, creatureName: z.string(),
  rank: z.object({ name: z.string(), profession: z.string() }).nullable(),
  abilities: Abilities,
  /** Its gear: its own, or its creature's equipment (each slot's item, one of it, with nothing inside). */
  gear: Gear,
});
export type Character = z.infer<typeof Character>;

export const CreateCharacter = z.object({ fields: CharacterFields.omit({ own: true }).extend({ own: OwnFields.optional() }) });
export type CreateCharacter = z.infer<typeof CreateCharacter>;

/**
 * PATCH with `If-Match`: the name, creature or rank given change; in `own`, a value makes that field its own and
 * `null` gives it back to the creature ("Use Cave rat's").
 */
export const ChangeCharacter = z.object({
  fields: z.object({
    name: CharacterFields.shape.name.optional(),
    creature: Id.optional(),
    rank: Id.nullable().optional(),
    own: z.object(Object.fromEntries(Object.entries(OwnFields.shape).map(([k, v]) => [k, v.unwrap().nullable().optional()])) as unknown as {
      [K in OwnKey]: z.ZodOptional<z.ZodNullable<z.ZodType<NonNullable<OwnFields[K]>>>>
    }).optional(),
  }),
});
export type ChangeCharacter = z.infer<typeof ChangeCharacter>;
