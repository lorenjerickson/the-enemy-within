import { test } from "node:test";
import assert from "node:assert/strict";
import { CharacterToken, Status, Token, TokenState, Walk } from "../src/index.ts";

test("tokens: a world's creature, its state in a campaign, a character's token; what play puts on them", () => {
  assert.equal(Token.parse({ id: 1, creatureId: 3, start: { locationId: 1, levelId: 2, col: 4, row: 5 }, allegiance: null }).start.levelId, 2);
  const state = TokenState.parse({ campaignId: 1, tokenId: 1, position: { locationId: 1, levelId: 2, col: 6, row: 5 }, health: { current: 3, max: 7, temp: 0 }, moved: 10, equipment: null, allegiance: "hostile", target: null });
  assert.equal(state.health?.current, 3);
  assert.equal(TokenState.safeParse({ ...state, allegiance: "friend" }).success, false);
  assert.equal(TokenState.safeParse({ ...state, position: { levelId: 2, col: 6, row: 5 } }).success, false, "a position names its location too");
  assert.equal(CharacterToken.parse({ id: 9, campaignId: 1, characterId: 4, position: { locationId: 1, levelId: 2, col: 0, row: 0 }, moved: 0, allegiance: null, target: 1 }).target, 1);
  assert.equal(Status.parse({ source: "Bless", boosts: [{ target: "save", value: "+1d4" }], grants: [], tweaks: [{ kind: "crit", range: 19 }] }).tweaks?.[0].kind, "crit");
  assert.equal(Walk.parse({ tokenId: 9, levelId: 2, route: [{ x: 0, y: 0 }, { x: 1, y: 0 }], by: null, at: 1, fps: 5, times: null }).route.length, 2);
});
