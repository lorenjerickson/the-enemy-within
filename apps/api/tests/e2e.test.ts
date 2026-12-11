/**
 * Access end to end (G2 task 12; "What you can try" item 6): the real API on a fresh PostgreSQL database, with signed
 * tokens. Each case is refused by the API, and the database refuses the same with the guard bypassed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { stampProved, type WorldScope } from "@wanderlust/services";
import { setUp } from "./helpers.ts";

test("access on PostgreSQL: another GM's world, a spectator writing, authoring while acting as a character", async () => {
  const db = await freshDatabase();
  const repos = postgresRepositories(db.pool);
  const t = await setUp([], undefined, repos);
  try {
    const loren = await t.token("email|loren", "loren@example.test");
    const me = (await t.call("/me", loren)).body;
    assert.deepEqual(me.roles, ["admin", "gm"], "the first admin, made in PostgreSQL");
    const valdris = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body;

    await t.call("/invitations", loren, { method: "POST", json: { name: "Ash", email: "ash@example.test", roles: ["gm"] } });
    await t.call("/invitations", loren, { method: "POST", json: { name: "Sam", email: "sam@example.test", roles: ["spectator"] } });
    const ash = await t.token("email|ash", "ash@example.test");
    const sam = await t.token("email|sam", "sam@example.test");
    const samId = (await t.call("/me", sam)).body.id;
    const ashId = (await t.call("/me", ash)).body.id;
    const ashfall = (await t.call("/worlds", ash, { method: "POST", json: { name: "Ashfall" } })).body;

    // Someone else's world: not found (nothing about it is confirmed).
    assert.equal((await t.call(`/worlds/${ashfall.id}/campaigns`, loren)).status, 404);
    assert.equal((await t.call(`/worlds/${valdris.id}/campaigns`, ash)).status, 404);

    // A run's spectator writing anything: forbidden (they have standing there, but not as GM).
    const world = await repos.scopes.prove(me.id, { worldId: valdris.id }, "gm");
    const run = await repos.scopes.createRun(await repos.scopes.createCampaign(world, "The Long Road"), "Session one");
    const runPath = `/worlds/${run.worldId}/campaigns/${run.campaignId}/runs/${run.runId}/spectators`;
    assert.equal((await t.call(`${runPath}/${samId}`, loren, { method: "PUT" })).status, 204);
    assert.equal((await t.call(`${runPath}/${samId}`, sam, { method: "DELETE" })).status, 403);
    assert.equal((await t.call(`/worlds/${valdris.id}/campaigns`, sam)).status, 403);

    // A GM's change while acting as a character: refused (P5b-9).
    const acting = await t.call(`${runPath}/${samId}`, loren, { method: "DELETE", actingAs: "a-character" });
    assert.equal(acting.status, 422);
    assert.equal(acting.body.reason, "acting-as");

    // With the guard bypassed: a scope stamped for Ashfall but claiming Loren can't read or write there.
    const forged = stampProved<WorldScope>({ level: "world", worldId: ashfall.id, userId: me.id, as: "gm" });
    await assert.rejects(repos.scopes.createCampaign(forged, "Not mine"), (e: { kind?: string }) => e.kind === "forbidden");
    await assert.rejects(repos.authoring.create(forged, { kind: "item", fields: { name: "Stolen" } }), (e: { kind?: string }) => e.kind === "forbidden");
    // And the raw tables, read as the application in Ashfall's context as its GM: nothing of Valdris (a GM sees their
    // own worlds' rows from anywhere, for their world list, and no one else's).
    const c = await db.pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.world_id', $1, true), set_config('app.user_id', $2, true)", [ashfall.id, ashId]);
      assert.equal((await c.query("SELECT * FROM world WHERE id = $1", [valdris.id])).rowCount, 0);
      assert.equal((await c.query("SELECT * FROM run_spectator")).rowCount, 0);
      await c.query("ROLLBACK");
    } finally {
      c.release();
    }
  } finally {
    await t.app.close();
    await db.drop();
  }
});
