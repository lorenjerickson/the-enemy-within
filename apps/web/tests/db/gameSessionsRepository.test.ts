import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, UserId } from "@tew/domain";
import { gameSessionsContract } from "@tew/services/contracts/gameSessions";
import { sqliteGameSessions } from "@/lib/db/gameSessionsRepository";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { RUN } from "./seed";

let players: [UserId, UserId] | undefined;
const twoPlayers = (): [UserId, UserId] =>
  (players ??= [
    sqliteUsers.create({ name: "Ada", username: "ada-gs", contact: null, roles: ["player"] }, "pw").id,
    sqliteUsers.create({ name: "Bo", username: "bo-gs", contact: null, roles: ["player"] }, "pw").id,
  ]);

gameSessionsContract("SQLite game sessions", () => sqliteGameSessions, RUN, twoPlayers);

test("SQLite game sessions: a run that isn't there, or isn't in that campaign, is refused (no default run)", () => {
  assert.throws(() => sqliteGameSessions.sessions({ ...RUN, campaignId: 2 as CampaignId }), /No run/);
  assert.throws(() => sqliteGameSessions.sessions({ ...RUN, runId: 99 as never }), /No run/);
});
