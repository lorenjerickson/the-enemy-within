import { test } from "node:test";
import assert from "node:assert/strict";
import type { RunId, SessionId, UserId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteCalendar } from "@/lib/db/calendarRepository";
import { sqliteGameSessions } from "@/lib/db/gameSessionsRepository";
import { sqliteScriptState } from "@/lib/db/scriptStateRepository";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { RUN } from "../db/seed";

test("two runs of a campaign keep their own clock, timers, variables, script triggers and sessions", () => {
  const two = { ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, 'Run 2')").run().lastInsertRowid) as RunId } as RunScope;
  const ada = sqliteUsers.create({ name: "Ada", username: "ada-rc", contact: null, roles: ["player"] }, "pw").id as UserId;

  sqliteCalendar.setGameTime(RUN, 600);
  sqliteCalendar.setGameTime(two, 30);
  assert.deepEqual([sqliteCalendar.gameTime(RUN), sqliteCalendar.gameTime(two)], [600, 30]);

  sqliteCalendar.saveTimers(RUN, [{ name: "siege", started: 0, duration: 60 }]);
  sqliteCalendar.saveTimers(two, [{ name: "siege", started: 10, duration: null }]); // the same name in another run is another timer
  assert.deepEqual([sqliteCalendar.timers(RUN).map((t) => t.started), sqliteCalendar.timers(two).map((t) => t.started)], [[0], [10]]);

  sqliteScriptState.saveVars(RUN, { gate: "open" });
  sqliteScriptState.saveVars(two, { gate: "shut", torches: 3 });
  assert.deepEqual([sqliteScriptState.vars(RUN), sqliteScriptState.vars(two)], [{ gate: "open" }, { gate: "shut", torches: 3 }]);
  const t1 = sqliteScriptState.addTrigger(RUN, { prelude: [], condition: "true", action: "x", watches: {}, levelId: null, created: 0 });
  assert.deepEqual([sqliteScriptState.triggers(RUN).map((t) => t.id), sqliteScriptState.triggers(two)], [[t1], []]);
  sqliteScriptState.deleteTrigger(two, t1); // another run's id: nothing happens to it
  assert.equal(sqliteScriptState.triggers(RUN).length, 1);

  const s1 = sqliteGameSessions.start(RUN, { startedAt: "2026-12-08T00:00:00Z", gameTime: 600, startState: "{}" });
  const s2 = sqliteGameSessions.start(two, { startedAt: "2026-12-08T00:00:00Z", gameTime: 30, startState: "{}" });
  assert.deepEqual([s1.number, s2.number], [1, 1], "each run numbers its own sessions");
  assert.deepEqual([sqliteGameSessions.open(RUN)?.id, sqliteGameSessions.open(two)?.id], [s1.id, s2.id]);
  assert.equal(sqliteGameSessions.session(two, s1.id), undefined, "a run can't open another's session by its id");
  sqliteGameSessions.addEvent(RUN, s1.id, { gameTime: 600, text: "Gate opened" });
  sqliteGameSessions.markPresent(RUN, s1.id, ada, Date.now());
  sqliteGameSessions.setMember(RUN, s1.id, ada, "gm");
  assert.deepEqual(sqliteGameSessions.events(two, s1.id), [], "nor read its log");
  assert.deepEqual(sqliteGameSessions.presentSince(two, s1.id, 0), []);
  assert.deepEqual(sqliteGameSessions.members(two, s1.id), []);
  sqliteGameSessions.end(two, s1.id as SessionId, "2026-12-08T01:00:00Z", "nope");
  assert.equal(sqliteGameSessions.open(RUN)?.id, s1.id, "nor end it");
  assert.deepEqual(sqliteGameSessions.events(RUN, s1.id).map((e) => e.text), ["Gate opened"]);
});
