import type { ArtifactFields, ArtifactId, CampaignId, RunId, RunStatus, UserId, VersionId, WorldId } from "@wanderlust/domain";
import type { FoldedArtifact, LinkInput } from "./authoring.ts";
import type { Acting, Address, CampaignScope, RunScope, Scope, WorldScope } from "./scope.ts";

/** Worlds, campaigns and runs, and their layers (G0b M5, M7, M9, M13; G0d D7). */
export type WorldSummary = { id: WorldId; name: string; namingTheme: string | null; systemId: string; gmUserId: UserId };
export type CampaignSummary = { id: CampaignId; name: string; pinnedWorldVersionId: VersionId | null; pinnedWorldVersionNumber: number | null };
export type WatchedRun = { worldId: WorldId; campaignId: CampaignId; runId: RunId; runName: string; worldName: string; status: "not-started" | "in-session" | "between-sessions" | "ended"; session: number };
export type RunSummary = { id: RunId; campaignId: CampaignId; name: string; status: RunStatus; pinnedCampaignVersionId: VersionId | null };

/** F3c: one of a campaign's players (invited by its GM; joined once they accept; withdrawn if the GM took it back). */
export type CampaignPlayerRow = { userId: UserId; invitedBy: UserId; invitedAt: Date; joinedAt: Date | null; withdrawnAt: Date | null; characterId?: ArtifactId | null;
  /** C1c: when the GM approved their character here (null: waiting for the GM). */
  characterApprovedAt?: Date | null;
  /** F6a1: the run their character is in now (one at a time), and since when. */
  runId?: RunId | null; runJoinedAt?: Date | null;
  /** F6a1b: the run they're invited to play in (pending until their character joins it), and how it comes. */
  invitedTo?: (RunInvitation & { at: Date }) | null };
/** F3c: a campaign someone is invited to (or has joined), in any world; withdrawn invitations aren't listed. */
/** F3c2: a joined player's place in a campaign: their character once made, and their health roll (once). */
export type PlayerPlace = {
  characterId: ArtifactId | null; healthDice: string | null; healthRolls: number[] | null;
  /** F3c2b: the times for the character's short history. */
  invitedAt: Date; joinedAt: Date | null; healthRolledAt: Date | null; characterMadeAt: Date | null;
  /** C1c: when the GM approved their character (null: waiting for the GM). Only an approved character is admitted to a run. */
  characterApprovedAt: Date | null;
  /** The Tavern stash: what they've taken out of their character's gear, by item, kept for putting back. */
  stash: Record<string, number>;
  /** F6a1: the run their character is in now, and since when (null: none). */
  runId: RunId | null; runJoinedAt: Date | null;
  /** F6a1b: the run they're invited to play in, pending until their character joins it. */
  invitedTo: (RunInvitation & { at: Date }) | null;
};
/**
 * F6a1a: a player's character in the Tavern (Loren, 2026-12-16): theirs, in one world, any number per world; in a
 * campaign only while it takes part in one of its runs. Its sheet is an artifact per campaign it has played (its
 * loadouts); the first keeps its id.
 */
export type TavernCharacter = {
  worldId: WorldId; worldName: string; id: ArtifactId; userId: UserId; madeAt: Date;
  campaignId: CampaignId | null; runId: RunId | null; runName: string | null; runJoinedAt: Date | null;
  loadouts: { campaignId: CampaignId; artifactId: ArtifactId }[];
};
/** F6a1b: an invitation to play in one of the campaign's runs, and how the character comes (Loren, 2026-12-16). */
export type CharacterMode = "existing" | "new" | "either";
export type RunInvitation = { runId: RunId; mode: CharacterMode };
/** F6a1: a player whose character is in a run. */
export type RunPlayer = { userId: UserId; characterId: ArtifactId; joinedAt: Date };
export type InvitedCampaign = { worldId: WorldId; worldName: string; campaignId: CampaignId; campaignName: string; gmUserId: UserId; invitedAt: Date; joinedAt: Date | null };

/** What a user opened last (F1): each level kept until another of that level is opened. */
export type OpenedLast = { worldId: WorldId | null; campaignId: CampaignId | null; runId: RunId | null };

