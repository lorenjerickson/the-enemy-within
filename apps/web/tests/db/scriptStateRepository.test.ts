import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId } from "@tew/domain";
import { scriptStateContract } from "@tew/services/contracts/scriptState";
import { sqliteScriptState } from "@/lib/db/scriptStateRepository";
import { RUN } from "./seed";

scriptStateContract("SQLite script state", () => sqliteScriptState, RUN);

test("SQLite script state: a run that isn't there, or isn't in that campaign, is refused (no default run)", () => {
  assert.throws(() => sqliteScriptState.vars({ ...RUN, campaignId: 2 as CampaignId }), /No run/);
  assert.throws(() => sqliteScriptState.vars({ ...RUN, runId: 99 as never }), /No run/);
});
