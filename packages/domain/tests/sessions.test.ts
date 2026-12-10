import { test } from "node:test";
import assert from "node:assert/strict";
import { Encounter, GameSession, RollPurpose, RollRequest } from "../src/index.ts";

test("sessions and rolls: a game night, a roll request and what it's for, the round in progress", () => {
  assert.equal(GameSession.parse({ id: 1, campaignId: 1, number: 1, startedAt: "2026-11-27T19:00:00Z", gameTime: 0, beganAt: null, endedAt: null, startState: null, summary: null }).beganAt, null);
  const spec = { label: "Agility save", parts: [{ formula: "1d20", source: "d20" }, { formula: "+2", source: "Agility" }], mode: "advantage" };
  const r = RollRequest.parse({ id: 2, playerId: 3, characterId: 4, spec, purpose: { kind: "hazardSave", levelId: 1, hazardId: 5, tokenId: 6, when: "activated" }, result: null });
  assert.equal(r.purpose.kind, "hazardSave");
  assert.equal(RollPurpose.safeParse({ kind: "trapSave", levelId: 1, trapId: 1, tokenId: 1 }).success, false, "traps are hazards now");
  assert.equal(Encounter.parse({ campaignId: 1, levelId: 1, round: 1, turn: 0, order: [{ tokenId: 6, initiative: 15 }], waiting: [] }).order[0].initiative, 15);
});
