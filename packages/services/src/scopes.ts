import type { CampaignId, RunId, RunStatus, UserId, VersionId, WorldId } from "@wanderlust/domain";
import type { Acting, Address, CampaignScope, RunScope, Scope, WorldScope } from "./scope.ts";

/** Worlds, campaigns and runs, and their layers (G0b M5, M7, M9, M13; G0d D7). */
export type WorldSummary = { id: WorldId; name: string; namingTheme: string | null; gmUserId: UserId };
export type CampaignSummary = { id: CampaignId; name: string; pinnedWorldVersionId: VersionId | null };
export type RunSummary = { id: RunId; campaignId: CampaignId; name: string; status: RunStatus; pinnedCampaignVersionId: VersionId | null };

export interface ScopesRepository {
  /** A GM makes a world, with its world layer; the answer is the new world's scope, as its GM. */
  createWorld(gm: UserId, name: string, namingTheme?: string | null): Promise<WorldScope>;
  /** The worlds this user is the GM of (M5), by name. */
  worldsOf(gm: UserId): Promise<WorldSummary[]>;
  world(scope: Scope): Promise<WorldSummary>;
  /**
   * The world's GM makes a campaign, with its campaign layer, pinned to the world's latest published version (none if
   * there is none yet: then it sees no world artifacts until it's pinned). Forbidden for anyone but the world's GM.
   */
  createCampaign(scope: WorldScope, name: string): Promise<CampaignScope>;
  campaigns(scope: WorldScope): Promise<CampaignSummary[]>;
  campaign(scope: CampaignScope | RunScope): Promise<CampaignSummary>;
  /** The campaign's GM makes a run, with its run layer, pinned to the campaign's latest published version (or none). */
  createRun(scope: CampaignScope, name: string): Promise<RunScope>;
  runs(scope: CampaignScope): Promise<RunSummary[]>;
  /**
   * Proves an address for a user acting in a role, and returns its scope. Not found if any link of the chain is
   * missing or belongs elsewhere (a campaign of another world, a run of another campaign): the same answer either
   * way, so nothing outside the user's reach is confirmed to exist. Acting as GM: forbidden unless the user is the
   * world's GM. Other roles are proved by the chain only until G2 adds their rights.
   */
  prove(user: UserId, address: Address & { campaignId?: undefined; runId?: undefined }, as: Acting): Promise<WorldScope>;
  prove(user: UserId, address: Address & { campaignId: CampaignId; runId?: undefined }, as: Acting): Promise<CampaignScope>;
  prove(user: UserId, address: Address & { campaignId: CampaignId; runId: RunId }, as: Acting): Promise<RunScope>;
}
