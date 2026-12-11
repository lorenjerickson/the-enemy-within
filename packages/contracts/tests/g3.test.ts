import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeItem, CreateItem, DraftsChanged, G3_ROUTES, Item } from "../src/index.ts";

const id = "01938a4e-7c1f-7a3b-9d2e-000000000001";
const dagger = { name: "Dagger", type: "weapon", description: "Short and sharp.", image: null, weight: 1 };

test("items: a name, one of today's types, a description and a picture (or none); weight optional, never negative", () => {
  assert.ok(CreateItem.safeParse({ fields: dagger }).success);
  assert.ok(CreateItem.safeParse({ fields: { ...dagger, weight: undefined } }).success);
  assert.ok(!CreateItem.safeParse({ fields: { ...dagger, type: "wand" } }).success);
  assert.ok(!CreateItem.safeParse({ fields: { ...dagger, name: " " } }).success);
  assert.ok(!CreateItem.safeParse({ fields: { ...dagger, weight: -1 } }).success);
  assert.ok(ChangeItem.safeParse({ fields: { weight: 2 } }).success, "a change names only what changes");
  assert.ok(Item.safeParse({ id, fields: dagger, revision: 3, origin: "changed-here" }).success);
});

test("the socket's update names the scope, the item and its revision (null when removed)", () => {
  assert.ok(DraftsChanged.safeParse({ worldId: id, campaignId: null, kind: "item", id, revision: 2 }).success);
  assert.ok(DraftsChanged.safeParse({ worldId: id, campaignId: id, kind: "item", id, revision: null }).success);
});

test("routes: unique, and every one under a world's address", () => {
  const all = [...Object.values(G3_ROUTES.worldItems), ...Object.values(G3_ROUTES.campaignItems),
    G3_ROUTES.publish, G3_ROUTES.versions, G3_ROUTES.campaigns, G3_ROUTES.createCampaign, G3_ROUTES.updateToLatest];
  const keys = all.map((r) => `${r.method} ${r.path}`);
  assert.equal(new Set(keys).size, keys.length);
  for (const r of all) assert.match(r.path, /^\/worlds\/:w/);
});
