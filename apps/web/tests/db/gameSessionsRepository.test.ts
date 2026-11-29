import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, UserId } from "@tew/domain";
import { gameSessionsContract } from "@tew/services/contracts/gameSessions";
import { SINGLE } from "@tew/services/scope";
import { sqliteGameSessions } from "@/lib/db/gameSessionsRepository";
import { sqliteUsers } from "@/lib/db/usersRepository";

let players: [UserId, UserId] | undefined;
const twoPlayers = (): [UserId, UserId] =>
  (players ??= [
    sqliteUsers.create({ name: "Ada", username: "ada-gs", contact: null, roles: ["player"] }, "pw").id,
    sqliteUsers.create({ name: "Bo", username: "bo-gs", contact: null, roles: ["player"] }, "pw").id,
  ]);

gameSessionsContract("SQLite game sessions", () => sqliteGameSessions, SINGLE, twoPlayers);

test("SQLite game sessions: only today's campaign until Phase 5", () => {
  assert.throws(() => sqliteGameSessions.sessions({ ...SINGLE, campaignId: 2 as CampaignId }));
});
