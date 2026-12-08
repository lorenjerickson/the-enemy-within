import { test } from "node:test";
import assert from "node:assert/strict";
import type { UserId } from "@tew/domain";
import { calendarService } from "@tew/services/calendar";
import { sqliteCalendar } from "@/lib/db/calendarRepository";
import { sqliteGameSessions } from "@/lib/db/gameSessionsRepository";
import { PRESENCE_MS, gameSessionsService } from "@tew/services/gameSessions";
import { db } from "@/lib/db/connection";
import { RUN } from "../db/seed";


const user = (name: string) => Number(db.prepare("INSERT INTO users (name, username, password_hash) VALUES (?, ?, 'x')").run(name, name.toLowerCase()).lastInsertRowid) as UserId;
const ada = user("Ada"), bo = user("Bo");
function setup(gameMinutes = 0) {
  let ms = Date.parse("2026-11-29T19:00:00.000Z");
  const clock = { now: () => new Date(ms) }, tick = (by: number) => void (ms += by);
  const calendar = calendarService(sqliteCalendar);
  calendar.setTime(RUN, gameMinutes);
  return { s: gameSessionsService(sqliteGameSessions, calendar, clock), tick };
}

test("a session opens at the campaign's game time and the wall clock, and begins and ends then", () => {
  const { s, tick } = setup(90);
  const open = s.start(RUN, "{}");
  assert.equal(open.gameTime, 90);
  assert.equal(open.startedAt, "2026-11-29T19:00:00.000Z");
  tick(60_000);
  s.begin(RUN, open.id);
  assert.equal(s.open(RUN)?.beganAt, "2026-11-29T19:01:00.000Z");
  s.end(RUN, open.id, "done");
  assert.equal(s.open(RUN), undefined);
});

test("present: checked in within the window, not counting anyone kept out", () => {
  const { s, tick } = setup();
  const open = s.start(RUN, "{}");
  s.markPresent(RUN, open.id, ada);
  s.markPresent(RUN, open.id, bo);
  assert.deepEqual(s.present(RUN, open.id).sort(), [ada, bo]);
  s.setMember(RUN, open.id, bo, "removed");
  assert.deepEqual(s.present(RUN, open.id), [ada]);
  assert.equal(s.isRemoved(RUN, open.id, bo), true);
  tick(PRESENCE_MS + 1);
  assert.deepEqual(s.present(RUN, open.id), []);
  s.setMember(RUN, open.id, ada, "gm");
  assert.deepEqual(s.playedByGm(RUN, open.id), [ada]);
});

test("log: lines go to the running session at the game time; with none running, nowhere", () => {
  const { s } = setup(12);
  s.log(RUN, "Before anything: dropped.");
  const open = s.start(RUN, "{}");
  s.log(RUN, "The door creaks.");
  assert.deepEqual(s.events(RUN, open.id), [{ sessionId: open.id, gameTime: 12, text: "The door creaks." }]);
});
