import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient, type PutFile } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", a = "01938a4e-7c1f-7a3b-9d2e-000000000004";
const asset = {
  id: a, worldId: w, name: "Ada", kind: "image", use: "portrait", contentType: "image/png", bytes: 4, createdBy: "Loren",
  createdAt: "2026-12-12T00:00:00.000Z", url: "https://objects.test/get/x", urlExpiresAt: "2026-12-12T01:00:00.000Z", usedBy: [],
};
const png = { name: "ada.png", type: "image/png", size: 4, blob: new Blob([new Uint8Array(4)]) };

test("media: upload checks the file, gets a ticket, sends the bytes with progress, then registers", async () => {
  const seen: string[] = [], fractions: number[] = [];
  const put: PutFile = async (ticket, _file, progress) => { seen.push(`PUT ${ticket.url}`); progress(0.5); progress(1); return true; };
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", putFile: put, fetch: (async (url: string, init: RequestInit) => {
    seen.push(`${init.method} ${url} ${init.body ?? ""}`);
    return String(url).endsWith("/uploads")
      ? new Response(JSON.stringify({ assetId: a, url: "https://objects.test/put/k", headers: { "content-type": "image/png" }, expiresAt: "2026-12-12T00:10:00.000Z" }), { status: 201 })
      : new Response(JSON.stringify(asset), { status: 201 });
  }) as typeof fetch });
  const r = await api.world(w).media.upload(png, "portrait", (f) => fractions.push(f));
  assert.ok(r.ok && r.value.id === a);
  assert.deepEqual(seen, [
    `POST http://api/worlds/${w}/media/uploads {"name":"ada.png","contentType":"image/png","bytes":4,"use":"portrait"}`,
    "PUT https://objects.test/put/k",
    `POST http://api/worlds/${w}/media {"assetId":"${a}"}`,
  ]);
  assert.deepEqual(fractions, [0.5, 1]);
});

test("media: a file too large or of the wrong type is refused in the approved wording, before any call", async () => {
  let calls = 0;
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async () => { calls++; return new Response("{}"); }) as typeof fetch });
  const big = await api.world(w).media.upload({ ...png, size: 21 * 2 ** 20 }, "portrait");
  assert.deepEqual(big, { ok: false, error: { error: "too-large", message: "ada.png is too large (the most for image is 20 MB)." } });
  const pdf = await api.world(w).media.upload({ ...png, name: "notes.pdf", type: "application/pdf" }, "other");
  assert.deepEqual(pdf, { ok: false, error: { error: "not-a-media-type", message: "notes.pdf isn't a kind of file the library takes." } });
  assert.equal(calls, 0);
});

test("media: the list sends its filters; a refused removal says what uses the asset", async () => {
  const urls: string[] = [];
  const usedBy = [{ kind: "item", id: "01938a4e-7c1f-7a3b-9d2e-000000000005", name: "Lamp" }];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    urls.push(String(url));
    return init.method === "DELETE"
      ? new Response(JSON.stringify({ error: "conflict", message: "It's still used.", details: { usedBy } }), { status: 409 })
      : new Response(JSON.stringify({ assets: [asset] }), { status: 200 });
  }) as typeof fetch });
  const list = await api.world(w).media.list({ kind: "image", use: "portrait" });
  assert.ok(list.ok && list.value.assets.length === 1);
  assert.equal(urls[0], `http://api/worlds/${w}/media?kind=image&use=portrait`);
  const removed = await api.world(w).media.remove(a);
  assert.ok(!removed.ok);
  assert.deepEqual(removed.inUse, usedBy);
});
