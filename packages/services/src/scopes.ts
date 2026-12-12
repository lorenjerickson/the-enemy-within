import type { CampaignId, RunId, RunStatus, UserId, VersionId, WorldId } from "@wanderlust/domain";
import type { Acting, Address, CampaignScope, RunScope, Scope, WorldScope } from "./scope.ts";

/** Worlds, campaigns and runs, and their layers (G0b M5, M7, M9, M13; G0d D7). */
export type WorldSummary = { id: WorldId; name: string; namingTheme: string | null; gmUserId: UserId };
export type CampaignSummary = { id: CampaignId; name: string; pinnedWorldVersionId: VersionId | null; pinnedWorldVersionNumber: number | null };
export type WatchedRun = { worldId: WorldId; campaignId: CampaignId; runId: RunId; runName: string; worldName: string; status: "not-started" | "in-session" | "between-sessions" | "ended"; session: number };
export type RunSummary = { id: RunId; campaignId: CampaignId; name: string; status: RunStatus; pinnedCampaignVersionId: VersionId | null };

/** What a user opened last (F1): each level kept until another of that level is opened. */
export type OpenedLast = { worldId: WorldId | null; campaignId: CampaignId | null; runId: RunId | null };

export interface ScopesRepository {
  /** A GM makes a world, with its world layer; the answer is the new world's scope, as its GM. */
  createWorld(gm: UserId, name: string, namingTheme?: string | null): Promise<WorldScope>;
  /** The worlds this user is the GM of (M5), by name. */
  worldsOf(gm: UserId): Promise<WorldSummary[]>;
  /** The runs a spectator has been let watch, in any world (G4: their home page lists them). */
  watching(user: UserId): Promise<WatchedRun[]>;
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
   * The run's GM admits someone with the spectator role to watch it (M4); admitting again changes nothing. Forbidden
   * for anyone but the world's GM; refused ("not-a-spectator") for an account without the role; not found for no account.
   */
  admitSpectator(scope: RunScope, user: UserId): Promise<void>;
  /** The world's GM renames the world, campaign or run the scope names (F1). */
  rename(scope: WorldScope | CampaignScope | RunScope, name: string): Promise<void>;
  /** Moves a run's pin to one of its campaign's published versions (F1: through a run event, runs.ts); not found otherwise. */
  repin(scope: RunScope, campaignVersion: VersionId): Promise<void>;
  /** Records what the user opened (F1, A6): the levels given replace the ones kept; the others stay. */
  open(user: UserId, opened: Partial<OpenedLast> & { worldId: WorldId }): Promise<void>;
  /** What the user opened last, each level; all null if nothing yet. */
  openedLast(user: UserId): Promise<OpenedLast>;
  /**
   * F2a: claims the world's one copy of the starter library (Loren, 2026-12-12): true for the one call that gets it
   * (the world never had it), false ever after, so the GM's deletions stay deleted. GM only.
   */
  claimStarterEffects(scope: WorldScope): Promise<boolean>;
  /** The run's GM takes a spectator's admission away (no change if there was none). */
  removeSpectator(scope: RunScope, user: UserId): Promise<void>;
  /** Who is admitted to watch the run, for its GM. */
  spectators(scope: RunScope): Promise<UserId[]>;
  /**
   * Proves an address for a user acting in a role, and returns its scope. Not found if any link of the chain is
   * missing or belongs elsewhere (a campaign of another world, a run of another campaign): the same answer either
   * way, so nothing outside the user's reach is confirmed to exist. Lacking the standing for the role: forbidden if
   * the user has some standing in the world (its GM, an admitted spectator), not found if none. Every role is checked against the user's standing there (G2: access.ts actingRefusal).
   */
  prove(user: UserId, address: Address & { campaignId?: undefined; runId?: undefined }, as: Acting): Promise<WorldScope>;
  prove(user: UserId, address: Address & { campaignId: CampaignId; runId?: undefined }, as: Acting): Promise<CampaignScope>;
  prove(user: UserId, address: Address & { campaignId: CampaignId; runId: RunId }, as: Acting): Promise<RunScope>;
}
