import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, RunId, WorldId } from "@tew/domain";
import { worldsService } from "@tew/services/worlds";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { sqliteWorlds } from "@/lib/db/worldsRepository";
import { checkRunScope, runScopeOf } from "@/lib/runScope";

const notFound = (f: () => unknown) => assert.throws(f, (e: unknown) => String((e as { digest?: string }).digest ?? e).includes("404"));

test("a run's scope comes from its address, checked against storage; a bound one is checked again", async () => {
  assert.deepEqual(runScopeOf({ world: "1", campaign: "1", run: "1" }), { worldId: 1, campaignId: 1, runId: 1 });
  notFound(() => runScopeOf({ world: "1", campaign: "1", run: "2" })); // no such run
  notFound(() => runScopeOf({ world: "1", campaign: "1", run: "x" }));
  notFound(() => runScopeOf({ world: "1", campaign: "2", run: "1" })); // not that run's campaign
  const gm = sqliteUsers.create({ name: "Gil", username: "gil", contact: "", roles: ["gm"] }, "pw");
  const two = worldsService(sqliteWorlds).createWorld(gm, { name: "Elsewhere", description: "" });
  notFound(() => runScopeOf({ world: String(two), campaign: "1", run: "1" })); // not that campaign's world
  notFound(() => runScopeOf({ campaign: "1", run: "1" })); // no world named: no default
  const bad = (s: object) => assert.rejects(checkRunScope(s as never), /No such run/);
  await bad({ worldId: 1, campaignId: 1, runId: 2 });
  await bad({ worldId: two, campaignId: 1, runId: 1 });
  await bad({ worldId: 1 as WorldId, campaignId: 9 as CampaignId, runId: 1 as RunId });
  await bad({});
  await bad(null as never);
});
