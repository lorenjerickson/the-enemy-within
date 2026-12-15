import { z } from "zod";
import { Origin, Revision } from "./base.ts";

/**
 * F4b's contracts: a level's structures (docs/spec/f4-tasks.md, D3, M38): walls, doors, windows and level links, each a
 * line on one level with its two ends in feet from the map's top-left corner. A level link is the rectangle between
 * its two corners and leads to another level of the same location; links go both ways by being drawn on each level.
 * The level a structure is on and the level a link leads to are links (D14a), given here as ids. Zod only.
 */

const Id = z.uuid();

export const StructureKind = z.enum(["wall", "door", "window", "link"]);
export type StructureKind = z.infer<typeof StructureKind>;

/** A point on the level, in feet from the map's top-left corner (to a twentieth of a foot). */
export const Spot = z.object({ x: z.number().min(-10000).max(10000), y: z.number().min(-10000).max(10000) });
export type Spot = z.infer<typeof Spot>;

export const StructureFields = z.object({
  kind: StructureKind,
  /** The level it's on. */
  level: Id,
  a: Spot,
  b: Spot,
  /** Doors: a name for scripts to find it by ("" for none). */
  name: z.string().trim().max(120),
  /** Doors: open, locked (shut until unlocked or picked), and the roll a pick needs. */
  open: z.boolean(),
  locked: z.boolean(),
  lockDc: z.number().int().min(1).max(40),
  /** Level links: the level it leads to, or none yet. */
  leadsTo: Id.nullable(),
});
export type StructureFields = z.infer<typeof StructureFields>;

/** A structure as the API answers it; a link names where it leads and whether that level has a link back. */
export const Structure = z.object({
  id: Id, fields: StructureFields, revision: Revision, origin: Origin,
  leadsToName: z.string().nullable(),
  linkBack: z.boolean(),
});
export type Structure = z.infer<typeof Structure>;

export const CreateStructure = z.object({
  fields: StructureFields.partial({ name: true, open: true, locked: true, lockDc: true, leadsTo: true }),
});
export type CreateStructure = z.infer<typeof CreateStructure>;
/** A change: its ends, a door's state, where a link leads. Its kind and its level stay. */
export const ChangeStructure = z.object({ fields: StructureFields.omit({ kind: true, level: true }).partial() });
export type ChangeStructure = z.infer<typeof ChangeStructure>;
/** Breaks a line in two at a point on it: the piece keeps the first part, a new piece of the same kind the rest. */
export const BreakStructure = z.object({ at: Spot });
export type BreakStructure = z.infer<typeof BreakStructure>;
/** What a break answers: the shortened piece and the new one. */
export const BrokenStructure = z.object({ kept: Structure, made: Structure });
export type BrokenStructure = z.infer<typeof BrokenStructure>;

/** What a new structure starts with when the GM doesn't say. */
export const STRUCTURE_DEFAULTS = { name: "", open: false, locked: false, lockDc: 15, leadsTo: null } as const satisfies Partial<StructureFields>;
