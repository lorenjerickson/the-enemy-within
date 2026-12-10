import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { CampaignMembership, Character, PlacedCreature, PlacedCreatureState, Status, Token, TokenInPlay, Walk } from "../src/index.ts";

const here = { locationId: u(1), levelId: u(2), col: 4, row: 5 };

test("individuals and tokens: a creature placed in the world and its state in a campaign; a player's character; one token per individual", () => {
  assert.equal(PlacedCreature.parse({ id: u(1), creatureId: u(3), start: here, allegiance: null }).creatureId, u(3));
  const state = PlacedCreatureState.parse({ campaignId: u(1), placedCreatureId: u(1), health: { current: 3, maximum: 7, temporary: 0 }, equipment: null, allegiance: "hostile" });
  assert.equal(state.health?.current, 3);
  assert.equal(PlacedCreatureState.safeParse({ ...state, allegiance: "friend" }).success, false);
  const ada = { id: u(4), playerId: u(2), worldId: u(1), startedFrom: null, name: "Ada", description: "", image: null, tokenOverhead: null, tokenSide: null, height: 1.7, type: "humanoid",
    attributes: { might: 10, intellect: 14, wisdom: 12, charisma: 11, fortitude: 10, sanity: 13, agility: 12 }, equipment: {}, health: "2d6+8", rankId: null, tags: [], currentHealth: null,
    movement: Object.fromEntries(["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"].map((m) => [m, { value: 0, dist: "ft", per: "round" }])) };
  assert.equal(Character.parse(ada).worldId, u(1));
  assert.equal(Character.safeParse({ ...ada, worldId: undefined }).success, false, "a character belongs to a world");
  assert.equal(CampaignMembership.parse({ campaignId: u(1), characterId: u(4), joined: 0, left: null }).left, null, "in the campaign; ended: back in the Tavern");
  const token = Token.parse({ id: u(9), campaignId: u(1), individual: { kind: "character", id: u(4) }, position: here });
  assert.equal(token.individual.kind, "character");
  assert.equal("health" in token, false, "a token is where, not how they're doing");
  assert.equal(Token.safeParse({ ...token, position: { levelId: u(2), col: 4, row: 5 } }).success, false, "a position names its location");
  assert.equal(TokenInPlay.parse({ tokenId: u(9), moved: 10, target: null }).moved, 10);
  assert.equal(Status.parse({ source: "Bless", boosts: [{ target: "save", value: "+1d4" }], grants: [], tweaks: [{ kind: "crit", range: 19 }] }).tweaks?.[0].kind, "crit");
  assert.equal(Walk.parse({ tokenId: u(9), levelId: u(2), route: [{ x: 0, y: 0 }, { x: 1, y: 0 }], by: null, at: 1, fps: 5, times: null }).route.length, 2);
});
