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
  /**
   * F4b2: what a line does, whatever its kind (Loren, 2026-12-17: a cell door blocks passage, can be seen through, and
   * opens). What blocks is read from these alone (the engine's `blocks`); a structure that opens and is open blocks
   * nothing. A level link sets them all false.
   */
  blocksMovement: z.boolean(),
  blocksSight: z.boolean(),
  blocksLight: z.boolean(),
  opens: z.boolean(),
});
export type StructureFields = z.infer<typeof StructureFields>;

/** F4b2: the four flags. */
export type StructureFlags = Pick<StructureFields, "blocksMovement" | "blocksSight" | "blocksLight" | "opens">;
const flags = (blocksMovement: boolean, blocksSight: boolean, blocksLight: boolean, opens: boolean): StructureFlags => ({ blocksMovement, blocksSight, blocksLight, opens });

/** F4b2: the starting points for a line, each a kind and its flags. The editor's chips; any flag can change after. */
export const STRUCTURE_PRESETS = {
  wall: { kind: "wall", label: "Wall", ...flags(true, true, true, false) },
  door: { kind: "door", label: "Door", ...flags(true, true, true, true) },
  window: { kind: "window", label: "Window", ...flags(true, false, false, false) },
  "cell-door": { kind: "door", label: "Cell door", ...flags(true, false, false, true) },
  curtain: { kind: "wall", label: "Curtain", ...flags(false, true, true, false) },
} as const satisfies Record<string, { kind: StructureKind; label: string } & StructureFlags>;
export type StructurePreset = keyof typeof STRUCTURE_PRESETS;

/**
 * F4b2: the flags a kind starts with: a new piece's, and a piece saved before F4b2 (which has none stored, so reads
 * as its kind always behaved: a wall blocks all three, a window movement only, a door all three and opens).
 */
export function kindFlags(kind: StructureKind): StructureFlags {
  if (kind === "link") return flags(false, false, false, false);
  const { blocksMovement, blocksSight, blocksLight, opens } = STRUCTURE_PRESETS[kind];
  return { blocksMovement, blocksSight, blocksLight, opens };
}

/** F4b2: the preset a piece's kind and flags match, or null (the editor shows "Custom"). */
export function presetOf(f: Pick<StructureFields, "kind"> & StructureFlags): StructurePreset | null {
  const hit = (Object.entries(STRUCTURE_PRESETS) as [StructurePreset, (typeof STRUCTURE_PRESETS)[StructurePreset]][])
    .find(([, p]) => p.kind === f.kind && p.blocksMovement === f.blocksMovement && p.blocksSight === f.blocksSight && p.blocksLight === f.blocksLight && p.opens === f.opens);
  return hit ? hit[0] : null;
}

/** A structure as the API answers it; a link names where it leads and whether that level has a link back. */
export const Structure = z.object({
  id: Id, fields: StructureFields, revision: Revision, origin: Origin,
  leadsToName: z.string().nullable(),
  linkBack: z.boolean(),
});
export type Structure = z.infer<typeof Structure>;

export const CreateStructure = z.object({
  fields: StructureFields.partial({ name: true, open: true, locked: true, lockDc: true, leadsTo: true, blocksMovement: true, blocksSight: true, blocksLight: true, opens: true }),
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
