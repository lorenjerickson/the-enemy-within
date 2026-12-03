import type { LevelId, Light, LightId } from "@tew/domain";
import type { CampaignScope, WorldScope } from "./scope.ts";

/** A light as play sees it: the world's definition with whether it's switched on in this campaign. */
export type PlacedLight = Light & { on: boolean };
/** What the GM places (the repository gives it its id and a name). */
export type LightFields = Pick<Light, "kind" | "x" | "y" | "radius" | "angle" | "spread" | "flicker">;

/** Lights on a level (the world's), with whether each is on (the campaign's). */
export interface MapThingsRepository {
  /** In the order they were placed; new ones start on. */
  lights(scope: CampaignScope, levelId: LevelId): PlacedLight[];
  light(scope: CampaignScope, id: LightId): PlacedLight | undefined;
  addLight(scope: WorldScope, levelId: LevelId, l: LightFields): LightId;
  saveLight(scope: WorldScope, id: LightId, l: Pick<Light, "radius" | "flicker">): void;
  renameLight(scope: WorldScope, id: LightId, name: string): void;
  setLightOn(scope: CampaignScope, id: LightId, on: boolean): void;
  removeLight(scope: WorldScope, id: LightId): void;
}

export interface MapThingsService {
  lights(scope: CampaignScope, levelId: LevelId): PlacedLight[];
  light(scope: CampaignScope, id: LightId): PlacedLight | undefined;
  /** A light reaches at least half a cell. */
  addLight(scope: WorldScope, levelId: LevelId, l: LightFields): LightId;
  saveLight(scope: WorldScope, id: LightId, l: Pick<Light, "radius" | "flicker">): void;
  renameLight(scope: WorldScope, id: LightId, name: string): void;
  setLightOn(scope: CampaignScope, id: LightId, on: boolean): void;
  removeLight(scope: WorldScope, id: LightId): void;
}

const reach = (radius: number) => Math.max(0.5, radius);

export function mapThingsService(repo: MapThingsRepository): MapThingsService {
  return {
    lights: (scope, levelId) => repo.lights(scope, levelId),
    light: (scope, id) => repo.light(scope, id),
    addLight: (scope, levelId, l) => repo.addLight(scope, levelId, { ...l, radius: reach(l.radius) }),
    saveLight: (scope, id, l) => repo.saveLight(scope, id, { ...l, radius: reach(l.radius) }),
    renameLight: (scope, id, name) => repo.renameLight(scope, id, name),
    setLightOn: (scope, id, on) => repo.setLightOn(scope, id, on),
    removeLight: (scope, id) => repo.removeLight(scope, id),
  };
}
