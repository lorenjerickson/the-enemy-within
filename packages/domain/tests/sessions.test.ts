import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { Encounter, GameSession, RollPurpose, RollRequest } from "../src/index.ts";

test("sessions and rolls: a game night, a roll request and what it's for, the round in progress", () => {
  assert.equal(GameSession.parse({ id: u(1), campaignId: u(1), number: 1, startedAt: "2026-11-27T19:00:00Z", gameTime: 0, beganAt: null, endedAt: null, startState: null, summary: null }).beganAt, null);
  const spec = { label: "Agility save", parts: [{ formula: "1d20", source: "d20" }, { formula: "+2", source: "Agility" }], mode: "advantage" };
  const r = RollRequest.parse({ id: u(2), playerId: u(3), characterId: u(4), spec, purpose: { kind: "hazardSave", levelId: u(1), hazardId: u(5), tokenId: u(6), when: "activated" }, result: null });
  assert.equal(r.purpose.kind, "hazardSave");
  assert.equal(RollPurpose.safeParse({ kind: "trapSave", levelId: u(1), trapId: u(1), tokenId: u(1) }).success, false, "traps are hazards now");
  assert.equal(Encounter.parse({ campaignId: u(1), levelId: u(1), round: 1, turn: 0, order: [{ tokenId: u(6), initiative: 15 }], waiting: [] }).order[0].initiative, 15);
});
