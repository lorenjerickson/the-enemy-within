/**
 * Map triggers for play's server code, through services.triggers (productization Phase 2, M-D): plain ids in, as play
 * passes them about (a token's level_id). Not for client components (it reaches the database); they use lib/triggers.ts.
 */
import type { LevelId, TriggerId } from "@tew/domain";
import { currentScope, services } from "@/lib/services";

/** A level's map triggers, in the order they were placed. */
export const listMapTriggers = (levelId: number) => services.triggers.triggers(currentScope(), levelId as LevelId);
/** A hidden trigger is found: players see it from now on. */
export const setMapTriggerFound = (id: number, found = true) => services.triggers.setFound(currentScope(), id as TriggerId, found);
/** It fired for a token (remembered once). */
export const markMapTriggerSprung = (id: number, tokenId: number) => services.triggers.markFired(currentScope(), id as TriggerId, tokenId);
