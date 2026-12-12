import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeMedia, ItemFields, MEDIA_LIMITS, UploadRequest, formatBytes, kindOfType } from "../src/index.ts";

test("an upload is checked for its kind and size before any ticket is given", () => {
  assert.ok(UploadRequest.safeParse({ name: "Ada", contentType: "image/png", bytes: 1000, use: "portrait" }).success);
  const exe = UploadRequest.safeParse({ name: "x", contentType: "application/x-msdownload", bytes: 10, use: "other" });
  assert.deepEqual(!exe.success && exe.error.issues.map((i) => i.message), ["not-a-media-type"]);
  const big = UploadRequest.safeParse({ name: "x", contentType: "audio/mpeg", bytes: MEDIA_LIMITS.audio + 1, use: "ambient" });
  assert.deepEqual(!big.success && big.error.issues.map((i) => i.message), ["too-large"]);
  assert.equal(kindOfType("video/webm"), "video");
});

test("a change needs a name or a use; an item's image is an asset id; sizes read as people say them", () => {
  assert.ok(!ChangeMedia.safeParse({}).success);
  assert.ok(ChangeMedia.safeParse({ use: "token" }).success);
  const item = { name: "Lamp", type: "utility", description: "", value: 1, rarity: "mundane", quality: "common" };
  assert.ok(ItemFields.safeParse({ ...item, image: "01a26718-19b5-7011-85a0-3df83f2ec3d0" }).success);
  assert.ok(!ItemFields.safeParse({ ...item, image: "/images/lamp.png" }).success);
  assert.deepEqual([formatBytes(830_000), formatBytes(2_500_000), formatBytes(400 * 2 ** 20)], ["811 KB", "2.4 MB", "400 MB"]);
});
