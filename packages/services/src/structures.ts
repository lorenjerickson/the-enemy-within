import type { LevelId, Structure, StructureId } from "@tew/domain";
import type { CampaignScope, WorldScope } from "./scope.ts";

/** A structure as play sees it: the world's definition, the campaign's door state, and a level link's other end by name. */
export type PlacedStructure = Structure & { open: boolean; locked: boolean; targetName: string | null };
/** What the GM draws (the repository gives it its id; a door's name and lock come later). */
export type StructureFields = Pick<Structure, "kind" | "x1" | "y1" | "x2" | "y2" | "targetLevelId">;
export type StructureEnds = Pick<Structure, "x1" | "y1" | "x2" | "y2">;
export type Point = { x: number; y: number };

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
  /** The line now ends at the point; a second piece, the same in every way (a door's state too), runs on to the old end. */
  splitStructure(scope: CampaignScope, id: StructureId, at: Point): StructureId;
}

export interface StructuresService {
  structures(scope: CampaignScope, levelId: LevelId): PlacedStructure[];
  structure(scope: CampaignScope, id: StructureId): PlacedStructure | undefined;
  addStructure(scope: WorldScope, levelId: LevelId, s: StructureFields): StructureId;
  removeStructure(scope: WorldScope, id: StructureId): void;
  removeLevelStructures(scope: WorldScope, levelId: LevelId): number;
  /** A line made longer or shorter; level links don't move. */
  setEnds(scope: CampaignScope, id: StructureId, ends: StructureEnds): void;
  /** Breaks a line in two at a point on it; returns the new piece. A level link, or a point at an end: none. */
  splitStructure(scope: CampaignScope, id: StructureId, at: Point): StructureId | null;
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
    splitStructure: (scope, id, at) => {
      const s = repo.structure(scope, id);
      if (!s || isLevelLink(s)) return null;
      if ((at.x === s.x1 && at.y === s.y1) || (at.x === s.x2 && at.y === s.y2)) return null;
      return repo.splitStructure(scope, id, at);
    },
  };
}
