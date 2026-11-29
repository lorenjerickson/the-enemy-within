import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameSession, SessionEvent, SessionId, SessionMember, UserId } from "@tew/domain";
import { calendarService, type CalendarRepository } from "../src/calendar.ts";
import { gameSessionsContract } from "../src/contracts/gameSessions.ts";
import { PRESENCE_MS, gameSessionsService, type GameSessionRepository } from "../src/gameSessions.ts";
import { SINGLE } from "../src/scope.ts";

/** Game sessions in memory: the service's tests run on it, and it keeps the contract like any other. */
function memorySessions(): GameSessionRepository {
  const sessions: GameSession[] = [], members: SessionMember[] = [], seen = new Map<string, number>(), events: SessionEvent[] = [];
  const find = (id: SessionId) => sessions.find((s) => s.id === id);
  return {
    sessions: () => [...sessions].reverse().map((s) => ({ ...s })),
    session: (_s, id) => { const s = find(id); return s && { ...s }; },
    open: () => { const s = [...sessions].reverse().find((x) => !x.endedAt); return s && { ...s }; },
    start(scope, at) {
      const s: GameSession = { id: (sessions.length + 1) as SessionId, campaignId: scope.campaignId, number: sessions.length + 1, ...at, beganAt: null, endedAt: null, summary: null };
      sessions.push(s);
      return { ...s };
    },
    begin: (_s, id, at) => { const s = find(id); if (s && !s.beganAt) s.beganAt = at; },
    end: (_s, id, at, summary) => { const s = find(id); if (s) Object.assign(s, { endedAt: at, summary }); },
    members: (_s, id) => members.filter((m) => m.sessionId === id).map((m) => ({ ...m })),
    setMember(_s, id, userId, status) {
      const i = members.findIndex((m) => m.sessionId === id && m.userId === userId);
      if (i >= 0) members.splice(i, 1);
      if (status) members.push({ sessionId: id, userId, status });
    },
    markPresent: (_s, id, userId, at) => void seen.set(`${id}:${userId}`, at),
    presentSince: (_s, id, since) => [...seen].filter(([k, at]) => k.startsWith(`${id}:`) && at > since).map(([k]) => Number(k.split(":")[1]) as UserId),
    addEvent: (_s, id, e) => void events.push({ sessionId: id, ...e }),
    events: (_s, id) => events.filter((e) => e.sessionId === id).map((e) => ({ ...e })),
  };
}
function memoryCalendar(minutes = 0): CalendarRepository {
  let now = minutes;
  return { gameTime: () => now, setGameTime: (_s, m) => void (now = m), timers: () => [], saveTimers: () => {} };
}

gameSessionsContract("memory game sessions", memorySessions, SINGLE, () => [101 as UserId, 102 as UserId]);

const ada = 7 as UserId, bo = 8 as UserId;
function setup(gameMinutes = 0) {
  let ms = Date.parse("2026-11-29T19:00:00.000Z");
  const clock = { now: () => new Date(ms) }, tick = (by: number) => void (ms += by);
  return { s: gameSessionsService(memorySessions(), calendarService(memoryCalendar(gameMinutes)), clock), tick };
}

test("a session opens at the campaign's game time and the wall clock, and begins and ends then", () => {
  const { s, tick } = setup(90);
  const open = s.start(SINGLE, "{}");
  assert.equal(open.gameTime, 90);
  assert.equal(open.startedAt, "2026-11-29T19:00:00.000Z");
  tick(60_000);
  s.begin(SINGLE, open.id);
  assert.equal(s.open(SINGLE)?.beganAt, "2026-11-29T19:01:00.000Z");
  s.end(SINGLE, open.id, "done");
  assert.equal(s.open(SINGLE), undefined);
});

test("present: checked in within the window, not counting anyone kept out", () => {
  const { s, tick } = setup();
  const open = s.start(SINGLE, "{}");
  s.markPresent(SINGLE, open.id, ada);
  s.markPresent(SINGLE, open.id, bo);
  assert.deepEqual(s.present(SINGLE, open.id).sort(), [ada, bo]);
  s.setMember(SINGLE, open.id, bo, "removed");
  assert.deepEqual(s.present(SINGLE, open.id), [ada]);
  assert.equal(s.isRemoved(SINGLE, open.id, bo), true);
  tick(PRESENCE_MS + 1);
  assert.deepEqual(s.present(SINGLE, open.id), []);
  s.setMember(SINGLE, open.id, ada, "gm");
  assert.deepEqual(s.playedByGm(SINGLE, open.id), [ada]);
});

test("log: lines go to the running session at the game time; with none running, nowhere", () => {
  const { s } = setup(12);
  s.log(SINGLE, "Before anything: dropped.");
  const open = s.start(SINGLE, "{}");
  s.log(SINGLE, "The door creaks.");
  assert.deepEqual(s.events(SINGLE, open.id), [{ sessionId: open.id, gameTime: 12, text: "The door creaks." }]);
});
