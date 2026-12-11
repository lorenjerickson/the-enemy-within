/**
 * G3 access end to end (task 9): the authoring calls and the drafts socket on a fresh PostgreSQL database. Another
 * GM's world and campaign are not found, a spectator can't author or join, and saving while acting is refused.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { io } from "socket.io-client";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

const lamp = { name: "Lamp", type: "utility", description: "", image: null, value: 10, rarity: "mundane", quality: "common" };

test("G3 on PostgreSQL: the owning GM authors; others are refused over HTTP and on the socket", async () => {
  const db = await freshDatabase();
  const repos = postgresRepositories(db.pool);
  const t = await setUp([], undefined, repos);
  const base = `http://127.0.0.1:${(t.app.getHttpServer().address() as { port: number }).port}`;
  const socket = (token: string) => io(base, { auth: { token }, transports: ["websocket"], reconnection: false });
  const sockets: ReturnType<typeof socket>[] = [];
  try {
    const loren = await t.token("email|loren", "loren@example.test");
    const me = (await t.call("/me", loren)).body;
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
    await t.call("/invitations", loren, { method: "POST", json: { name: "Ash", email: "ash@example.test", roles: ["gm"] } });
    await t.call("/invitations", loren, { method: "POST", json: { name: "Sam", email: "sam@example.test", roles: ["spectator"] } });
    const ash = await t.token("email|ash", "ash@example.test");
    const sam = await t.token("email|sam", "sam@example.test");
    const samId = (await t.call("/me", sam)).body.id;

    const item = (await t.call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp } })).body;
    assert.equal(item.revision, 1);
    await t.call(`/worlds/${w}/versions`, loren, { method: "POST" });
    const c = (await t.call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "C" } })).body;
    assert.deepEqual([c.pinnedVersion, c.latestVersion], [1, 1]);
    const over = await t.call(`/worlds/${w}/campaigns/${c.id}/items/${item.id}`, loren, { method: "PATCH", json: { fields: { value: 15 } }, ifMatch: 0 });
    assert.deepEqual([over.status, over.body.origin], [200, "changed-here"]);
    assert.equal((await t.call(`/worlds/${w}/items/${item.id}`, loren)).body.fields.value, 10);

    // Another GM: not found, world and campaign alike.
    for (const path of [`/worlds/${w}/items`, `/worlds/${w}/campaigns/${c.id}/items`, `/worlds/${w}/versions`])
      assert.equal((await t.call(path, ash)).status, 404, path);
    assert.equal((await t.call(`/worlds/${w}/items/${item.id}`, ash, { method: "PATCH", json: { fields: { value: 1 } }, ifMatch: 1 })).status, 404);

    // A spectator of one of the world's runs: has standing, so forbidden rather than not found.
    const world = await repos.scopes.prove(me.id, { worldId: w }, "gm");
    const campaign = await repos.scopes.prove(me.id, { worldId: w, campaignId: c.id }, "gm");
    const run = await repos.scopes.createRun(campaign as never, "Session one");
    await repos.scopes.admitSpectator(run, samId);
    assert.equal((await t.call(`/worlds/${w}/items`, sam, { method: "POST", json: { fields: lamp } })).status, 403);
    void world;

    // Acting as a character: saving is refused.
    const acting = await t.call(`/worlds/${w}/items/${item.id}`, loren, { method: "PATCH", json: { fields: { value: 2 } }, ifMatch: 1, actingAs: "x" });
    assert.deepEqual([acting.status, acting.body.reason], [422, "acting-as"]);

    // The socket: Ash and Sam can't join Loren's drafts; Loren can.
    const answers = await Promise.all([loren, ash, sam].map(async (tok) => {
      const s = socket(tok);
      sockets.push(s);
      await new Promise<void>((ok) => s.once("connect", () => ok()));
      return s.timeout(2000).emitWithAck("drafts.join", { worldId: w, campaignId: c.id });
    }));
    assert.deepEqual(answers, [{ ok: true }, { ok: false, error: "not-found" }, { ok: false, error: "forbidden" }]);
  } finally {
    for (const s of sockets) s.close();
    await t.app.close();
    await db.drop();
  }
});
