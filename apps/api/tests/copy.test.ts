/** Copying the frozen app's media (G6 task 7), on in-memory stores: names and uses from the old assets table, the old
 * file name kept, references found or missing, a file the library doesn't take refused, and a second run copies nothing. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { inMemoryRepositories, listMedia, mediaKey, memoryObjects, type WorldScope } from "@wanderlust/services";
import { copyMedia, type OldFile } from "../src/media/copy.ts";

const file = (name: string, n: number): OldFile => ({ name, bytes: n, read: async () => new Uint8Array(n).fill(7) });

test("the old media is copied once, named as the old app named it, and every reference is checked", async () => {
  const r = inMemoryRepositories(), objects = memoryObjects();
  const gm = (await r.accounts.create("gm-copy@example.test", ["gm"])).id;
  const world = (await r.scopes.createWorld(gm, "Imported")) as WorldScope;
  const files = [file("a1.png", 5), file("rain.mp3", 9), file("notes.txt", 3)];
  const assets = [{ id: 1, name: "Armored Vest", usage: "tile", url: "/images/a1.png" }, { id: 2, name: "Rain", usage: "ambient", url: "/images/rain.mp3" }];
  const refs = [
    { table: "items", column: "image", row: "1", file: "a1.png" },
    { table: "ambient_clips", column: "asset_id", row: "4", file: "rain.mp3" },
    { table: "items", column: "image", row: "2", file: "item-1-great-axe.png" },
  ];
  const first = await copyMedia(r, objects, world, files, assets, refs);
  assert.deepEqual(first.summary, { files: 3, copied: 2, alreadyCopied: 0, refused: 1, references: 3, found: 2, missing: 1, missingFiles: ["item-1-great-axe.png"] });
  const library = await listMedia(r.authoring, r.media, world);
  assert.deepEqual(library.map((m) => [m.name, m.use, m.originalName]).sort(), [["Armored Vest", "tile", "a1.png"], ["Rain", "ambient", "rain.mp3"]]);
  const vest = first.files.find((f) => f.file === "a1.png")!;
  assert.equal((await objects.head(mediaKey(world.worldId, vest.assetId)))?.bytes, 5);
  assert.match(vest.sha256, /^[0-9a-f]{64}$/);
  assert.equal(first.references[0]!.assetId, vest.assetId);

  const again = await copyMedia(r, objects, world, files, assets, refs);
  assert.deepEqual([again.summary.copied, again.summary.alreadyCopied, again.summary.found], [0, 2, 2]);
  assert.equal((await listMedia(r.authoring, r.media, world)).length, 2);
});
