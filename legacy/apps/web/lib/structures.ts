/**
 * Structures, doors and tiles for the app (productization Phase 2, M-B): the shapes pages and play pass about, with
 * plain ids, and play's thin wrappers over services.structures (server code only: they reach the database; client
 * components import the types alone).
 */
import type { LevelId, StructureId } from "@tew/domain";
import type { StructureKind } from "@/lib/maps";
import { currentScope, services } from "@/lib/services";

/** A placed tile, in grid cells (col/row of the top-left cell, plus size in cells). */
export interface MapTile {
  id: number;
  assetId: number;
  name: string; // asset name
  url: string;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface MapStructure {
  id: number;
  kind: StructureKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  targetLevelId: number | null; // a level link's other end
  targetName: string | null; // that level's name (joined in)
  open: boolean; // doors only
  name: string | null; // doors only, for scripts
  locked: boolean; // doors only: a locked door stays shut until the GM or a successful pick lock unlocks it
  lockDc: number; // doors only: the roll a pick lock needs
}

/** A level's structures, in the order they were added. */
export const listStructures = (levelId: number): MapStructure[] => services.structures.structures(currentScope(), levelId as LevelId);
/** A door, with its level (for pick lock); not a door: none. */
export const getDoor = (id: number) => ((s) => (s?.kind === "door" ? s : undefined))(services.structures.structure(currentScope(), id as StructureId));
/** Opens or shuts a door; a locked door stays shut. */
export const setDoorOpen = (id: number, open: boolean) => services.structures.setDoorOpen(currentScope(), id as StructureId, open);
/** Locks (and shuts) or unlocks a door. */
export const setDoorLocked = (id: number, locked: boolean) => services.structures.setDoorLocked(currentScope(), id as StructureId, locked);
