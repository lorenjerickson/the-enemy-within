import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarService } from "@tew/services/calendar";
import { SINGLE } from "@tew/services/scope";
import { sqliteCalendar } from "@/lib/db/calendarRepository";


test("advancing a round at a time adds up exactly (ten 0.1-minute rounds are one minute)", () => {
  const cal = calendarService(sqliteCalendar);
  cal.setTime(SINGLE, 0);
  for (let i = 0; i < 10; i++) cal.advance(SINGLE, 0.1);
  assert.equal(cal.now(SINGLE), 1);
});

test("advance returns the new time, and never goes below 0", () => {
  const cal = calendarService(sqliteCalendar);
  cal.setTime(SINGLE, 0);
  assert.equal(cal.advance(SINGLE, 30), 30);
  assert.equal(cal.advance(SINGLE, -100), 0);
});

test("later is when something lasting that long from now ends, without moving the clock", () => {
  const cal = calendarService(sqliteCalendar);
  cal.setTime(SINGLE, 0);
  cal.advance(SINGLE, 10);
  assert.equal(cal.later(SINGLE, 0.3), 10.3);
  assert.equal(cal.now(SINGLE), 10);
});
