import { test } from "node:test";
import assert from "node:assert/strict";
import { CampaignId, WorldId } from "../src/index.ts";

test("ids: positive whole numbers, each its own kind", () => {
  assert.equal(WorldId.parse(3), 3);
  assert.equal(CampaignId.safeParse(0).success, false);
  assert.equal(CampaignId.safeParse(1.5).success, false);
});
