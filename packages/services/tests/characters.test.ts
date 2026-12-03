import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, CreatureId, RankId, UserId } from "@tew/domain";
import { charactersService, type CampaignCharacter, type CharacterRepository } from "../src/characters.ts";
import { charactersContract } from "../src/contracts/characters.ts";
import { SINGLE } from "../src/scope.ts";

/** Characters in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryCharacters(creatures: Map<number, string> = new Map([[1, "Human"]])): CharacterRepository {
  let all: CampaignCharacter[] = [];
  let next = 1;
  const set = (id: CharacterId, patch: Partial<CampaignCharacter>) => void (all = all.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  return {
    characters: () => [...all].sort((a, b) => a.name.localeCompare(b.name)).map((c) => structuredClone(c)),
    character: (_s, id) => ((c) => (c ? structuredClone(c) : undefined))(all.find((c) => c.id === id)),
    saveCharacter: (s, id, startedFrom, f) => {
      if (id !== null) { set(id, structuredClone(f)); return id; }
      const made: CampaignCharacter = { ...structuredClone(f), id: next++ as CharacterId, worldId: s.worldId, playerId: null, startedFrom, startedFromName: startedFrom === null ? null : creatures.get(startedFrom) ?? null, rankId: null, tags: [], currentHealth: null, inParty: false };
      all.push(made);
      return made.id;
    },
    removeCharacter: (_s, id) => void (all = all.filter((c) => c.id !== id)),
    setPlayer: (_s, id, playerId) => set(id, { playerId }),
    setRank: (_s, id, rankId) => set(id, { rankId }),
    setInParty: (_s, id, inParty) => set(id, { inParty }),
    saveHealth: (_s, id, currentHealth) => set(id, { currentHealth: { ...currentHealth } }),
    saveScriptState: (_s, id, st) => set(id, structuredClone(st)),
  };
}

charactersContract("memory characters", () => memoryCharacters(), SINGLE, () => ({ id: 1 as CreatureId, name: "Human" }), () => 5 as UserId, () => 3 as RankId);

test("a player's characters, the party and who holds a rank are read from the characters", () => {
  const chars = charactersService(memoryCharacters());
  const sheet = (name: string) => ({ startedFrom: null, name, description: "", image: null, tokenOverhead: null, tokenSide: null, height: 1.7, type: "humanoid", attributes: {}, equipment: {}, health: "1d6", movement: {} }) as never;
  const a = chars.saveCharacter(SINGLE, null, null, sheet("Bea")), b = chars.saveCharacter(SINGLE, null, null, sheet("Al"));
  chars.setPlayer(SINGLE, a, 5 as UserId);
  chars.setInParty(SINGLE, b, true);
  chars.setRank(SINGLE, a, 3 as RankId);
  assert.deepEqual(chars.charactersOf(SINGLE, 5 as UserId).map((c) => c.name), ["Bea"]);
  assert.deepEqual(chars.party(SINGLE).map((c) => c.name), ["Al"]);
  assert.deepEqual(chars.atRank(SINGLE, 3 as RankId).map((c) => c.name), ["Bea"]);
});

test("health is rolled from the formula the first time, then kept; saved as whole numbers", () => {
  const chars = charactersService(memoryCharacters());
  const id = chars.saveCharacter(SINGLE, null, null, { startedFrom: null, name: "Cy", description: "", image: null, tokenOverhead: null, tokenSide: null, height: 1.7, type: "humanoid", attributes: {}, equipment: {}, health: "12", movement: {} } as never);
  assert.deepEqual(chars.health(SINGLE, id), { current: 12, maximum: 12, temporary: 0 });
  chars.saveHealth(SINGLE, id, { current: 4.6, maximum: -2, temporary: -1 });
  assert.deepEqual(chars.health(SINGLE, id), { current: 5, maximum: 0, temporary: 0 });
});
