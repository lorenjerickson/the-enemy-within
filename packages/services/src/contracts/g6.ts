/**
 * G6's contract for a world's media library (g6-tasks.md task 3): an upload begins pending and is registered only
 * once its object is there as promised; a world's media is never seen from another world; only its GM changes it;
 * a used asset can't be removed; uploads never registered are cleared. Both stores run it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ArtifactId } from "@wanderlust/domain";
import { isServiceError, type ServiceErrorKind } from "../errors.ts";
import type { MediaFields } from "@wanderlust/domain";
import { beginUpload, changeMedia, clearStale, getMedia, listMedia, registerUpload, removeMedia, type MediaRepository } from "../media.ts";
import { mediaKey, memoryObjects } from "../objects.ts";
import type { Repositories } from "./g1.ts";

export type MediaRepositories = Repositories & { media: MediaRepository };
export type MakeMedia = () => Promise<MediaRepositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);
const png: MediaFields = { name: "Ada", kind: "image", use: "portrait", contentType: "image/png", bytes: 4 };

async function rejects(p: Promise<unknown>, kind: ServiceErrorKind, reason?: string) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(isServiceError(e, kind), `expected ${kind}, got ${e instanceof Error ? e.message : String(e)}`);
    if (reason) assert.equal((e as { reason?: string }).reason, reason);
    return true;
  });
}

export function mediaStoreContract(make: MakeMedia) {
  let repos: (MediaRepositories & { close(): Promise<void> }) | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    const world = await r.scopes.createWorld(gm, `World ${unique()}`);
    const objects = memoryObjects();
    const { authoring, media } = r;
    const lib = {
      begin: (sc: typeof world, f: MediaFields) => beginUpload(authoring, media, sc, f),
      register: (sc: typeof world, id: ArtifactId) => registerUpload(authoring, media, objects, sc, id),
      get: (sc: typeof world, id: ArtifactId) => getMedia(authoring, media, sc, id),
      list: (sc: typeof world, f?: Parameters<typeof listMedia>[3]) => listMedia(authoring, media, sc, f),
      change: (sc: typeof world, id: ArtifactId, c: Parameters<typeof changeMedia>[4]) => changeMedia(authoring, media, sc, id, c),
      remove: (sc: typeof world, id: ArtifactId) => removeMedia(authoring, media, objects, sc, id),
      clear: (sc: typeof world, now?: number) => clearStale(authoring, media, objects, sc, now),
      pendingToo: (sc: typeof world, id: ArtifactId) => getMedia(authoring, media, sc, id, true),
    };
    return { ...r, gm, world, objects, lib };
  };

  test("an upload begins pending, unseen, and is registered once its object is there as promised", async () => {
    const { lib, objects, world } = await setUp();
    const m = await lib.begin(world, png);
    assert.equal(m.status, "pending");
    assert.deepEqual(await lib.list(world), []);
    await rejects(lib.register(world, m.id), "refused", "not-uploaded");
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(9), "image/png");
    await rejects(lib.register(world, m.id), "refused", "mismatch");
    assert.equal(await objects.head(mediaKey(world.worldId, m.id)), null, "a file that isn't what was promised is thrown away");
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(4), "image/png");
    const ready = await lib.register(world, m.id);
    assert.deepEqual([ready.status, ready.name, ready.bytes], ["ready", "Ada", 4]);
    assert.deepEqual((await lib.list(world)).map((x) => x.id), [m.id]);
    assert.equal((await lib.register(world, m.id)).status, "ready", "registering twice is harmless");
  });

  test("the library filters by kind and use, by name; rename and change of use", async () => {
    const { lib, objects, world } = await setUp();
    const add = async (n: Partial<MediaFields>) => {
      const m = await lib.begin(world, { ...png, ...n });
      await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(m.bytes), m.contentType);
      return lib.register(world, m.id);
    };
    const a = await add({ name: "Map", use: "map" });
    const b = await add({ name: "Rain", kind: "audio", use: "ambient", contentType: "audio/mpeg", bytes: 7 });
    assert.deepEqual((await lib.list(world, { kind: "audio" })).map((x) => x.name), ["Rain"]);
    assert.deepEqual((await lib.list(world, { use: "map" })).map((x) => x.name), ["Map"]);
    assert.equal((await lib.list(world)).length, 2);
    const renamed = await lib.change(world, a.id, { name: "Old harbour", use: "background" });
    assert.deepEqual([renamed.name, renamed.use, renamed.bytes], ["Old harbour", "background", 4]);
    assert.ok(b.createdAt >= a.createdAt);
  });

  test("another world's GM, or a GM acting as a character, can't see or change the library", async () => {
    const { lib, objects, world, accounts, scopes } = await setUp();
    const m = await lib.begin(world, png);
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(4), "image/png");
    await lib.register(world, m.id);
    const other = (await accounts.create(`other-${unique()}@example.test`, ["gm"])).id;
    const theirs = await scopes.createWorld(other, `Theirs ${unique()}`);
    assert.equal(await lib.get(theirs, m.id), undefined);
    assert.deepEqual(await lib.list(theirs), []);
    await rejects(lib.change(theirs, m.id, { name: "Mine" }), "not-found");
    await rejects(lib.register(theirs, m.id), "not-found");
    const acting = { ...world, as: "character" } as unknown as typeof world;
    await rejects(lib.begin(acting, png), "forbidden");
    await rejects(lib.change(acting, m.id, { name: "x" }), "forbidden");
  });

  test("a used asset can't be removed; an unused one goes, object and all", async () => {
    const { lib, objects, world, authoring } = await setUp();
    const m = await lib.begin(world, png);
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(4), "image/png");
    await lib.register(world, m.id);
    const lamp = await authoring.create(world, { kind: "item", fields: { name: "Lamp" }, links: [{ kind: "image", to: m.id }] });
    await assert.rejects(lib.remove(world, m.id), (e: unknown) => {
      assert.ok(isServiceError(e, "conflict"));
      assert.deepEqual((e as { details?: unknown }).details, { usedBy: [{ kind: "item", id: lamp.id, name: "Lamp" }] });
      return true;
    });
    await authoring.revise(world, "item", lamp.id, lamp.base, { links: [] });
    await lib.remove(world, m.id);
    assert.equal(await lib.get(world, m.id), undefined);
    assert.equal(await objects.head(mediaKey(world.worldId, m.id)), null);
    await rejects(lib.remove(world, m.id), "not-found");
  });

  test("a campaign can use what's put in the world's media after the version it's on, until that's removed", async () => {
    const { scopes, authoring, gm, world, lib, objects } = await setUp();
    const campaign = await scopes.createCampaign(world, "Nights"), id = (await lib.begin(world, png)).id;
    await objects.put(mediaKey(world.worldId, id), new Uint8Array([1, 2, 3, 4]), "image/png");
    await lib.register(world, id);
    const item = await authoring.create(campaign, { kind: "item", fields: { name: "Hat" }, links: [{ kind: "image", to: id }] });
    assert.deepEqual(item.links.map((l) => l.to), [id]);
    const other = await scopes.createCampaign(await scopes.createWorld(gm, `World ${unique()}`), "Days");
    await rejects(authoring.create(other, { kind: "item", fields: { name: "Hat" }, links: [{ kind: "image", to: id }] }), "not-found");
    await authoring.remove(world, "media", id, (await authoring.get(world, "media", id))!.base);
    await rejects(authoring.create(campaign, { kind: "item", fields: { name: "Cap" }, links: [{ kind: "image", to: id }] }), "not-found");
  });

  test("uploads never registered are cleared after a day; recent ones stay", async () => {
    const { lib, objects, world } = await setUp();
    const m = await lib.begin(world, png);
    await lib.clear(world);
    assert.equal((await lib.pendingToo(world, m.id))?.status, "pending");
    await lib.clear(world, Date.now() + 25 * 3600 * 1000);
    assert.equal(await lib.get(world, m.id), undefined);
  });
}
