/**
 * Locations and levels for play's server code, through services.maps (productization Phase 2, M-A): plain ids in,
 * as play passes them about (a token's level_id). Not for client components (it reaches the database).
 */
import type { LevelId, LocationId } from "@tew/domain";
import { withPaths } from "@tew/services/maps";
import { currentScope, services } from "@/lib/services";

export const listLocations = () => withPaths(services.maps.locations(currentScope()));
export const listLevels = (locationId: number) => services.maps.levels(currentScope(), locationId as LocationId);
export const isGridlessLevel = (levelId: number) => services.maps.isGridless(currentScope(), levelId as LevelId);
export const isPortraitLevel = (levelId: number) => services.maps.isPortrait(currentScope(), levelId as LevelId);
/** A level's overall light, 0 (dark) .. 1 (full). */
export const getIllumination = (levelId: number) => services.maps.level(currentScope(), levelId as LevelId)?.illumination ?? 1;
/** The level the GM is looking at: the one they chose, else where the party is. */
export const getGmLevelId = (): number | undefined => services.maps.gmLevel(currentScope());
export const setGmViewLevel = (levelId: number | null) => services.maps.setGmViewLevel(currentScope(), levelId as LevelId | null);
/** Where the party is: the level of a party character's token. */
export const getCurrentLevelId = (): number | undefined => services.maps.partyLevel(currentScope());
