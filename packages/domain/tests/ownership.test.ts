import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { Campaign, Owner, Story, World } from "../src/index.ts";

test("ownership: a world, a campaign in it, a story in that; an owner is one or the other", () => {
  const world = World.parse({ id: u(1), ownerId: u(1), name: "Victorian London", description: "" });
  const campaign = Campaign.parse({ id: u(1), worldId: world.id, ownerId: u(1), name: "The Enemy Within", description: "", gameTime: 0 });
  assert.equal(Story.parse({ id: u(1), campaignId: campaign.id, title: "The Ripper", description: "" }).campaignId, u(1));
  assert.equal(Campaign.safeParse({ id: u(2), ownerId: u(1), name: "No world", description: "", gameTime: 0 }).success, false, "a campaign belongs to a world");
  assert.equal(Owner.parse({ kind: "campaign", campaignId: u(1) }).kind, "campaign");
  assert.equal(Owner.safeParse({ kind: "campaign", worldId: u(1) }).success, false);
  assert.equal(World.safeParse({ id: u(3), ownerId: u(1), name: "", description: "" }).success, false, "named");
});
