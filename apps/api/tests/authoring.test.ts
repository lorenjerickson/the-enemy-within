/** The G3 calls over HTTP on in-memory stores: items in a world and a campaign, versions, pins, and who may. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_GEAR, type DraftsChanged } from "@wanderlust/contracts";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

const lamp = { name: "Lamp", type: "utility", description: "Burns for six hours.", image: null, weight: 1, value: 10, rarity: "mundane", quality: "common" };

async function world() {
  const heard: DraftsChanged[] = [];
  const t = await setUp([], new Outbox(), undefined, { changed: (c) => heard.push(c) });
  const loren = await t.token("email|loren", "loren@example.test");
  await t.call("/me", loren);
  const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
  return { ...t, loren, w, heard };
}

test("items: made, read, changed with the revision it was based on, removed; each change announced", async () => {
  const { app, call, loren, w, heard } = await world();
  try {
    const made = await call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp } });
    assert.equal(made.status, 201);
    assert.deepEqual([made.body.fields, made.body.revision, made.body.origin], [{ ...lamp, ...NO_GEAR }, 1, "world"]);
    const id = made.body.id;
    assert.deepEqual((await call(`/worlds/${w}/items`, loren)).body.map((i: { id: string }) => i.id), [id]);
    assert.equal((await call(`/worlds/${w}/items/${id}`, loren)).body.fields.name, "Lamp");
    assert.equal((await call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: { ...lamp, rarity: "epic" } } })).status, 400);
    const path = `/worlds/${w}/items/${id}`;
    assert.equal((await call(path, loren, { method: "PATCH", json: { fields: { weight: 2 } } })).status, 400, "no If-Match");
    const changed = await call(path, loren, { method: "PATCH", json: { fields: { weight: 2 } }, ifMatch: 1 });
    assert.deepEqual([changed.status, changed.body.revision, changed.body.fields.weight], [200, 2, 2]);
    const stale = await call(path, loren, { method: "PATCH", json: { fields: { weight: 3 } }, ifMatch: '"1"' });
    assert.deepEqual([stale.status, stale.body.error], [409, "conflict"]);
    assert.equal((await call(path, loren, { method: "DELETE", ifMatch: 2 })).status, 204);
    assert.equal((await call(path, loren)).status, 404);
    assert.deepEqual(heard.map((h) => [h.ref.scope.worldId, h.ref.scope.campaignId, h.ref.id, h.ref.revision, h.removed]),
      [[w, null, id, 1, false], [w, null, id, 2, false], [w, null, id, 3, true]]);
  } finally {
    await app.close();
  }
});

test("versions and campaigns: publish, cards with pinned and latest, update to latest", async () => {
  const { app, call, loren, w } = await world();
  try {
    const c = (await call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "The Enemy Within" } })).body;
    assert.deepEqual([c.pinnedVersion, c.latestVersion], [null, null]);
    assert.equal((await call(`/worlds/${w}/campaigns/${c.id}/pin`, loren, { method: "POST" })).body.reason, "nothing-published");
    const v1 = await call(`/worlds/${w}/versions`, loren, { method: "POST" });
    assert.deepEqual([v1.status, v1.body.number], [201, 1]);
    await call(`/worlds/${w}/versions`, loren, { method: "POST" });
    assert.deepEqual((await call(`/worlds/${w}/versions`, loren)).body.map((v: { number: number }) => v.number), [2, 1]);
    const [card] = (await call(`/worlds/${w}/campaigns`, loren)).body;
    assert.deepEqual([card.name, card.pinnedVersion, card.latestVersion], ["The Enemy Within", null, 2]);
    const moved = await call(`/worlds/${w}/campaigns/${c.id}/pin`, loren, { method: "POST" });
    assert.deepEqual([moved.body.pinnedVersion, moved.body.latestVersion], [2, 2]);
  } finally {
    await app.close();
  }
});

test("a campaign changes a world item in its own layer, marked; reverting reads as the world's again", async () => {
  const { app, call, loren, w, heard } = await world();
  try {
    const item = (await call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp } })).body;
    await call(`/worlds/${w}/versions`, loren, { method: "POST" });
    const c = (await call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "C" } })).body.id;
    const base = `/worlds/${w}/campaigns/${c}/items`;
    assert.deepEqual((await call(base, loren)).body.map((i: { origin: string; revision: number }) => [i.origin, i.revision]), [["world", 0]]);
    const over = await call(`${base}/${item.id}`, loren, { method: "PATCH", json: { fields: { weight: 4 } }, ifMatch: 0 });
    assert.deepEqual([over.body.origin, over.body.fields.weight], ["changed-here", 4]);
    assert.equal((await call(`/worlds/${w}/items/${item.id}`, loren)).body.fields.weight, 1, "the world's is untouched");
    const back = await call(`${base}/${item.id}/overlay`, loren, { method: "DELETE", ifMatch: 1 });
    assert.deepEqual([back.status, back.body.origin, back.body.fields.weight], [200, "world", 1]);
    const own = (await call(base, loren, { method: "POST", json: { fields: { ...lamp, name: "Campaign lamp" } } })).body;
    assert.equal(own.origin, "campaign");
    assert.equal((await call(`${base}/${own.id}/overlay`, loren, { method: "DELETE", ifMatch: 1 })).body.reason, "not-overlaid");
    assert.deepEqual(heard.filter((h) => h.ref.scope.campaignId === c).length, 3);
  } finally {
    await app.close();
  }
});

test("only the owning GM: another GM's world is not found; changes are refused while acting as a character", async () => {
  const { app, call, loren, w, repos, token } = await world();
  try {
    await repos.accounts.create("ash@example.test", ["gm"]);
    const ash = await token("email|ash", "ash@example.test");
    assert.equal((await call(`/worlds/${w}/items`, ash)).status, 404);
    assert.equal((await call(`/worlds/${w}/items`, ash, { method: "POST", json: { fields: lamp } })).status, 404);
    assert.equal((await call(`/worlds/${w}/versions`, ash, { method: "POST" })).status, 404);
    const acting = await call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp }, actingAs: "someone" });
    assert.deepEqual([acting.status, acting.body.reason], [422, "acting-as"]);
  } finally {
    await app.close();
  }
});
