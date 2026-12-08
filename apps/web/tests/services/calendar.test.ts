import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarService } from "@tew/services/calendar";
import { sqliteCalendar } from "@/lib/db/calendarRepository";
import { RUN } from "../db/seed";


test("advancing a round at a time adds up exactly (ten 0.1-minute rounds are one minute)", () => {
  const cal = calendarService(sqliteCalendar);
  cal.setTime(RUN, 0);
  for (let i = 0; i < 10; i++) cal.advance(RUN, 0.1);
  assert.equal(cal.now(RUN), 1);
});

test("advance returns the new time, and never goes below 0", () => {
  const cal = calendarService(sqliteCalendar);
  cal.setTime(RUN, 0);
  assert.equal(cal.advance(RUN, 30), 30);
  assert.equal(cal.advance(RUN, -100), 0);
});

test("later is when something lasting that long from now ends, without moving the clock", () => {
  const cal = calendarService(sqliteCalendar);
  cal.setTime(RUN, 0);
  cal.advance(RUN, 10);
  assert.equal(cal.later(RUN, 0.3), 10.3);
  assert.equal(cal.now(RUN), 10);
});
