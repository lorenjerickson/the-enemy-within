import { test } from "node:test";
import assert from "node:assert/strict";
import { Campaign, Owner, Story, World } from "../src/index.ts";

test("ownership: a world, a campaign in it, a story in that; an owner is one or the other", () => {
  const world = World.parse({ id: 1, ownerId: 1, name: "Victorian London", description: "" });
  const campaign = Campaign.parse({ id: 1, worldId: world.id, ownerId: 1, name: "The Enemy Within", description: "", gameTime: 0 });
  assert.equal(Story.parse({ id: 1, campaignId: campaign.id, title: "The Ripper", description: "" }).campaignId, 1);
  assert.equal(Campaign.safeParse({ id: 2, ownerId: 1, name: "No world", description: "", gameTime: 0 }).success, false, "a campaign belongs to a world");
  assert.equal(Owner.parse({ kind: "campaign", campaignId: 1 }).kind, "campaign");
  assert.equal(Owner.safeParse({ kind: "campaign", worldId: 1 }).success, false);
  assert.equal(World.safeParse({ id: 3, ownerId: 1, name: "", description: "" }).success, false, "named");
});
