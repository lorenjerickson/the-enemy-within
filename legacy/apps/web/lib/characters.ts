/**
 * Characters for the app (productization Phase 2, P2-6a-6): thin wrappers over services.characters with plain ids
 * (server code only: they reach the database; client components import the types from lib/catalog).
 */
import type { CharacterId, CreatureId, ItemId, RankId, UserId } from "@tew/domain";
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

/** Their worn containers, each with its stacks. */
export const characterContainers = (id: number) => services.characters.containers(currentScope(), id as CharacterId);

/** Puts items in a container: onto a stack of the same item with room first, then into free slots. Returns how many didn't fit. */
export const addToContainer = (id: number, containerId: number, itemId: number, qty: number): number =>
  services.characters.addToContainer(currentScope(), id as CharacterId, containerId as ItemId, itemId as ItemId, qty);

/** Takes up to `qty` off a stack (the stack goes when it's empty). */
export const takeFromStack = (stackId: number, qty = 1) => services.characters.takeFromStack(currentScope(), stackId, qty);

/** Takes one of an item out of whichever of their worn containers has it; the container it came from, or null. */
export const takeCarried = (id: number, itemId: number): number | null => services.characters.takeCarried(currentScope(), id as CharacterId, itemId as ItemId);
