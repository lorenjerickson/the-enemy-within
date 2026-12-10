import { test } from "node:test";
import assert from "node:assert/strict";
import { CampaignId, WorldId } from "../src/index.ts";
import { u } from "./u.ts";

test("ids: UUIDv7, each its own kind; numbers are refused (S7)", () => {
  assert.equal(WorldId.parse(u(3)), u(3));
  assert.equal(CampaignId.safeParse(1).success, false);
  assert.equal(CampaignId.safeParse("not-an-id").success, false);
});
