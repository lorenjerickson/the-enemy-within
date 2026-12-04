/**
 * Tokens for the app (productization Phase 2, P2-6b-4): thin wrappers over services.tokens with plain ids (server
 * code only: they reach the database; client components import the MapToken type alone).
 */
import type { CharacterId, CreatureId, LevelId, TokenId } from "@tew/domain";
import { currentScope, services } from "@/lib/services";
export type { MapToken } from "@tew/services/tokens";

export const listTokens = (levelId: number) => services.tokens.tokens(currentScope(), levelId as LevelId);

export const getTokenLevel = (id: number): number | undefined => services.tokens.token(currentScope(), id as TokenId)?.levelId;

/** Places a creature token; its health is rolled the first time it's needed. */
export const addCreatureToken = (levelId: number, creatureId: number, col: number, row: number): number =>
  services.tokens.placeCreature(currentScope(), levelId as LevelId, creatureId as CreatureId, col, row);

/** Places a character on a level: one token per level, so placing it again there moves it. */
export const placeCharacterToken = (levelId: number, characterId: number, col: number, row: number): number =>
  services.tokens.placeCharacter(currentScope(), levelId as LevelId, characterId as CharacterId, col, row);

export const moveToken = (id: number, col: number, row: number) => services.tokens.move(currentScope(), id as TokenId, col, row);

/** Takes a token to another level (a level link): it leaves the encounter on the level it was on. */
export const moveTokenToLevel = (id: number, levelId: number, col: number, row: number) =>
  services.tokens.moveToLevel(currentScope(), id as TokenId, levelId as LevelId, col, row);

export const deleteToken = (id: number) => services.tokens.remove(currentScope(), id as TokenId);

/** Each token's name on the map: same-named ones numbered. */
export const tokenLabels = (levelId: number): Map<number, string> => new Map(services.tokens.labels(currentScope(), levelId as LevelId));

/** Who's down: at 0 health or below. */
export const downTokens = (levelId: number): Set<number> => new Set(services.tokens.down(currentScope(), levelId as LevelId));

export const setTokenAllegiance = (id: number, allegiance: string | null) => services.tokens.setAllegiance(currentScope(), id as TokenId, allegiance);
