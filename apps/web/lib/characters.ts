/**
 * Characters for the app (productization Phase 2, P2-6a-6): thin wrappers over services.characters with plain ids
 * (server code only: they reach the database; client components import the types from lib/catalog).
 */
import type { CharacterId, CreatureId, RankId, UserId } from "@tew/domain";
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

/** The player who plays a character, if any (null: the GM's own). */
export const getCharacterPlayer = (id: number): number | null => getCharacter(id)?.playerId ?? null;

export const setCharacterPlayer = (id: number, playerId: number | null) =>
  services.characters.setPlayer(currentScope(), id as CharacterId, playerId as UserId | null);

/** Each played character's player's name, by character id. */
export const characterPlayers = (): Map<number, string> =>
  new Map(listCharacters().flatMap((c): [number, string][] => { const p = c.playerId === null ? undefined : services.users.find(c.playerId); return p ? [[c.id, p.name]] : []; }));

export const isInParty = (id: number): boolean => getCharacter(id)?.inParty ?? false;

export const setInParty = (id: number, inParty: boolean) => services.characters.setInParty(currentScope(), id as CharacterId, inParty);

/** The party (ticked "In the party"), by name. */
export const listPartyMembers = () => services.characters.party(currentScope());

/** A player's characters, by name. */
export const listPlayerCharacters = (playerId: number) => services.characters.charactersOf(currentScope(), playerId as UserId);
