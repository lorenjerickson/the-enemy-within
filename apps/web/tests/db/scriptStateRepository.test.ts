import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId } from "@tew/domain";
import { scriptStateContract } from "@tew/services/contracts/scriptState";
import { SINGLE } from "@tew/services/scope";
import { sqliteScriptState } from "@/lib/db/scriptStateRepository";

scriptStateContract("SQLite script state", () => sqliteScriptState, SINGLE);

test("SQLite script state: only today's campaign until Phase 5", () => {
  assert.throws(() => sqliteScriptState.vars({ ...SINGLE, campaignId: 2 as CampaignId }));
});
