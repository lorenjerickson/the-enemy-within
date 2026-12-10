import type { LevelId, MapTile, Structure, StructureId } from "@wanderlust/domain";
import type { CampaignScope, WorldScope } from "./scope.ts";

/** A structure as play sees it: the world's definition, the campaign's door state, and a level link's other end by name. */
export type PlacedStructure = Structure & { open: boolean; locked: boolean; targetName: string | null };
/** What the GM draws (the repository gives it its id; a door's name and lock come later). */
export type StructureFields = Pick<Structure, "kind" | "x1" | "y1" | "x2" | "y2" | "targetLevelId">;
export type StructureEnds = Pick<Structure, "x1" | "y1" | "x2" | "y2">;
export type Point = { x: number; y: number };
/** A placed tile with its picture's name and url. */
export type PlacedTile = MapTile & { name: string; url: string };
/** Where a tile goes, in grid cells (the top-left cell, and its size in cells). */
export type TileFields = Pick<MapTile, "assetId" | "col" | "row" | "cols" | "rows">;

/** Walls, doors, windows, stairs and level links on a level (the world's), with each door's state (the campaign's). */
export interface StructureRepository {
  /** In the order they were added. */
  structures(scope: CampaignScope, levelId: LevelId): PlacedStructure[];
  structure(scope: CampaignScope, id: StructureId): PlacedStructure | undefined;
  addStructure(scope: WorldScope, levelId: LevelId, s: StructureFields): StructureId;
  removeStructure(scope: WorldScope, id: StructureId): void;
  /** Returns how many went. */
  removeLevelStructures(scope: WorldScope, levelId: LevelId): number;
  setEnds(scope: WorldScope, id: StructureId, ends: StructureEnds): void;
  /** A door's name, for scripts (blank: its usual name). */
  renameStructure(scope: WorldScope, id: StructureId, name: string): void;
  /** The line now ends at the point; a second piece, the same in every way (a door's state too), runs on to the old end. */
  splitStructure(scope: CampaignScope, id: StructureId, at: Point): StructureId;
  /** A door's state in this campaign. */
  saveDoorState(scope: CampaignScope, id: StructureId, state: { open: boolean; locked: boolean }): void;
  setLockDc(scope: WorldScope, id: StructureId, dc: number): void;
  /** In the order they were placed. */
  tiles(scope: WorldScope, levelId: LevelId): PlacedTile[];
  tile(scope: WorldScope, id: number): PlacedTile | undefined;
  addTile(scope: WorldScope, levelId: LevelId, t: TileFields): number;
  moveTile(scope: WorldScope, id: number, col: number, row: number): void;
  removeTile(scope: WorldScope, id: number): void;
}

export interface StructuresService {
  structures(scope: CampaignScope, levelId: LevelId): PlacedStructure[];
  structure(scope: CampaignScope, id: StructureId): PlacedStructure | undefined;
  addStructure(scope: WorldScope, levelId: LevelId, s: StructureFields): StructureId;
  removeStructure(scope: WorldScope, id: StructureId): void;
  removeLevelStructures(scope: WorldScope, levelId: LevelId): number;
  /** A line made longer or shorter; level links don't move. */
  setEnds(scope: CampaignScope, id: StructureId, ends: StructureEnds): void;
  /** A door's name, for scripts (blank: its usual name). */
  renameStructure(scope: WorldScope, id: StructureId, name: string): void;
  /** Breaks a line in two at a point on it; returns the new piece. A level link, or a point at an end: none. */
  splitStructure(scope: CampaignScope, id: StructureId, at: Point): StructureId | null;
  /** Opens or shuts a door; a locked door stays shut. Not a door: nothing. */
  setDoorOpen(scope: CampaignScope, id: StructureId, open: boolean): void;
  /** Locks (and shuts) or unlocks a door. */
  setDoorLocked(scope: CampaignScope, id: StructureId, locked: boolean): void;
  /** What picking the door's lock needs: a whole number, at least 1. */
  setLockDc(scope: CampaignScope, id: StructureId, dc: number): void;
  tiles(scope: WorldScope, levelId: LevelId): PlacedTile[];
  tile(scope: WorldScope, id: number): PlacedTile | undefined;
  addTile(scope: WorldScope, levelId: LevelId, t: TileFields): number;
  moveTile(scope: WorldScope, id: number, col: number, row: number): void;
  removeTile(scope: WorldScope, id: number): void;
}

const isLevelLink = (s: Structure) => s.kind === "staircase";

export function structuresService(repo: StructureRepository): StructuresService {
  return {
    structures: (scope, levelId) => repo.structures(scope, levelId),
    structure: (scope, id) => repo.structure(scope, id),
    addStructure: (scope, levelId, s) => repo.addStructure(scope, levelId, s),
    removeStructure: (scope, id) => repo.removeStructure(scope, id),
    removeLevelStructures: (scope, levelId) => repo.removeLevelStructures(scope, levelId),
    setEnds: (scope, id, ends) => {
      const s = repo.structure(scope, id);
      if (s && !isLevelLink(s)) repo.setEnds(scope, id, ends);
    },
    renameStructure: (scope, id, name) => repo.renameStructure(scope, id, name),
    splitStructure: (scope, id, at) => {
      const s = repo.structure(scope, id);
      if (!s || isLevelLink(s)) return null;
      if ((at.x === s.x1 && at.y === s.y1) || (at.x === s.x2 && at.y === s.y2)) return null;
      return repo.splitStructure(scope, id, at);
    },
    setDoorOpen: (scope, id, open) => {
      const door = repo.structure(scope, id);
      if (door?.kind === "door" && !(open && door.locked)) repo.saveDoorState(scope, id, { open, locked: door.locked });
    },
    setDoorLocked: (scope, id, locked) => {
      const door = repo.structure(scope, id);
      if (door?.kind === "door") repo.saveDoorState(scope, id, { open: locked ? false : door.open, locked });
    },
    setLockDc: (scope, id, dc) => {
      if (repo.structure(scope, id)?.kind === "door") repo.setLockDc(scope, id, Math.max(1, Math.round(dc)));
    },
    tiles: (scope, levelId) => repo.tiles(scope, levelId),
    tile: (scope, id) => repo.tile(scope, id),
    addTile: (scope, levelId, t) => repo.addTile(scope, levelId, t),
    moveTile: (scope, id, col, row) => repo.moveTile(scope, id, col, row),
    removeTile: (scope, id) => repo.removeTile(scope, id),
  };
}
