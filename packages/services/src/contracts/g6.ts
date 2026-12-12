/**
 * G6's contract for a world's media library (g6-tasks.md task 3): an upload begins pending and is registered only
 * once its object is there as promised; a world's media is never seen from another world; only its GM changes it;
 * a used asset can't be removed; uploads never registered are cleared. Both stores run it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ArtifactId } from "@wanderlust/domain";
import { isServiceError, type ServiceErrorKind } from "../errors.ts";
import { clearStale, registerUpload, removeMedia, type MediaRepository, type NewMedia } from "../media.ts";
import { mediaKey, memoryObjects } from "../objects.ts";
import type { Repositories } from "./g1.ts";

export type MediaRepositories = Repositories & { media: MediaRepository };
export type MakeMedia = () => Promise<MediaRepositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);
const png: NewMedia = { name: "Ada", kind: "image", use: "portrait", contentType: "image/png", bytes: 4 };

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
    return { ...r, gm, world, objects: memoryObjects() };
  };

  test("an upload begins pending, unseen, and is registered once its object is there as promised", async () => {
    const { media, objects, world } = await setUp();
    const m = await media.begin(world, png);
    assert.equal(m.status, "pending");
    assert.deepEqual(await media.list(world), []);
    await rejects(registerUpload(media, objects, world, m.id), "refused", "not-uploaded");
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(9), "image/png");
    await rejects(registerUpload(media, objects, world, m.id), "refused", "mismatch");
    assert.equal(await objects.head(mediaKey(world.worldId, m.id)), null, "a file that isn't what was promised is thrown away");
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(4), "image/png");
    const ready = await registerUpload(media, objects, world, m.id);
    assert.deepEqual([ready.status, ready.name, ready.bytes], ["ready", "Ada", 4]);
    assert.deepEqual((await media.list(world)).map((x) => x.id), [m.id]);
    assert.equal((await registerUpload(media, objects, world, m.id)).status, "ready", "registering twice is harmless");
  });

  test("the library filters by kind and use, newest first; rename and change of use", async () => {
    const { media, objects, world } = await setUp();
    const add = async (n: Partial<NewMedia>) => {
      const m = await media.begin(world, { ...png, ...n });
      await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(m.bytes), m.contentType);
      return registerUpload(media, objects, world, m.id);
    };
    const a = await add({ name: "Map", use: "map" });
    const b = await add({ name: "Rain", kind: "audio", use: "ambient", contentType: "audio/mpeg", bytes: 7 });
    assert.deepEqual((await media.list(world, { kind: "audio" })).map((x) => x.name), ["Rain"]);
    assert.deepEqual((await media.list(world, { use: "map" })).map((x) => x.name), ["Map"]);
    assert.equal((await media.list(world)).length, 2);
    const renamed = await media.change(world, a.id, { name: "Old harbour", use: "background" });
    assert.deepEqual([renamed.name, renamed.use, renamed.bytes], ["Old harbour", "background", 4]);
    assert.ok(b.createdAt >= a.createdAt);
  });

  test("another world's GM, or a GM acting as a character, can't see or change the library", async () => {
    const { media, objects, world, accounts, scopes } = await setUp();
    const m = await media.begin(world, png);
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(4), "image/png");
    await registerUpload(media, objects, world, m.id);
    const other = (await accounts.create(`other-${unique()}@example.test`, ["gm"])).id;
    const theirs = await scopes.createWorld(other, `Theirs ${unique()}`);
    assert.equal(await media.get(theirs, m.id), undefined);
    assert.deepEqual(await media.list(theirs), []);
    await rejects(media.change(theirs, m.id, { name: "Mine" }), "not-found");
    const acting = { ...world, as: "character" } as unknown as typeof world;
    await rejects(media.begin(acting, png), "forbidden");
    await rejects(media.change(acting, m.id, { name: "x" }), "forbidden");
  });

  test("a used asset can't be removed; an unused one goes, object and all", async () => {
    const { media, objects, world, authoring } = await setUp();
    const m = await media.begin(world, png);
    await objects.put(mediaKey(world.worldId, m.id), new Uint8Array(4), "image/png");
    await registerUpload(media, objects, world, m.id);
    const lamp = await authoring.create(world, { kind: "item", fields: { name: "Lamp", type: "utility", description: "", image: m.id, value: 1, rarity: "mundane", quality: "common" } } as never);
    await assert.rejects(removeMedia(media, objects, authoring, world, m.id), (e: unknown) => {
      assert.ok(isServiceError(e, "conflict"));
      assert.deepEqual((e as { details?: unknown }).details, { usedBy: [{ kind: "item", id: lamp.id, name: "Lamp" }] });
      return true;
    });
    await authoring.revise(world, "item", lamp.id, lamp.base, { fields: { image: null } } as never);
    await removeMedia(media, objects, authoring, world, m.id);
    assert.equal(await media.get(world, m.id), undefined);
    assert.equal(await objects.head(mediaKey(world.worldId, m.id)), null);
    await rejects(removeMedia(media, objects, authoring, world, m.id as ArtifactId), "not-found");
  });

  test("uploads never registered are cleared after a day; recent ones stay", async () => {
    const { media, objects, world } = await setUp();
    const m = await media.begin(world, png);
    await clearStale(media, objects, world);
    assert.equal((await media.get(world, m.id))?.status, "pending");
    await clearStale(media, objects, world, Date.now() + 25 * 3600 * 1000);
    assert.equal(await media.get(world, m.id), undefined);
  });
}