export interface ScopesRepository {
  /** A GM makes a world, with its world layer; the answer is the new world's scope, as its GM. */
  /** W1: on a system (a shared system's id); Turn of the Century when none is named. */
  createWorld(gm: UserId, name: string, namingTheme?: string | null, systemId?: string): Promise<WorldScope>;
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
  /**
   * F3c: the campaign's GM invites an account to play in it. Inviting again changes nothing, unless it was withdrawn:
   * then it's a new invitation. GM only; not found for no account.
   */
  invitePlayer(scope: CampaignScope, user: UserId, toRun?: RunInvitation): Promise<void>;
  /** F3c: the GM takes back an invitation not yet accepted; refused ("joined") once they've joined. GM only. */
  withdrawPlayer(scope: CampaignScope, user: UserId): Promise<void>;
  /** C1c: the GM approves a player's character in this campaign, so it can be admitted to a run; refused ("no-character") without one. GM only. */
  approveCharacter(scope: CampaignScope, user: UserId): Promise<void>;
  /** F3c: the campaign's players, for its GM, oldest invitation first. */
  campaignPlayers(scope: CampaignScope): Promise<CampaignPlayerRow[]>;
  /** F3c: the campaigns this user is invited to or has joined, in any world (not withdrawn), by campaign name. */
  invitedTo(user: UserId): Promise<InvitedCampaign[]>;
  /** F3c: the user accepts an invitation to the campaign (joining again changes nothing); not found if not invited. */
  joinCampaign(user: UserId, campaign: CampaignId): Promise<void>;
  /** F3c2: the player's own place in the campaign (scope proved as a joined player). */
  myPlace(scope: CampaignScope): Promise<PlayerPlace>;
  /** F3c2: records the player's health roll for their character: once only (refused "rolled" after). */
  recordHealthRoll(scope: CampaignScope, dice: string, rolls: number[]): Promise<PlayerPlace>;
  /**
   * F3c2: the player makes their character in the campaign's layer, authored by them (decision 7): refused "made" if
   * they have one, "not-rolled" before their health roll (a system that has none says `unrolled`). The fields and links are the API's (checked as any artifact's).
   */
  createPlayerCharacter(scope: CampaignScope, input: { fields: ArtifactFields; links?: LinkInput[]; unrolled?: boolean }): Promise<FoldedArtifact>;
  /**
   * F6a1b: brings one of the player's Tavern characters in this world (not taking part in a campaign) into this
   * campaign as their character here, keeping its health roll: its loadout here if it has played this campaign, else a
   * new one made from `input` (its sheet with the old campaign's own content taken off, the player's choices added).
   */
  bringCharacter(scope: CampaignScope, character: ArtifactId, input: { fields: ArtifactFields; links?: LinkInput[] } | null): Promise<FoldedArtifact>;
  /** F6a1b: the health roll a Tavern character keeps (the player's own, in this world). */
  tavernHealth(scope: CampaignScope, character: ArtifactId): Promise<{ dice: string; rolls: number[] } | null>;
  /**
   * F3c2b: the player changes their own character (none other: forbidden), over revision `base` (conflict if it moved
   * on). The fields given replace theirs; the links given replace the visible ones, and the GM's own links stay.
   */
  changePlayerCharacter(scope: CampaignScope, id: ArtifactId, base: number, change: { fields?: ArtifactFields; links?: LinkInput[]; stash?: Record<string, number> }): Promise<FoldedArtifact>;
  /**
   * F6a1: the player's character joins a run of the campaign: refused "no-character" before they've made it, "ended"
   * for an ended run, "in-a-run" while it's in another run (one at a time); joining the run it's in changes nothing.
   * Not found for a run of another campaign.
   */
  joinRun(scope: CampaignScope, run: RunId): Promise<PlayerPlace>;
  /** F6a1: the player's character leaves its run: refused "in-session" while a session is being played; null if in none. */
  leaveRun(scope: CampaignScope): Promise<RunId | null>;
  /** F6a1: the run's GM takes a player's character out of the run (no change if it isn't in it). GM only. */
  removeFromRun(scope: RunScope, user: UserId): Promise<ArtifactId | null>;
  /** F6a1a: the player's Tavern: their characters in every world, newest first. */
  myTavern(user: UserId): Promise<TavernCharacter[]>;
  /** F6a1: the players whose characters are in the run, first joined first; for its GM and its players. */
  runPlayers(scope: RunScope): Promise<RunPlayer[]>;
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
