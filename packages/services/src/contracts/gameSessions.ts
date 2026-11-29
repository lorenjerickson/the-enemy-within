import { test } from "node:test";
import assert from "node:assert/strict";
import type { UserId } from "@tew/domain";
import type { GameSessionRepository } from "../gameSessions.ts";
import type { CampaignScope } from "../scope.ts";

/**
 * What every GameSessionRepository must do. Give it a repository whose campaign has no sessions yet, and two users who
 * exist (members and presence refer to them); each test ends the sessions it opens, so they don't depend on each other's.
 */
export function gameSessionsContract(name: string, repo: () => GameSessionRepository, scope: CampaignScope, players: () => [UserId, UserId]): void {

  test(`${name}: sessions are numbered as opened, listed most recent first; the open one is the one not ended`, () => {
    const r = repo(), before = r.sessions(scope).length;
    const a = r.start(scope, { startedAt: "2026-11-01T19:00:00.000Z", gameTime: 0, startState: "{}" });
    assert.deepEqual(a, {
      id: a.id, campaignId: scope.campaignId, number: before + 1, startedAt: "2026-11-01T19:00:00.000Z", gameTime: 0,
      beganAt: null, endedAt: null, startState: "{}", summary: null,
    });
    assert.deepEqual(r.open(scope), a);
    r.end(scope, a.id, "2026-11-01T22:00:00.000Z", "They found the cellar.");
    assert.equal(r.open(scope), undefined);
    const b = r.start(scope, { startedAt: "2026-11-08T19:00:00.000Z", gameTime: 240, startState: "{}" });
    assert.equal(b.number, before + 2);
    assert.deepEqual(r.sessions(scope).slice(0, 2).map((s) => s.id), [b.id, a.id]);
    assert.deepEqual(r.session(scope, a.id), { ...a, endedAt: "2026-11-01T22:00:00.000Z", summary: "They found the cellar." });
    r.end(scope, b.id, "2026-11-08T22:00:00.000Z", "");
  });

  test(`${name}: beginning closes the lobby, and beginning again keeps the first time`, () => {
    const r = repo();
    const s = r.start(scope, { startedAt: "2026-11-15T19:00:00.000Z", gameTime: 0, startState: "{}" });
    r.begin(scope, s.id, "2026-11-15T19:10:00.000Z");
    r.begin(scope, s.id, "2026-11-15T19:30:00.000Z");
    assert.equal(r.session(scope, s.id)?.beganAt, "2026-11-15T19:10:00.000Z");
    r.end(scope, s.id, "2026-11-15T22:00:00.000Z", "");
  });

  test(`${name}: members are set, changed and cleared per player`, () => {
    const r = repo(), [ada, bo] = players();
    const s = r.start(scope, { startedAt: "2026-11-22T19:00:00.000Z", gameTime: 0, startState: "{}" });
    r.setMember(scope, s.id, ada, "gm");
    r.setMember(scope, s.id, bo, "removed");
    r.setMember(scope, s.id, ada, "removed");
    const byUser = (m: { userId: number }[]) => [...m].sort((x, y) => x.userId - y.userId);
    assert.deepEqual(byUser(r.members(scope, s.id)), [
      { sessionId: s.id, userId: ada, status: "removed" }, { sessionId: s.id, userId: bo, status: "removed" },
    ]);
    r.setMember(scope, s.id, bo, null);
    assert.deepEqual(r.members(scope, s.id), [{ sessionId: s.id, userId: ada, status: "removed" }]);
    r.end(scope, s.id, "2026-11-22T22:00:00.000Z", "");
  });

  test(`${name}: presence keeps each player's latest check-in`, () => {
    const r = repo(), [ada, bo] = players();
    const s = r.start(scope, { startedAt: "2026-11-29T19:00:00.000Z", gameTime: 0, startState: "{}" });
    r.markPresent(scope, s.id, ada, 1_000);
    r.markPresent(scope, s.id, bo, 2_000);
    r.markPresent(scope, s.id, ada, 5_000);
    assert.deepEqual(r.presentSince(scope, s.id, 3_000), [ada]);
    assert.deepEqual([...r.presentSince(scope, s.id, 0)].sort(), [ada, bo]);
    r.end(scope, s.id, "2026-11-29T22:00:00.000Z", "");
  });

  test(`${name}: the log keeps its lines in order, each with its game time`, () => {
    const r = repo();
    const s = r.start(scope, { startedAt: "2026-12-06T19:00:00.000Z", gameTime: 10, startState: "{}" });
    r.addEvent(scope, s.id, { gameTime: 10, text: "The door creaks open." });
    r.addEvent(scope, s.id, { gameTime: 10.1, text: "A rat bites Ada." });
    assert.deepEqual(r.events(scope, s.id), [
      { sessionId: s.id, gameTime: 10, text: "The door creaks open." },
      { sessionId: s.id, gameTime: 10.1, text: "A rat bites Ada." },
    ]);
    r.end(scope, s.id, "2026-12-06T22:00:00.000Z", "");
  });
}
