import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId } from "@tew/domain";
import { calendarContract } from "@tew/services/contracts/calendar";
import { sqliteCalendar } from "@/lib/db/calendarRepository";
import { RUN } from "./seed";

calendarContract("SQLite calendar", () => sqliteCalendar, RUN);

test("SQLite calendar: a run that isn't there, or isn't in that campaign, is refused (no default run)", () => {
  assert.throws(() => sqliteCalendar.gameTime({ ...RUN, campaignId: 2 as CampaignId }), /No run/);
  assert.throws(() => sqliteCalendar.gameTime({ ...RUN, runId: 99 as never }), /No run/);
});
