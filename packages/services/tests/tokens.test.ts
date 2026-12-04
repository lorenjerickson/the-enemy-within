import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, CreatureId, LevelId, TokenId } from "@tew/domain";
import { tokensService, type MapToken, type TokenRepository } from "../src/tokens.ts";
import { tokensContract } from "../src/contracts/tokens.ts";
import { SINGLE } from "../src/scope.ts";

/** Tokens in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryTokens(names: { creatures: Map<number, string>; characters: Map<number, string> } = { creatures: new Map([[1, "Rat"]]), characters: new Map([[1, "Annis"]]) }): TokenRepository {
  let all: MapToken[] = [];
  let next = 1;
  return {
    tokens: (_s, levelId) => all.filter((t) => t.levelId === levelId).map((t) => ({ ...t })),
    token: (_s, id) => ((t) => (t ? { ...t } : undefined))(all.find((t) => t.id === id)),
    addToken: (_s, levelId, who, col, row) => {
      const creatureId = "creatureId" in who ? who.creatureId : null, characterId = "characterId" in who ? who.characterId : null;
      const name = (creatureId !== null ? names.creatures.get(creatureId) : names.characters.get(characterId!)) ?? "";
      const made: MapToken = { id: next++ as TokenId, levelId, creatureId, characterId, name, image: null, col, row, hp: null, tokenOverhead: null, tokenSide: null, height: 1, allegiance: null, playerName: null };
      all.push(made);
      return made.id;
    },
    moveToken: (_s, id, levelId, col, row) => void (all = all.map((t) => (t.id === id ? { ...t, levelId, col, row } : t))),
    removeToken: (_s, id) => void (all = all.filter((t) => t.id !== id)),
  };
}

let levels = 0;
tokensContract("memory", () => memoryTokens(), SINGLE, () => ++levels as LevelId, () => ({ id: 1 as CreatureId, name: "Rat" }), () => ({ id: 1 as CharacterId, name: "Annis" }));

test("placing a character again on a level moves its one token there; it sees from where it stands", () => {
  const seen: number[] = [], tokens = tokensService(memoryTokens(), { sighted: (_s, id) => void seen.push(id), leftLevel: () => {} });
  const L = 1 as LevelId, annis = 1 as CharacterId;
  tokens.placeCharacter(SINGLE, L, annis, 0, 0);
  const again = tokens.placeCharacter(SINGLE, L, annis, 3, 3);
  assert.deepEqual(tokens.tokens(SINGLE, L).map((t) => [t.id, t.col]), [[again, 3]]);
  assert.equal(seen.length, 2);
});

test("taking a token to another level leaves the encounter on the one it was on; a move on the level doesn't", () => {
  const left: [number, number][] = [], tokens = tokensService(memoryTokens(), { sighted: () => {}, leftLevel: (_s, id, from) => void left.push([id, from]) });
  const rat = tokens.placeCreature(SINGLE, 1 as LevelId, 1 as CreatureId, 0, 0);
  tokens.move(SINGLE, rat, 2, 2);
  tokens.moveToLevel(SINGLE, rat, 2 as LevelId, 5, 5);
  assert.deepEqual(left, [[rat, 1]]);
  assert.deepEqual(((t) => [t?.levelId, t?.col])(tokens.token(SINGLE, rat)), [2, 5]);
});
