import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarService, type CalendarRepository } from "../src/calendar.ts";
import { calendarContract } from "../src/contracts/calendar.ts";
import { SINGLE } from "../src/scope.ts";

/** A calendar in memory: the service's tests run on it, and it must keep the contract like any other. */
function memoryCalendar(): CalendarRepository {
  let now = 0, timers: { name: string; started: number; duration: number | null }[] = [];
  return {
    gameTime: () => now,
    setGameTime: (_s, m) => void (now = Math.max(0, m)),
    timers: (s) => [...timers].sort((a, b) => a.name.localeCompare(b.name)).map((t) => ({ campaignId: s.campaignId, ...t })),
    saveTimers: (_s, t) => void (timers = t.map((x) => ({ ...x }))),
  };
}

calendarContract("memory calendar", memoryCalendar, SINGLE);

test("advancing a round at a time adds up exactly (ten 0.1-minute rounds are one minute)", () => {
  const cal = calendarService(memoryCalendar());
  for (let i = 0; i < 10; i++) cal.advance(SINGLE, 0.1);
  assert.equal(cal.now(SINGLE), 1);
});

test("advance returns the new time, and never goes below 0", () => {
  const cal = calendarService(memoryCalendar());
  assert.equal(cal.advance(SINGLE, 30), 30);
  assert.equal(cal.advance(SINGLE, -100), 0);
});

test("later is when something lasting that long from now ends, without moving the clock", () => {
  const cal = calendarService(memoryCalendar());
  cal.advance(SINGLE, 10);
  assert.equal(cal.later(SINGLE, 0.3), 10.3);
  assert.equal(cal.now(SINGLE), 10);
});
