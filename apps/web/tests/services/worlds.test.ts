import { test } from "node:test";
import assert from "node:assert/strict";
import { worldsService } from "@tew/services/worlds";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { sqliteWorlds, runScope } from "@/lib/db/worldsRepository";

test("today's data is World 1 › Campaign 1 › Run 1, the first GM's: only they see it on their dashboard", () => {
  const first = sqliteUsers.create({ name: "Gemma", username: "gemma", contact: "", roles: ["gm", "admin"] }, "pw");
  const other = sqliteUsers.create({ name: "Gil", username: "gil", contact: "", roles: ["gm"] }, "pw");
  const player = sqliteUsers.create({ name: "Pip", username: "pip", contact: "", roles: ["player"] }, "pw");
  const worlds = worldsService(sqliteWorlds);
  const mine = worlds.dashboard(first);
  assert.deepEqual(mine.map((w) => [w.world.id, w.world.ownerId, w.campaigns.map((c) => [c.campaign.name, c.runs.map((r) => r.name)])]), [[1, first.id, [["Campaign 1", ["Run 1"]]]]]);
  assert.deepEqual(worlds.dashboard(other), [], "another GM doesn't see it");
  assert.deepEqual(worlds.dashboard(player), [], "a player has no worlds");
});

test("a run's world and campaign come from storage", () => {
  assert.deepEqual(runScope(1), { worldId: 1, campaignId: 1, runId: 1 }, "today's Run 1: Campaign 1, World 1");
  assert.throws(() => runScope(999), /No run 999/);
});
