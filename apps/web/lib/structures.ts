/**
 * Structures, doors and tiles for the app (productization Phase 2, M-B): the shapes pages and play pass about, with
 * plain ids. Types only for now; play's thin wrappers over services.structures come in B4b.
 */
import type { StructureKind } from "@/lib/maps";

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
