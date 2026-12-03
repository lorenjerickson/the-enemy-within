import type { Attributes, Character, CharacterId, CreatureId, Health, RankId, UserId } from "@tew/domain";
import { rollDice } from "@tew/engine/dice";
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
  saveHealth(scope: WorldScope, id: CharacterId, health: Health): void;
  /** What a script may change: attributes and tags. */
  saveScriptState(scope: WorldScope, id: CharacterId, state: { attributes: Attributes; tags: string[] }): void;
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
  /** Their health; the first time, the maximum is rolled from their health formula (and kept), current at the maximum. */
  health(scope: CampaignScope, id: CharacterId): Health | null;
  /** Whole numbers; maximum and temporary at least 0. */
  saveHealth(scope: WorldScope, id: CharacterId, health: Health): void;
  saveScriptState(scope: WorldScope, id: CharacterId, state: { attributes: Attributes; tags: string[] }): void;
}

const whole = (h: Health): Health => ({ current: Math.round(h.current), maximum: Math.max(0, Math.round(h.maximum)), temporary: Math.max(0, Math.round(h.temporary)) });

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
    health: (scope, id) => {
      const c = repo.character(scope, id);
      if (!c) return null;
      if (c.currentHealth) return c.currentHealth;
      const maximum = Math.max(0, rollDice(c.health || "0"));
      const rolled = { current: maximum, maximum, temporary: 0 };
      repo.saveHealth(scope, id, rolled);
      return rolled;
    },
    saveHealth: (scope, id, h) => repo.saveHealth(scope, id, whole(h)),
    saveScriptState: (scope, id, state) => repo.saveScriptState(scope, id, state),
  };
}
