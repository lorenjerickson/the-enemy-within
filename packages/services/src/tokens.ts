/**
 * Tokens on map levels (productization Phase 2, P2-6b): placing creatures and characters, moving them, taking them to
 * another level, removing them.
 */
import { Allegiance, type CharacterId, type CreatureId, type LevelId, type TokenId } from "@wanderlust/domain";
import { numberedNames } from "@wanderlust/engine/containers";
import type { CampaignScope } from "./scope.ts";

/** A token as the map shows it: who it is (a creature or a character), where, and its art. */
export type MapToken = {
  id: TokenId;
  levelId: LevelId;
  creatureId: CreatureId | null;
  characterId: CharacterId | null;
  name: string;
  image: string | null;
  col: number;
  row: number;
  hp: number | null; // creature tokens only; characters use their own
  currentHealth: number | null; // whoever it is: the creature token's or the character's (null: not rolled yet)
  tokenOverhead: string | null;
  tokenSide: string | null;
  height: number; // metres
  allegiance: string | null; // as the GM set it (null: by kind)
  playerName: string | null; // a character's player
};

/** Who a token is. */
export type Who = { creatureId: CreatureId } | { characterId: CharacterId };

export interface TokenRepository {
  /** A level's tokens, in the order they were placed. */
  tokens(scope: CampaignScope, levelId: LevelId): MapToken[];
  token(scope: CampaignScope, id: TokenId): MapToken | undefined;
  addToken(scope: CampaignScope, levelId: LevelId, who: Who, col: number, row: number): TokenId;
  /** Puts a token at a cell, on the same level or another. */
  moveToken(scope: CampaignScope, id: TokenId, levelId: LevelId, col: number, row: number): void;
  removeToken(scope: CampaignScope, id: TokenId): void;
  setAllegiance(scope: CampaignScope, id: TokenId, allegiance: Allegiance | null): void;
}

/** What tokens' moves set off elsewhere. */
export interface TokenPorts {
  /** A character's token stood somewhere: it saw from there. */
  sighted(scope: CampaignScope, id: TokenId): void;
  /** A token left a level: it leaves the encounter there. */
  leftLevel(scope: CampaignScope, id: TokenId, levelId: LevelId): void;
}

export interface TokensService {
  tokens(scope: CampaignScope, levelId: LevelId): MapToken[];
  token(scope: CampaignScope, id: TokenId): MapToken | undefined;
  /** Places a creature; its health is rolled the first time it's needed. */
  placeCreature(scope: CampaignScope, levelId: LevelId, creatureId: CreatureId, col: number, row: number): TokenId;
  /** Places a character: one token per level, so placing it again on a level moves it there. */
  placeCharacter(scope: CampaignScope, levelId: LevelId, characterId: CharacterId, col: number, row: number): TokenId;
  move(scope: CampaignScope, id: TokenId, col: number, row: number): void;
  /** Takes a token to another level (a level link): it leaves the encounter on the level it was on. */
  moveToLevel(scope: CampaignScope, id: TokenId, levelId: LevelId, col: number, row: number): void;
  remove(scope: CampaignScope, id: TokenId): void;
  /** Each token's name on the map: same-named ones numbered (Rat 1, Rat 2). */
  labels(scope: CampaignScope, levelId: LevelId): Map<TokenId, string>;
  /** Who's down: at 0 health or below. */
  down(scope: CampaignScope, levelId: LevelId): Set<TokenId>;
  /** Party, hostile or neutral as the GM sets it; anything else (or null) goes back to by kind. */
  setAllegiance(scope: CampaignScope, id: TokenId, allegiance: string | null): void;
}

export function tokensService(repo: TokenRepository, ports: TokenPorts = { sighted: () => {}, leftLevel: () => {} }): TokensService {
  return {
    tokens: (scope, levelId) => repo.tokens(scope, levelId),
    token: (scope, id) => repo.token(scope, id),
    placeCreature: (scope, levelId, creatureId, col, row) => repo.addToken(scope, levelId, { creatureId }, col, row),
    placeCharacter: (scope, levelId, characterId, col, row) => {
      for (const t of repo.tokens(scope, levelId)) if (t.characterId === characterId) repo.removeToken(scope, t.id);
      const id = repo.addToken(scope, levelId, { characterId }, col, row);
      ports.sighted(scope, id);
      return id;
    },
    move: (scope, id, col, row) => {
      const t = repo.token(scope, id);
      if (!t) return;
      repo.moveToken(scope, id, t.levelId, col, row);
      ports.sighted(scope, id);
    },
    moveToLevel: (scope, id, levelId, col, row) => {
      const t = repo.token(scope, id);
      if (!t) return;
      repo.moveToken(scope, id, levelId, col, row);
      ports.sighted(scope, id);
      if (t.levelId !== levelId) ports.leftLevel(scope, id, t.levelId);
    },
    remove: (scope, id) => repo.removeToken(scope, id),
    labels: (scope, levelId) => numberedNames(repo.tokens(scope, levelId)) as Map<TokenId, string>,
    down: (scope, levelId) => new Set(repo.tokens(scope, levelId).filter((t) => t.currentHealth !== null && t.currentHealth <= 0).map((t) => t.id)),
    setAllegiance: (scope, id, allegiance) => repo.setAllegiance(scope, id, Allegiance.safeParse(allegiance).success ? (allegiance as Allegiance) : null),
  };
}
