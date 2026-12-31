/**
 * F1's API: campaign versions, runs that play one, updating pins with a preview, renaming, the dashboard. The same
 * journeys run on in-memory stores and, end to end, on a fresh PostgreSQL database (task 7).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { F1_ROUTES, type Dashboard, type RunView } from "@wanderlust/contracts";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const lamp = { name: "Lamp", type: "utility", description: "Burns for six hours.", image: null, weight: 1, value: 10, rarity: "mundane", quality: "common" };

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
async function world(own = false) {
  const stores_ = await stores();
  const t0 = await setUp([], undefined, stores_.repos);
  const t = { ...t0, app: { close: async () => { await t0.app.close(); await stores_.drop(); } } };
  const loren = await t.token("email|loren", "loren@example.test");
  await t.call("/me", loren);
  if (own) await t.call(`/admin/users/${(await t.call("/me", loren)).body.id}/roles/designer`, loren, { method: "PUT" });
  const system = own ? (await t.call("/systems", loren, { method: "POST", json: { name: "Mine", from: TURN_OF_THE_CENTURY } })).body.id : undefined;
  const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris", ...(own && { systemId: system }) } })).body.id as string;
  const item = (await t.call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp } })).body;
  const w1 = (await t.call(`/worlds/${w}/versions`, loren, { method: "POST", json: { note: "First light" } })).body;
  const c = (await t.call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "The Enemy Within" } })).body.id as string;
  return { ...t, loren, w, c, item, w1 };
}

test(`${where}: a run needs a published campaign version; then it plays it, and can be updated to a newer one`, async () => {
  const t = await world();
  try {
    assert.equal(t.w1.note, "First light");
    const runs = `/worlds/${t.w}/campaigns/${t.c}/runs`;
    const early = await t.call(runs, t.loren, { method: "POST", json: { name: "Too soon" } });
    assert.deepEqual([early.status, early.body.reason], [422, "no-version"]);
    const c1 = (await t.call(F1_ROUTES.campaignVersions(t.w, t.c), t.loren, { method: "POST", json: { note: "Session zero" } })).body;
    assert.deepEqual([c1.number, c1.note, c1.worldVersion], [1, "Session zero", 1]);
    const run: RunView = (await t.call(runs, t.loren, { method: "POST", json: { name: "Tuesday group" } })).body;
    assert.deepEqual((await t.call(F1_ROUTES.runPin(t.w, t.c, run.id), t.loren)).body, { pinnedVersion: 1, latestVersion: 1 });

    await t.call(`/worlds/${t.w}/campaigns/${t.c}/items`, t.loren, { method: "POST", json: { fields: { ...lamp, name: "Map of the keep" } } });
    await t.call(F1_ROUTES.campaignVersions(t.w, t.c), t.loren, { method: "POST", json: {} });
    assert.deepEqual((await t.call(F1_ROUTES.campaignVersions(t.w, t.c), t.loren)).body.map((v: { number: number }) => v.number), [2, 1]);
    const preview = (await t.call(F1_ROUTES.runRebasePreview(t.w, t.c, run.id, 2), t.loren)).body;
    assert.deepEqual([preview.from, preview.to, preview.changes.map((c: { name: string; change: string }) => [c.name, c.change])], [1, 2, [["Map of the keep", "added"]]]);
    assert.deepEqual((await t.call(F1_ROUTES.runPin(t.w, t.c, run.id), t.loren)).body, { pinnedVersion: 1, latestVersion: 2 }, "a preview changes nothing");
    const done = await t.call(F1_ROUTES.runRebase(t.w, t.c, run.id), t.loren, { method: "POST", json: { to: 2 } });
    assert.equal(done.status, 200);
    assert.deepEqual((await t.call(F1_ROUTES.runPin(t.w, t.c, run.id), t.loren)).body, { pinnedVersion: 2, latestVersion: 2 });
    const log = (await t.call(`${runs}/${run.id}`, t.loren)).body.log as RunView["log"];
    assert.deepEqual(log[0]!.what, { type: "rebased", from: 1, to: 2, conflicts: 0 });
    const again = await t.call(F1_ROUTES.runRebase(t.w, t.c, run.id), t.loren, { method: "POST", json: { to: 1 } });
    assert.deepEqual([again.status, again.body.reason], [422, "not-newer"]);
  } finally {
    await t.app.close();
  }
});

test(`${where}: a campaign's update: the preview names the conflict, the update keeps the campaign's value`, async () => {
  const t = await world();
  try {
    const items = `/worlds/${t.w}/campaigns/${t.c}/items/${t.item.id}`;
    await t.call(items, t.loren, { method: "PATCH", ifMatch: 0, json: { fields: { value: 99 } } });
    await t.call(`/worlds/${t.w}/items/${t.item.id}`, t.loren, { method: "PATCH", ifMatch: t.item.revision, json: { fields: { value: 20 } } });
    await t.call(`/worlds/${t.w}/versions`, t.loren, { method: "POST", json: {} });
    const p = (await t.call(F1_ROUTES.campaignRebasePreview(t.w, t.c, 2), t.loren)).body;
    assert.deepEqual(p.conflicts.map((c: { name: string; reason: string; fields: string[] }) => [c.name, c.reason, c.fields]), [["Lamp", "changed-both", ["value"]]]);
    const bad = await t.call(F1_ROUTES.campaignRebasePreview(t.w, t.c, 9), t.loren);
    assert.equal(bad.status, 404);
    assert.equal((await t.call(F1_ROUTES.campaignRebase(t.w, t.c), t.loren, { method: "POST", json: { to: 2 } })).status, 200);
    assert.equal((await t.call(items, t.loren)).body.fields.value, 99);
    assert.equal((await t.call(`/worlds/${t.w}/campaigns`, t.loren)).body[0].pinnedVersion, 2);
  } finally {
    await t.app.close();
  }
});

test(`${where}: renaming and the dashboard: worlds, campaigns and runs by name, the last opened marked`, async () => {
  const t = await world(true);
  try {
    const second = (await t.call(`/worlds/${t.w}/campaigns`, t.loren, { method: "POST", json: { name: "Another story" } })).body.id as string;
    await t.call(F1_ROUTES.campaignVersions(t.w, t.c), t.loren, { method: "POST", json: {} });
    const run: RunView = (await t.call(`/worlds/${t.w}/campaigns/${t.c}/runs`, t.loren, { method: "POST", json: { name: "R" } })).body;
    assert.equal((await t.call(F1_ROUTES.worldName(t.w), t.loren, { method: "PUT", json: { name: "Valdris Reborn" } })).status, 204);
    await t.call(F1_ROUTES.runName(t.w, t.c, run.id), t.loren, { method: "PUT", json: { name: "Tuesday group" } });
    assert.equal((await t.call(F1_ROUTES.campaignName(t.w, t.c), t.loren, { method: "PUT", json: { name: " " } })).status, 400);
    assert.equal((await t.call(F1_ROUTES.opened(), t.loren, { method: "PUT", json: { worldId: t.w, campaignId: t.c, runId: run.id } })).status, 204);
    await t.call("/worlds", t.loren, { method: "POST", json: { name: "Old Valdris" } }); // on Turn of the Century: never shown
    const d: Dashboard = (await t.call(F1_ROUTES.dashboard(), t.loren)).body;
    assert.deepEqual(d.worlds.map((w) => w.name), ["Valdris Reborn"]);
    assert.deepEqual(d.worlds[0]!.campaigns.map((c) => [c.name, c.lastOpened]), [["Another story", false], ["The Enemy Within", true]]);
    assert.deepEqual(d.worlds[0]!.campaigns[1]!.runs.map((r) => [r.name, r.status, r.pinnedVersion, r.lastOpened]), [["Tuesday group", "not-started", 1, true]]);
    assert.equal(d.worlds[0]!.campaigns[0]!.id, second);

    await t.repos.accounts.create("ash@example.test", ["gm"]);
    const ash = await t.token("email|ash", "ash@example.test");
    await t.call("/me", ash);
    assert.deepEqual((await t.call(F1_ROUTES.dashboard(), ash)).body, { worlds: [] });
    assert.notEqual((await t.call(F1_ROUTES.worldName(t.w), ash, { method: "PUT", json: { name: "Mine" } })).status, 204);
    assert.notEqual((await t.call(F1_ROUTES.opened(), ash, { method: "PUT", json: { worldId: t.w, campaignId: null, runId: null } })).status, 204);
  } finally {
    await t.app.close();
  }
});
}
