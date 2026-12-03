/**
 * Characters for the app (productization Phase 2, P2-6a-6): thin wrappers over services.characters with plain ids
 * (server code only: they reach the database; client components import the types from lib/catalog).
 */
import type { CharacterId, CreatureId, RankId } from "@tew/domain";
import type { Creature } from "@/lib/catalog";
import type { CharacterFields } from "@tew/services/characters";
import { currentScope, services } from "@/lib/services";

export const listCharacters = () => services.characters.characters(currentScope());

export const getCharacter = (id: number) => services.characters.character(currentScope(), id as CharacterId);

/** Inserts (started from a creature) when id is null, otherwise updates. Returns the id. */
export const saveCharacter = (id: number | null, startedFrom: number | null, c: Omit<Creature, "id">): number =>
  services.characters.saveCharacter(currentScope(), id as CharacterId | null, startedFrom as CreatureId | null, { ...c, startedFrom } as CharacterFields); // the editor's sheet has plain ids

/** A character's rank, or null. */
export const getCharacterRank = (id: number): number | null => getCharacter(id)?.rankId ?? null;

export const setCharacterRank = (id: number, rankId: number | null) =>
  services.characters.setRank(currentScope(), id as CharacterId, rankId as RankId | null);

/** Characters at a rank, by name. */
export const charactersAtRank = (rankId: number) => services.characters.atRank(currentScope(), rankId as RankId);
