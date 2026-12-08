import type { GameSession, SessionEvent, SessionId, SessionMember, UserId } from "@tew/domain";
import type { GameSessionRepository } from "@tew/services/gameSessions";
import type { RunScope } from "@tew/services/scope";
import { knownRun } from "@/lib/db/worldsRepository";
import { db } from "@/lib/db/connection";
import { addSessionEvent, getGameSession, listGameSessions, markPresent, sessionMembers, setSessionMember, startGameSession, type GameSession as Row } from "@/lib/db/sessions";

/** A run's game sessions in SQLite (P5b-7d-1); a session's members, presence and events name its run too. */
const toSession = (scope: RunScope, r: Row): GameSession => ({
  id: r.id as SessionId, campaignId: scope.campaignId, number: r.number, startedAt: r.started_at, gameTime: r.game_time,
  beganAt: r.began_at, endedAt: r.ended_at, startState: r.start_state, summary: r.summary,
});

export const sqliteGameSessions: GameSessionRepository = {
  sessions(scope) { knownRun(scope); return listGameSessions(scope).map((r) => toSession(scope, r)); },
  session(scope, id) { knownRun(scope); const r = getGameSession(scope, id); return r && toSession(scope, r); },
  open(scope) { knownRun(scope); const r = listGameSessions(scope).find((s) => !s.ended_at); return r && toSession(scope, r); },
  start(scope, at) {
    knownRun(scope);
    return toSession(scope, getGameSession(scope, startGameSession(scope, at))!);
  },
  begin(scope, id, at) {
    knownRun(scope);
    db.prepare<[string, number, number]>("UPDATE game_sessions SET began_at = COALESCE(began_at, ?) WHERE id = ? AND run_id = ?").run(at, id, scope.runId);
  },
  end(scope, id, at, summary) {
    knownRun(scope);
    db.prepare<[string, string, number, number]>("UPDATE game_sessions SET ended_at = ?, summary = ? WHERE id = ? AND run_id = ?").run(at, summary, id, scope.runId);
  },
  members(scope, id) {
    knownRun(scope);
    return sessionMembers(scope, id).map((m): SessionMember => ({ sessionId: id, userId: m.user_id as UserId, status: m.status }));
  },
  setMember(scope, id, userId, status) { knownRun(scope); setSessionMember(scope, id, userId, status); },
  markPresent(scope, id, userId, atMs) {
    knownRun(scope);
    markPresent(scope, id, userId, atMs);
  },
  presentSince(scope, id, sinceMs) {
    knownRun(scope);
    return db.prepare<[number, number, number], { user_id: number }>("SELECT user_id FROM session_presence WHERE session_id = ? AND run_id = ? AND last_seen > ?")
      .all(id, scope.runId, sinceMs).map((r) => r.user_id as UserId);
  },
  addEvent(scope, id, e) {
    knownRun(scope);
    addSessionEvent(scope, id, e.gameTime, e.text);
  },
  events(scope, id) {
    knownRun(scope);
    return db.prepare<[number, number], { game_time: number; text: string }>("SELECT game_time, text FROM session_events WHERE session_id = ? AND run_id = ? ORDER BY id")
      .all(id, scope.runId).map((r): SessionEvent => ({ sessionId: id, gameTime: r.game_time, text: r.text }));
  },
};
