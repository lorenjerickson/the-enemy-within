/**
 * G6 access end to end (task 8): the media calls on a fresh PostgreSQL database and the local object storage (RustFS
 * in docker-compose, a bucket of its own). The browser's part is done with fetch on the signed URLs: the upload, the
 * viewing link, and a link that has expired. Another GM is refused; a campaign uses its world's picture; removal
 * takes the object too. Needs `pnpm db:up`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { mediaKey } from "@wanderlust/services";
import { s3Objects, s3SettingsFromEnv } from "../src/media/s3.ts";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

const settings = {
  ...(s3SettingsFromEnv() ?? { endpoint: "http://localhost:9100", region: "us-east-1", accessKeyId: "wanderlust-dev", secretAccessKey: "wanderlust-dev-secret" }),
  bucket: "wanderlust-media-test",
};
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
const lamp = { name: "Lamp", type: "utility", description: "", image: null, value: 10, rarity: "mundane", quality: "common" };

test("G6 on PostgreSQL and object storage: upload, view, expiry, another GM refused, a campaign's picture, removal", async () => {
  const db = await freshDatabase();
  const objects = await s3Objects(settings, ["http://localhost:3100"]);
  const t = await setUp([], new Outbox(), postgresRepositories(db.pool) as never, undefined, undefined, objects);
  try {
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;

    const ticket = (await t.call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: { name: "Ada", contentType: "image/png", bytes: png.byteLength, use: "portrait" } })).body;
    const sent = await fetch(ticket.url, { method: "PUT", headers: ticket.headers, body: png });
    assert.equal(sent.status, 200, "the signed upload is accepted");
    const asset = await t.call(`/worlds/${w}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } });
    assert.deepEqual([asset.status, asset.body.bytes, asset.body.createdBy], [201, png.byteLength, "loren@example.test"]);
    const viewed = await fetch(asset.body.url);
    assert.deepEqual([viewed.status, new Uint8Array(await viewed.arrayBuffer())], [200, png]);
    assert.equal((await fetch(asset.body.url.split("?")[0])).status, 403, "nothing in the bucket is public");

    const brief = await objects.viewUrl(mediaKey(w, asset.body.id), 1);
    await new Promise((ok) => setTimeout(ok, 2100));
    assert.equal((await fetch(brief)).status, 403, "a link stops working once it expires");

    await t.call("/invitations", loren, { method: "POST", json: { name: "Ash", email: "ash@example.test", roles: ["gm"] } });
    const ash = await t.token("email|ash", "ash@example.test");
    await t.call("/me", ash);
    assert.equal((await t.call(`/worlds/${w}/media`, ash)).status, 404);
    assert.equal((await t.call(`/worlds/${w}/media/${asset.body.id}`, ash)).status, 404);
    const theirs = (await t.call("/worlds", ash, { method: "POST", json: { name: "Elsewhere" } })).body.id;
    assert.equal((await t.call(`/worlds/${theirs}/items`, ash, { method: "POST", json: { fields: { ...lamp, image: asset.body.id } } })).status, 400);

    await t.call(`/worlds/${w}/versions`, loren, { method: "POST" });
    const c = (await t.call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "C" } })).body;
    const inCampaign = await t.call(`/worlds/${w}/campaigns/${c.id}/items`, loren, { method: "POST", json: { fields: { ...lamp, image: asset.body.id } } });
    assert.deepEqual([inCampaign.status, inCampaign.body.fields.image], [201, asset.body.id]);
    const worldItem = (await t.call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: { ...lamp, name: "Old lamp", image: asset.body.id } } })).body;
    // It's kept while anything uses it: what a campaign has in its own copy of the world, and then what the world has.
    const refusedFor = async () => { const r = await t.call(`/worlds/${w}/media/${asset.body.id}`, loren, { method: "DELETE" }); return [r.status, r.body?.details?.usedBy.map((u: { name: string }) => u.name)]; };
    assert.deepEqual(await refusedFor(), [409, ["Lamp"]]);
    assert.equal((await t.call(`/worlds/${w}/campaigns/${c.id}/items/${inCampaign.body.id}`, loren, { method: "PATCH", json: { fields: { image: null } }, ifMatch: 1 })).status, 200);
    assert.deepEqual(await refusedFor(), [409, ["Old lamp"]]);
    await t.call(`/worlds/${w}/items/${worldItem.id}`, loren, { method: "PATCH", json: { fields: { image: null } }, ifMatch: 1 });
    assert.equal((await t.call(`/worlds/${w}/media/${asset.body.id}`, loren, { method: "DELETE" })).status, 204);
    assert.equal(await objects.head(mediaKey(w, asset.body.id)), null, "the object goes with it");
  } finally {
    await t.app.close();
    await db.drop();
  }
});
