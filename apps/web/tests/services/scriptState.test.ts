import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarService } from "@tew/services/calendar";
import { scriptStateService } from "@tew/services/scriptState";
import { SINGLE } from "@tew/services/scope";
import { sqliteCalendar } from "@/lib/db/calendarRepository";
import { sqliteScriptState } from "@/lib/db/scriptStateRepository";


test("the service stamps the campaign's game time: when a trigger was made, and when it went off", () => {
  const cal = calendarService(sqliteCalendar);
  cal.setTime(SINGLE, 30);
  const s = scriptStateService(sqliteScriptState, cal);
  const id = s.addTrigger(SINGLE, { prelude: [], condition: "x", action: "", watches: {}, levelId: null });
  assert.equal(s.triggers(SINGLE)[0].created, 30);
  cal.setTime(SINGLE, 31);
  s.recordCheck(SINGLE, id, true, {}, false);
  assert.equal(s.triggers(SINGLE)[0].fired, null, "held, but didn't fire");
  s.recordCheck(SINGLE, id, true, {}, true);
  assert.equal(s.triggers(SINGLE)[0].fired, 31);
});
