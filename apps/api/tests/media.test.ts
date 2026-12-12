/** The G6 calls over HTTP on in-memory stores and an in-memory bucket: upload, register, library, rename, an item's
 * picture, removal refused while used, another GM kept out, usage counted, and no storage refused plainly. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryObjects } from "@wanderlust/services";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

async function world(objects: ReturnType<typeof memoryObjects> | null = memoryObjects()) {
  const t = await setUp([], new Outbox(), undefined, undefined, undefined, objects);
  const loren = await t.token("email|loren", "loren@example.test");
  await t.call("/me", loren);
  const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
  return { ...t, loren, w, objects };
}
const ada = { name: "Ada", contentType: "image/png", bytes: 4, use: "portrait" };

test("upload: a ticket, the bytes sent, registered; the library lists it with a viewing link", async () => {
  const { app, call, loren, w, objects, repos } = await world();
  try {
    const ticket = await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: ada });
    assert.equal(ticket.status, 201);
    assert.deepEqual(ticket.body.headers, { "content-type": "image/png" });
    const early = await call(`/worlds/${w}/media`, loren, { method: "POST", json: { assetId: ticket.body.assetId } });
    assert.deepEqual([early.status, early.body.reason], [422, "not-uploaded"]);
    objects!.upload(ticket.body.url, new Uint8Array(4), "image/png");
    const made = await call(`/worlds/${w}/media`, loren, { method: "POST", json: { assetId: ticket.body.assetId } });
    assert.deepEqual([made.status, made.body.name, made.body.kind, made.body.createdBy, made.body.usedBy], [201, "Ada", "image", "loren@example.test", []]);
    assert.deepEqual(objects!.get(made.body.url), new Uint8Array(4), "the viewing link gives the bytes");
    const list = await call(`/worlds/${w}/media?kind=image`, loren);
    assert.deepEqual(list.body.assets.map((a: { id: string }) => a.id), [made.body.id]);
    assert.deepEqual((await call(`/worlds/${w}/media?kind=audio`, loren)).body.assets, []);
    const renamed = await call(`/worlds/${w}/media/${made.body.id}`, loren, { method: "PATCH", json: { name: "Ada Lovelace", use: "token" } });
    assert.deepEqual([renamed.body.name, renamed.body.use], ["Ada Lovelace", "token"]);
    const s = await repos.scopes.prove((await repos.accounts.byEmail("loren@example.test"))!.id, { worldId: w } as never, "gm");
    const days = await repos.usage.days(s);
    assert.deepEqual(days.map((d) => [d.kind, d.bytes > 0]), [["media-stored", true], ["media-viewed", true]]);
  } finally {
    await app.close();
  }
});

test("refusals: too large, not a media type; a file that isn't the one promised is thrown away", async () => {
  const { app, call, loren, w, objects } = await world();
  try {
    const big = await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: { ...ada, bytes: 21 * 2 ** 20 } });
    assert.deepEqual([big.status, big.body.issues[0].message], [400, "too-large"]);
    const pdf = await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: { ...ada, contentType: "application/pdf" } });
    assert.deepEqual([pdf.status, pdf.body.issues[0].message], [400, "not-a-media-type"]);
    const ticket = (await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: ada })).body;
    objects!.upload(ticket.url, new Uint8Array(400), "image/png");
    const r = await call(`/worlds/${w}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } });
    assert.deepEqual([r.status, r.body.reason], [422, "mismatch"]);
    assert.deepEqual(objects!.keys(), []);
  } finally {
    await app.close();
  }
});

test("an item's picture comes from the library; a used asset can't be removed, then can", async () => {
  const { app, call, loren, w, objects } = await world();
  try {
    const ticket = (await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: ada })).body;
    objects!.upload(ticket.url, new Uint8Array(4), "image/png");
    const asset = (await call(`/worlds/${w}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } })).body;
    const lamp = { name: "Lamp", type: "utility", description: "", image: asset.id, value: 1, rarity: "mundane", quality: "common" };
    const item = await call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp } });
    assert.deepEqual([item.status, item.body.fields.image], [201, asset.id]);
    const nowhere = await call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: { ...lamp, image: crypto.randomUUID() } } });
    assert.equal(nowhere.status, 400);
    assert.deepEqual((await call(`/worlds/${w}/media/${asset.id}`, loren)).body.usedBy, [{ kind: "item", id: item.body.id, name: "Lamp" }]);
    const refused = await call(`/worlds/${w}/media/${asset.id}`, loren, { method: "DELETE" });
    assert.deepEqual([refused.status, refused.body.details], [409, { usedBy: [{ kind: "item", id: item.body.id, name: "Lamp" }] }]);
    const cleared = await call(`/worlds/${w}/items/${item.body.id}`, loren, { method: "PATCH", json: { fields: { image: null } }, ifMatch: 1 });
    assert.equal(cleared.body.fields.image, null);
    const renamed = await call(`/worlds/${w}/items/${item.body.id}`, loren, { method: "PATCH", json: { fields: { name: "Old lamp" } }, ifMatch: 2 });
    assert.equal(renamed.body.fields.image, null, "a change without image leaves the picture as it is");
    assert.equal((await call(`/worlds/${w}/media/${asset.id}`, loren, { method: "DELETE" })).status, 204);
    assert.deepEqual(objects!.keys(), []);
  } finally {
    await app.close();
  }
});

test("another GM can't see, upload to or use the world's media", async () => {
  const { app, call, loren, w, objects, token, repos } = await world();
  try {
    const ticket = (await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: ada })).body;
    objects!.upload(ticket.url, new Uint8Array(4), "image/png");
    const asset = (await call(`/worlds/${w}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } })).body;
    await repos.accounts.create("jack@example.test", ["gm"]);
    const jack = await token("email|jack", "jack@example.test");
    await call("/me", jack);
    assert.equal((await call(`/worlds/${w}/media`, jack)).status, 404);
    assert.equal((await call(`/worlds/${w}/media/uploads`, jack, { method: "POST", json: ada })).status, 404);
    const theirs = (await call("/worlds", jack, { method: "POST", json: { name: "Elsewhere" } })).body.id;
    assert.equal((await call(`/worlds/${theirs}/media/${asset.id}`, jack)).status, 404);
    const lamp = { name: "Lamp", type: "utility", description: "", image: asset.id, value: 1, rarity: "mundane", quality: "common" };
    assert.equal((await call(`/worlds/${theirs}/items`, jack, { method: "POST", json: { fields: lamp } })).status, 400);
  } finally {
    await app.close();
  }
});

test("with no object storage set up, the library refuses plainly", async () => {
  const { app, call, loren, w } = await world(null);
  try {
    const r = await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: ada });
    assert.deepEqual([r.status, r.body.reason], [422, "no-storage"]);
  } finally {
    await app.close();
  }
});

test("a file named by a UUID uploads, shown by its short name; its exact name is kept", async () => {
  const { app, call, loren, w, objects, repos } = await world();
  try {
    const name = "3e574063-60b3-4607-8140-83244460357d.png";
    const ticket = (await call(`/worlds/${w}/media/uploads`, loren, { method: "POST", json: { ...ada, name } })).body;
    objects!.upload(ticket.url, new Uint8Array(4), "image/png");
    const made = await call(`/worlds/${w}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } });
    assert.deepEqual([made.status, made.body.name], [201, "3e574063.png"]);
    const s = await repos.scopes.prove((await repos.accounts.byEmail("loren@example.test"))!.id, { worldId: w } as never, "gm");
    assert.equal((await repos.media.states(s)).get(ticket.assetId)?.originalName, name);
  } finally {
    await app.close();
  }
});
