import type { Character, CharacterId, CreatureId, RankId, UserId } from "@tew/domain";
import type { CampaignScope, WorldScope } from "./scope.ts";

/** A character as a campaign sees it: who they are (theirs, carried from campaign to campaign), the creature they started from by name, and whether they're in this campaign's party (until campaign membership, P2-T). */
export type CampaignCharacter = Character & { startedFromName: string | null; inParty: boolean };
/** What the GM writes on a character's sheet (the repository gives it its id and world). */
export type CharacterFields = Omit<Character, "id" | "worldId" | "playerId" | "rankId" | "tags" | "currentHealth">;

/** Characters (the world's, each owned by a player), with whether each is in the campaign's party. */
export interface CharacterRepository {
  /** By name. */
  characters(scope: CampaignScope): CampaignCharacter[];
  character(scope: CampaignScope, id: CharacterId): CampaignCharacter | undefined;
  /** Adds (id null; started from a creature, or none) or saves what's on the sheet. */
  saveCharacter(scope: WorldScope, id: CharacterId | null, startedFrom: CreatureId | null, c: CharacterFields): CharacterId;
  removeCharacter(scope: WorldScope, id: CharacterId): void;
  setPlayer(scope: WorldScope, id: CharacterId, playerId: UserId | null): void;
  setRank(scope: WorldScope, id: CharacterId, rankId: RankId | null): void;
  setInParty(scope: CampaignScope, id: CharacterId, inParty: boolean): void;
}

export interface CharactersService {
  characters(scope: CampaignScope): CampaignCharacter[];
  character(scope: CampaignScope, id: CharacterId): CampaignCharacter | undefined;
  saveCharacter(scope: WorldScope, id: CharacterId | null, startedFrom: CreatureId | null, c: CharacterFields): CharacterId;
  removeCharacter(scope: WorldScope, id: CharacterId): void;
  setPlayer(scope: WorldScope, id: CharacterId, playerId: UserId | null): void;
  setRank(scope: WorldScope, id: CharacterId, rankId: RankId | null): void;
  setInParty(scope: CampaignScope, id: CharacterId, inParty: boolean): void;
  /** A player's characters, by name. */
  charactersOf(scope: CampaignScope, playerId: UserId): CampaignCharacter[];
  /** The party (ticked "In the party"), by name. */
  party(scope: CampaignScope): CampaignCharacter[];
  /** Who holds a rank. */
  atRank(scope: CampaignScope, rankId: RankId): CampaignCharacter[];
}

export function charactersService(repo: CharacterRepository): CharactersService {
  return {
    characters: (scope) => repo.characters(scope),
    character: (scope, id) => repo.character(scope, id),
    saveCharacter: (scope, id, startedFrom, c) => repo.saveCharacter(scope, id, startedFrom, c),
    removeCharacter: (scope, id) => repo.removeCharacter(scope, id),
    setPlayer: (scope, id, playerId) => repo.setPlayer(scope, id, playerId),
    setRank: (scope, id, rankId) => repo.setRank(scope, id, rankId),
    setInParty: (scope, id, inParty) => repo.setInParty(scope, id, inParty),
    charactersOf: (scope, playerId) => repo.characters(scope).filter((c) => c.playerId === playerId),
    party: (scope) => repo.characters(scope).filter((c) => c.inParty),
    atRank: (scope, rankId) => repo.characters(scope).filter((c) => c.rankId === rankId),
  };
}
