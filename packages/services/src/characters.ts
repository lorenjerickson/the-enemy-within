import type { Attributes, Character, CharacterId, CreatureId, EquipSlot, Health, Item, ItemId, RankId, UserId } from "@tew/domain";
import { rollDice } from "@tew/engine/dice";
import { fillStacks } from "@tew/engine/containers";
import type { CampaignScope, WorldScope } from "./scope.ts";

/** A character as a campaign sees it: who they are (theirs, carried from campaign to campaign), the creature they started from by name, and whether they're in this campaign's party (until campaign membership, P2-T). */
export type CampaignCharacter = Character & { startedFromName: string | null; inParty: boolean };
/** What the GM writes on a character's sheet (the repository gives it its id and world). */
export type CharacterFields = Omit<Character, "id" | "worldId" | "playerId" | "rankId" | "tags" | "currentHealth">;
/** A stack of one item in one of a character's containers (a stack fills one of its slots). */
export type Stack = { id: number; containerId: ItemId; itemId: ItemId; qty: number };
/** A container a character wears, with what's in it. */
export type WornContainer = { slot: EquipSlot; container: Item; stacks: { id: number; item: Item; qty: number }[] };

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
  /** The stacks in a character's containers, in the order they were made. */
  stacks(scope: CampaignScope, characterId: CharacterId): Stack[];
  addStack(scope: CampaignScope, characterId: CharacterId, containerId: ItemId, itemId: ItemId, qty: number): number;
  addToStack(scope: CampaignScope, stackId: number, qty: number): void;
  /** Takes up to `qty` off a stack; the stack goes when it's empty. */
  takeFromStack(scope: CampaignScope, stackId: number, qty: number): void;
}

/** What the characters service reads from the catalogue: an item (a container's capacity, how many stack). */
export type ItemLookup = (scope: WorldScope, id: ItemId) => Item | undefined;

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
  /** The containers they wear (equipped items with a capacity) and what's in each. */
  containers(scope: CampaignScope, characterId: CharacterId): WornContainer[];
  /** Onto a stack of the same item with room first, then into free slots; returns how many didn't fit. A container can't go inside itself. */
  addToContainer(scope: CampaignScope, characterId: CharacterId, containerId: ItemId, itemId: ItemId, qty: number): number;
  takeFromStack(scope: CampaignScope, stackId: number, qty?: number): void;
  /** One of an item out of whichever worn container has it; the container it came from, or null. */
  takeCarried(scope: CampaignScope, characterId: CharacterId, itemId: ItemId): ItemId | null;
}

const whole = (h: Health): Health => ({ current: Math.round(h.current), maximum: Math.max(0, Math.round(h.maximum)), temporary: Math.max(0, Math.round(h.temporary)) });

export function charactersService(repo: CharacterRepository, item: ItemLookup = () => undefined): CharactersService {
  const containers = (scope: CampaignScope, characterId: CharacterId): WornContainer[] => {
    const c = repo.character(scope, characterId);
    if (!c) return [];
    const stacks = repo.stacks(scope, characterId);
    return (Object.entries(c.equipment ?? {}) as [EquipSlot, ItemId | null | undefined][]).flatMap(([slot, id]) => {
      const container = id ? item(scope, id as ItemId) : undefined;
      if (!container?.capacity) return [];
      return [{ slot, container, stacks: stacks.filter((s) => s.containerId === container.id).flatMap((s) => ((it) => (it ? [{ id: s.id, item: it, qty: s.qty }] : []))(item(scope, s.itemId))) }];
    });
  };
  return {
    containers,
    addToContainer: (scope, characterId, containerId, itemId, qty) => {
      const container = item(scope, containerId), it = item(scope, itemId);
      if (!container?.capacity || !it || itemId === containerId) return qty;
      const here = repo.stacks(scope, characterId).filter((s) => s.containerId === containerId).map((s) => ({ id: s.id, item_id: s.itemId, qty: s.qty }));
      const fill = fillStacks(here, itemId, qty, Math.max(1, it.maxStack ?? 1), container.capacity);
      for (const t of fill.topUps) repo.addToStack(scope, t.id, t.put);
      for (const put of fill.newStacks) repo.addStack(scope, characterId, containerId, itemId, put);
      return fill.left;
    },
    takeFromStack: (scope, stackId, qty = 1) => repo.takeFromStack(scope, stackId, qty),
    takeCarried: (scope, characterId, itemId) => {
      for (const c of containers(scope, characterId)) {
        const s = c.stacks.find((x) => x.item.id === itemId);
        if (s) { repo.takeFromStack(scope, s.id, 1); return c.container.id as ItemId; }
      }
      return null;
    },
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
