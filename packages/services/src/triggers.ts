import type { LevelId, TriggerId } from "@wanderlust/domain";
import type { MapTrigger } from "@wanderlust/engine/triggers";
import type { TrapArea } from "@wanderlust/engine/traps";
import type { CampaignScope, WorldScope } from "./scope.ts";

/**
 * A map trigger as play sees it: the world's definition with the campaign's state (whom it has fired for, whether it
 * has been found), on its level. (The domain's `place` — location, level and area as one — comes with hazards', M-E.)
 */
export type PlacedTrigger = MapTrigger & { levelId: LevelId };
/** What the GM sets on a trigger after placing it. */
export type TriggerSettings = Pick<MapTrigger, "name" | "firesWhen" | "who" | "often" | "outcomes" | "interact" | "visibility" | "findDc">;

/** Map triggers on a level (the world's), with whom each has fired for and whether it's found (the campaign's). */
export interface TriggerRepository {
  /** In the order they were placed. A new one fires on entering, once, for anyone, doing nothing; shown to the GM only. */
  triggers(scope: CampaignScope, levelId: LevelId): PlacedTrigger[];
  trigger(scope: CampaignScope, id: TriggerId): PlacedTrigger | undefined;
  addTrigger(scope: WorldScope, levelId: LevelId, area: TrapArea, name: string): TriggerId;
  saveTrigger(scope: WorldScope, id: TriggerId, settings: TriggerSettings): void;
  removeTrigger(scope: WorldScope, id: TriggerId): void;
  saveFiredFor(scope: CampaignScope, id: TriggerId, firedFor: number[]): void;
  setFound(scope: CampaignScope, id: TriggerId, found: boolean): void;
}

export interface TriggersService {
  triggers(scope: CampaignScope, levelId: LevelId): PlacedTrigger[];
  trigger(scope: CampaignScope, id: TriggerId): PlacedTrigger | undefined;
  addTrigger(scope: WorldScope, levelId: LevelId, area: TrapArea, name?: string): TriggerId;
  saveTrigger(scope: WorldScope, id: TriggerId, settings: TriggerSettings): void;
  removeTrigger(scope: WorldScope, id: TriggerId): void;
  /** It fired for a token (remembered once). */
  markFired(scope: CampaignScope, id: TriggerId, tokenId: number): void;
  /** Re-armed: whom it has fired for is forgotten. */
  rearm(scope: CampaignScope, id: TriggerId): void;
  /** A hidden trigger found (a Search beat its DC, or someone set it off): players see it from now on. */
  setFound(scope: CampaignScope, id: TriggerId, found: boolean): void;
}

export function triggersService(repo: TriggerRepository): TriggersService {
  return {
    triggers: (scope, levelId) => repo.triggers(scope, levelId),
    trigger: (scope, id) => repo.trigger(scope, id),
    addTrigger: (scope, levelId, area, name = "Trigger") => repo.addTrigger(scope, levelId, area, name),
    saveTrigger: (scope, id, settings) => repo.saveTrigger(scope, id, settings),
    removeTrigger: (scope, id) => repo.removeTrigger(scope, id),
    markFired: (scope, id, tokenId) => {
      const t = repo.trigger(scope, id);
      if (t && !t.firedFor.includes(tokenId)) repo.saveFiredFor(scope, id, [...t.firedFor, tokenId]);
    },
    rearm: (scope, id) => repo.saveFiredFor(scope, id, []),
    setFound: (scope, id, found) => repo.setFound(scope, id, found),
  };
}
