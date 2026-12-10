import type { CampaignId, RunId, WorldId } from "@wanderlust/domain";

/**
 * Where a service call applies (Loren, 2026-11-29: both ids on every service where they're relevant). A world's
 * definitions (catalogue, maps, media) take a WorldScope; anything a campaign plays (game time, tokens, story, sessions,
 * a map's state) takes a CampaignScope, which names its world too, so a repository can check the campaign is in it.
 * Until Phase 5 the SQLite repositories hold one world and one campaign: `SINGLE` is them, and the repositories refuse
 * any other.
 */
export type WorldScope = { worldId: WorldId };
export type CampaignScope = { worldId: WorldId; campaignId: CampaignId };
/** A run's: what its play reads and writes (its game state, its pinned campaign version). Built only at the boundary
 * (docs/work-areas.md, "Storage and scope rules"), never defaulted. */
export type RunScope = { worldId: WorldId; campaignId: CampaignId; runId: RunId };

/** Today's only world and campaign (SQLite, until Phase 5). */
export const SINGLE: CampaignScope = { worldId: 1 as WorldId, campaignId: 1 as CampaignId };

/** For SQLite repositories: anything but today's world and campaign is a mistake, not missing data. */
export function assertSingle(scope: WorldScope | CampaignScope): void {
  if (scope.worldId !== SINGLE.worldId || ("campaignId" in scope && scope.campaignId !== SINGLE.campaignId))
    throw new Error(`Only world ${SINGLE.worldId}, campaign ${SINGLE.campaignId} exist until PostgreSQL (Phase 5): got ${JSON.stringify(scope)}`);
}
