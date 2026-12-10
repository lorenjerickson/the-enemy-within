import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, WorldId } from "@wanderlust/domain";
import { SINGLE, assertSingle } from "../src/scope.ts";

test("today's world and campaign pass; any other is refused", () => {
  assertSingle(SINGLE);
  assertSingle({ worldId: SINGLE.worldId });
  assert.throws(() => assertSingle({ worldId: 2 as WorldId }));
  assert.throws(() => assertSingle({ worldId: SINGLE.worldId, campaignId: 2 as CampaignId }));
});
