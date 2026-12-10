import type { HazardId, LevelId } from "@wanderlust/domain";
import type { Exposures } from "@wanderlust/engine/exposure";
import type { Hazard } from "@wanderlust/engine/hazards";
import type { CampaignScope } from "./scope.ts";

/** A hazard on its level: the world's definition (or one left in play) with the campaign's state (deactivated, found…). */
export type PlacedHazard = Hazard & { levelId: LevelId };
/** A hazard as it's written: everything but its id and level. */
export type HazardFields = Omit<Hazard, "id">;

/** Hazards on levels. Until Phase 5 a hazard's definition and its campaign state are stored together. */
export interface HazardRepository {
  /** A level's hazards that haven't run out by `now` (game minutes), in the order they were made. */
  hazards(scope: CampaignScope, levelId: LevelId, now: number): PlacedHazard[];
  /** Every level's hazards that haven't run out. */
  everyHazard(scope: CampaignScope, now: number): PlacedHazard[];
  hazard(scope: CampaignScope, id: HazardId): PlacedHazard | undefined;
  addHazard(scope: CampaignScope, levelId: LevelId, h: HazardFields): HazardId;
  saveHazard(scope: CampaignScope, id: HazardId, h: HazardFields): void;
  removeHazard(scope: CampaignScope, id: HazardId): void;
  /** Those run out by `now`. */
  runOut(scope: CampaignScope, now: number): HazardId[];
  /** Who on a level is exposed to lingering harm (burning, poisoned…), and to what (the campaign's). */
  exposures(scope: CampaignScope, levelId: LevelId): Exposures;
  saveExposures(scope: CampaignScope, levelId: LevelId, all: Exposures): void;
  /** Levels where someone is still exposed. */
  exposedLevels(scope: CampaignScope): LevelId[];
}

/** What the hazards service needs from elsewhere: the game clock, and ending a hazard's effects on whoever is in it. */
export interface HazardPorts {
  now(scope: CampaignScope): number;
  /** Its effects on whoever is inside end as if they'd left (E6-5). */
  endEffects(scope: CampaignScope, id: HazardId): void;
}

export interface HazardsService {
  hazards(scope: CampaignScope, levelId: LevelId): PlacedHazard[];
  hazard(scope: CampaignScope, id: HazardId): PlacedHazard | undefined;
  /** Hazards that have run out go first (their effects end as if left). */
  addHazard(scope: CampaignScope, levelId: LevelId, h: HazardFields): HazardId;
  saveHazard(scope: CampaignScope, id: HazardId, h: HazardFields): void;
  /** Its effects end as if left. */
  removeHazard(scope: CampaignScope, id: HazardId): void;
  /** Deactivating ends its effects as if left. */
  setDeactivated(scope: CampaignScope, id: HazardId, deactivated: boolean): void;
  /** A hidden hazard is found (players see it from now on); any other stays as it is. */
  setFound(scope: CampaignScope, id: HazardId): void;
  /** Hazards on any level that a script condition activates or deactivates. */
  scriptedHazards(scope: CampaignScope): PlacedHazard[];
  exposures(scope: CampaignScope, levelId: LevelId): Exposures;
  /** Those no longer exposed to anything are dropped. */
  saveExposures(scope: CampaignScope, levelId: LevelId, all: Exposures): void;
  exposedLevels(scope: CampaignScope): LevelId[];
}

const fields = ({ id: _id, levelId: _l, ...h }: PlacedHazard): HazardFields => h;

export function hazardsService(repo: HazardRepository, ports: HazardPorts): HazardsService {
  return {
    hazards: (scope, levelId) => repo.hazards(scope, levelId, ports.now(scope)),
    hazard: (scope, id) => repo.hazard(scope, id),
    addHazard: (scope, levelId, h) => {
      for (const id of repo.runOut(scope, ports.now(scope))) {
        ports.endEffects(scope, id);
        repo.removeHazard(scope, id);
      }
      return repo.addHazard(scope, levelId, h);
    },
    saveHazard: (scope, id, h) => repo.saveHazard(scope, id, h),
    removeHazard: (scope, id) => {
      ports.endEffects(scope, id);
      repo.removeHazard(scope, id);
    },
    setDeactivated: (scope, id, deactivated) => {
      const h = repo.hazard(scope, id);
      if (!h) return;
      repo.saveHazard(scope, id, { ...fields(h), deactivated: deactivated || undefined });
      if (deactivated) ports.endEffects(scope, id);
    },
    setFound: (scope, id) => {
      const h = repo.hazard(scope, id);
      if (!h || h.found || (h.visibility ?? "shown") !== "hidden") return;
      repo.saveHazard(scope, id, { ...fields(h), found: true });
    },
    exposures: (scope, levelId) => repo.exposures(scope, levelId),
    saveExposures: (scope, levelId, all) => repo.saveExposures(scope, levelId, new Map([...all].filter(([, l]) => l.length))),
    exposedLevels: (scope) => repo.exposedLevels(scope),
    scriptedHazards: (scope) => repo.everyHazard(scope, ports.now(scope)).filter((h) => !!h.activatesWhen || !!h.deactivatesWhen),
  };
}
