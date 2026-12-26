import { z } from "zod";
import { Origin, Revision } from "./base.ts";
import { CreatureFields } from "./f2d.ts";
import { Gear } from "./f3b.ts";

/**
 * F3a's contracts: the GM's named characters (G0b M27, M28; G0d D17). C1a rework (Loren, 2026-12-23): a character is
 * initialized from a creature once, holding every value as its own; `creature` names what it started from, and nothing
 * reads through to it after. It may hold a profession's rank. Zod only.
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
  /** The creature it started from (copied once when it was made; never read again for its values). */
  creature: Id,
  /** The rank it holds (it has every rank before it in its profession's chain), or none. */
  rank: Id.nullable(),
  /** Its values, every one its own (copied from the creature when it was made). */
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
  /** C1b: in a list, the locations where it's placed, as this scope sees them (empty: not placed). */
  placedAt: z.array(z.string()).optional(),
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

// ---- F3d2: health in a run, and the roster ----

/** A character's health in a run: its maximum (rolled there, each die kept), current and temporary. */
export const RunHealth = z.object({
  dice: z.string(), rolls: z.array(z.number().int()), plus: z.number().int(), max: z.number().int(),
  current: z.number().int(), temporary: z.number().int(),
});
export type RunHealth = z.infer<typeof RunHealth>;

/** One of the run's characters on its roster: health null until the GM rolls it; down when the system says so. */
export const RosterEntry = z.object({
  id: Id, name: z.string(), card: z.string(), origin: Origin,
  /** The dice its maximum is rolled on (its sheet's health). */
  healthDice: z.string(),
  health: RunHealth.nullable(), down: z.boolean(),
});
export type RosterEntry = z.infer<typeof RosterEntry>;
export const Roster = z.object({ characters: z.array(RosterEntry), /** Whether the system rolls health at all. */ rollsHealth: z.boolean().default(true) });
export type Roster = z.infer<typeof Roster>;

/** The GM changes a character's health in the run (restore needs no amount). */
export const ChangeHealth = z.object({ how: z.enum(["damage", "heal", "temporary", "restore"]), amount: z.number().int().min(0).max(100000).default(0) });
export type ChangeHealth = z.infer<typeof ChangeHealth>;
