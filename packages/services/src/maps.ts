import type { Level, LevelId, Location, LocationId, MapLayer, PartyStart } from "@wanderlust/domain";
import type { CampaignScope, WorldScope } from "./scope.ts";

/** A location as written by the GM (the repository gives it its id and world). */
export type LocationFields = Pick<Location, "parentId" | "name" | "description">;
/** What can be set on a level after it's made: how it's drawn and lit, and how figures stand on it. */
export type LevelSettings = Partial<Pick<Level, "background" | "mapImage" | "grid" | "templateColors" | "illumination" | "figureHeight" | "hideWalls">>;

/** Locations and their levels (the world's), where the party starts, and which level the GM is looking at (the campaign's). */
export interface MapRepository {
  /** Parents before their children, then by name. */
  locations(scope: WorldScope): Location[];
  location(scope: WorldScope, id: LocationId): Location | undefined;
  saveLocation(scope: WorldScope, id: LocationId | null, l: LocationFields): LocationId;
  /** Top level first; a location always has at least one (a "Ground" is made if it has none). */
  levels(scope: WorldScope, locationId: LocationId): Level[];
  level(scope: WorldScope, levelId: LevelId): Level | undefined;
  /** On top, or above / below another of its levels. */
  addLevel(scope: WorldScope, locationId: LocationId, name: string, relativeTo?: { levelId: LevelId; where: "above" | "below" }): LevelId;
  removeLevel(scope: WorldScope, levelId: LevelId): void;
  saveLevelSettings(scope: WorldScope, levelId: LevelId, settings: LevelSettings): void;
  setLayerHidden(scope: WorldScope, levelId: LevelId, layer: MapLayer, hidden: boolean): void;
  partyStart(scope: WorldScope): PartyStart | undefined;
  savePartyStart(scope: WorldScope, start: PartyStart | null): void;
  /** The level the GM chose to look at, if any. */
  gmViewLevel(scope: CampaignScope): LevelId | undefined;
  setGmViewLevel(scope: CampaignScope, levelId: LevelId | null): void;
  /** Where the party is: the level of a party character's token, if any. */
  partyLevel(scope: CampaignScope): LevelId | undefined;
}

export interface MapsService {
  locations(scope: WorldScope): Location[];
  location(scope: WorldScope, id: LocationId): Location | undefined;
  /** Adds (id null) or saves a location; its parent must exist and can't be itself or inside it. */
  saveLocation(scope: WorldScope, id: LocationId | null, l: LocationFields): LocationId;
  levels(scope: WorldScope, locationId: LocationId): Level[];
  level(scope: WorldScope, levelId: LevelId): Level | undefined;
  /** Gridless: positions anywhere, distances in straight lines. */
  isGridless(scope: WorldScope, levelId: LevelId): boolean;
  /** Side-on (portrait): figures stand on floors. */
  isPortrait(scope: WorldScope, levelId: LevelId): boolean;
  /** On top, or above / below another of its levels. */
  addLevel(scope: WorldScope, locationId: LocationId, name: string, relativeTo?: { levelId: LevelId; where: "above" | "below" }): LevelId;
  removeLevel(scope: WorldScope, levelId: LevelId): void;
  saveLevelSettings(scope: WorldScope, levelId: LevelId, settings: LevelSettings): void;
  setLayerHidden(scope: WorldScope, levelId: LevelId, layer: MapLayer, hidden: boolean): void;
  partyStart(scope: WorldScope): PartyStart | undefined;
  savePartyStart(scope: WorldScope, start: PartyStart | null): void;
  setGmViewLevel(scope: CampaignScope, levelId: LevelId | null): void;
  /** The level the GM is looking at: the one they chose, else where the party is. */
  gmLevel(scope: CampaignScope): LevelId | undefined;
  /** Where the party is: the level of a party character's token, if any. */
  partyLevel(scope: CampaignScope): LevelId | undefined;
}

export function mapsService(repo: MapRepository): MapsService {
  return {
    locations: (scope) => repo.locations(scope),
    location: (scope, id) => repo.location(scope, id),
    saveLocation: (scope, id, l) => {
      if (l.parentId !== null) {
        const all = repo.locations(scope);
        if (!all.some((x) => x.id === l.parentId)) throw new Error("Unknown parent location");
        for (let at: LocationId | null = l.parentId; at !== null; at = all.find((x) => x.id === at)?.parentId ?? null)
          if (at === id) throw new Error("A location cannot be inside itself");
      }
      return repo.saveLocation(scope, id, l);
    },
    levels: (scope, locationId) => repo.levels(scope, locationId),
    level: (scope, levelId) => repo.level(scope, levelId),
    isGridless: (scope, levelId) => !!repo.level(scope, levelId)?.grid.gridless,
    isPortrait: (scope, levelId) => repo.level(scope, levelId)?.mapImage.perspective === "portrait",
    addLevel: (scope, locationId, name, relativeTo) => repo.addLevel(scope, locationId, name, relativeTo),
    removeLevel: (scope, levelId) => repo.removeLevel(scope, levelId),
    saveLevelSettings: (scope, levelId, settings) => repo.saveLevelSettings(scope, levelId, settings),
    setLayerHidden: (scope, levelId, layer, hidden) => repo.setLayerHidden(scope, levelId, layer, hidden),
    partyStart: (scope) => repo.partyStart(scope),
    savePartyStart: (scope, start) => repo.savePartyStart(scope, start),
    setGmViewLevel: (scope, levelId) => repo.setGmViewLevel(scope, levelId),
    gmLevel: (scope) => repo.gmViewLevel(scope) ?? repo.partyLevel(scope),
    partyLevel: (scope) => repo.partyLevel(scope),
  };
}

/** Each location with its ancestry ("North America › United States"), sorted as they read in a list. */
export function withPaths(locations: Location[]): (Location & { path: string })[] {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const path = (l: Location, seen = new Set<LocationId>()): string[] => {
    const parent = l.parentId !== null ? byId.get(l.parentId) : undefined;
    if (!parent || seen.has(parent.id)) return [];
    seen.add(parent.id);
    return [...path(parent, seen), parent.name];
  };
  return locations.map((l) => ({ ...l, path: path(l).join(" › ") })).sort((a, b) => `${a.path} › ${a.name}`.localeCompare(`${b.path} › ${b.name}`));
}
