import type { Discovery, DiscoveryId, Objective, ObjectiveId, ObjectiveStatus } from "@tew/domain";
import type { CampaignScope } from "./scope.ts";

/** A discovery as written by the GM (the repository gives it its id and story). */
export type DiscoveryFields = Omit<Discovery, "id" | "storyId">;
/** An objective as written by the GM, with whom it's for (its status changes on its own: setObjectiveStatus). */
export type ObjectiveFields = Omit<Objective, "id" | "storyId" | "status">;
/** How a discovery relates to another (stored once per pair, seen from both). */
export type Link = { otherId: DiscoveryId; relation: "contradicts" | "reinforces" };

/**
 * A campaign's story, as stored: discoveries (what the party can learn) and objectives (what it's asked to do), all
 * written by the GM. Today each campaign has one story; Phase 5 stores several. What follows from them (who learns what,
 * what a settled objective sets off) is the story service's (C3).
 * Contract: contracts/story.ts.
 */
export interface StoryRepository {
  /** By title. */
  discoveries(scope: CampaignScope): Discovery[];
  discovery(scope: CampaignScope, id: DiscoveryId): Discovery | undefined;
  /** Adds (id null) or replaces a discovery; returns its id. */
  saveDiscovery(scope: CampaignScope, id: DiscoveryId | null, d: DiscoveryFields): DiscoveryId;
  /** Marks it found (or not). */
  setFound(scope: CampaignScope, id: DiscoveryId, found: boolean): void;
  /** Removes it, its links, and any objective's reward pointing at it. */
  deleteDiscovery(scope: CampaignScope, id: DiscoveryId): void;
  links(scope: CampaignScope, id: DiscoveryId): Link[];
  /** Replaces a discovery's links (a link to itself is ignored). */
  setLinks(scope: CampaignScope, id: DiscoveryId, links: Link[]): void;

  /** By title. */
  objectives(scope: CampaignScope): Objective[];
  objective(scope: CampaignScope, id: ObjectiveId): Objective | undefined;
  /** Adds (id null, status open) or replaces an objective and whom it's for; returns its id. */
  saveObjective(scope: CampaignScope, id: ObjectiveId | null, o: ObjectiveFields): ObjectiveId;
  setObjectiveStatus(scope: CampaignScope, id: ObjectiveId, status: ObjectiveStatus): void;
  setObjectiveRevealed(scope: CampaignScope, id: ObjectiveId, revealed: boolean): void;
  /** Removes it, and any discovery's pointer to it. */
  deleteObjective(scope: CampaignScope, id: ObjectiveId): void;
}

