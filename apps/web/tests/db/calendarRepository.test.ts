import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId } from "@tew/domain";
import { calendarContract } from "@tew/services/contracts/calendar";
import { SINGLE } from "@tew/services/scope";
import { sqliteCalendar } from "@/lib/db/calendarRepository";

calendarContract("SQLite calendar", () => sqliteCalendar, SINGLE);

test("SQLite calendar: only today's campaign until Phase 5", () => {
  assert.throws(() => sqliteCalendar.gameTime({ ...SINGLE, campaignId: 2 as CampaignId }));
});
