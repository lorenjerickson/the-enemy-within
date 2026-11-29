import type { GameSession, SessionEvent, SessionId, SessionMember, UserId } from "@tew/domain";
import type { GameSessionRepository } from "@tew/services/gameSessions";
import { assertSingle, type CampaignScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { getGameSession, listGameSessions, sessionMembers, setSessionMember, type GameSession as Row } from "@/lib/db/sessions";

/** Game sessions in SQLite: today's one campaign (any other scope is refused until Phase 5). */
const toSession = (scope: CampaignScope, r: Row): GameSession => ({
  id: r.id as SessionId, campaignId: scope.campaignId, number: r.number, startedAt: r.started_at, gameTime: r.game_time,
  beganAt: r.began_at, endedAt: r.ended_at, startState: r.start_state, summary: r.summary,
});

export const sqliteGameSessions: GameSessionRepository = {
  sessions(scope) { assertSingle(scope); return listGameSessions().map((r) => toSession(scope, r)); },
  session(scope, id) { assertSingle(scope); const r = getGameSession(id); return r && toSession(scope, r); },
  open(scope) { assertSingle(scope); const r = listGameSessions().find((s) => !s.ended_at); return r && toSession(scope, r); },
  start(scope, at) {
    assertSingle(scope);
    const id = Number(db.prepare<[string, number, string]>("INSERT INTO game_sessions (started_at, game_time, start_state) VALUES (?, ?, ?)")
      .run(at.startedAt, at.gameTime, at.startState).lastInsertRowid);
    return toSession(scope, getGameSession(id)!);
  },
  begin(scope, id, at) {
    assertSingle(scope);
    db.prepare<[string, number]>("UPDATE game_sessions SET began_at = COALESCE(began_at, ?) WHERE id = ?").run(at, id);
  },
  end(scope, id, at, summary) {
    assertSingle(scope);
    db.prepare<[string, string, number]>("UPDATE game_sessions SET ended_at = ?, summary = ? WHERE id = ?").run(at, summary, id);
  },
  members(scope, id) {
    assertSingle(scope);
    return sessionMembers(id).map((m): SessionMember => ({ sessionId: id, userId: m.user_id as UserId, status: m.status }));
  },
  setMember(scope, id, userId, status) { assertSingle(scope); setSessionMember(id, userId, status); },
  markPresent(scope, id, userId, atMs) {
    assertSingle(scope);
    db.prepare<[number, number, number]>(
      "INSERT INTO session_presence (session_id, user_id, last_seen) VALUES (?, ?, ?) ON CONFLICT (session_id, user_id) DO UPDATE SET last_seen = excluded.last_seen"
    ).run(id, userId, atMs);
  },
  presentSince(scope, id, sinceMs) {
    assertSingle(scope);
    return db.prepare<[number, number], { user_id: number }>("SELECT user_id FROM session_presence WHERE session_id = ? AND last_seen > ?")
      .all(id, sinceMs).map((r) => r.user_id as UserId);
  },
  addEvent(scope, id, e) {
    assertSingle(scope);
    db.prepare<[number, number, string]>("INSERT INTO session_events (session_id, game_time, text) VALUES (?, ?, ?)").run(id, e.gameTime, e.text);
  },
  events(scope, id) {
    assertSingle(scope);
    return db.prepare<[number], { game_time: number; text: string }>("SELECT game_time, text FROM session_events WHERE session_id = ? ORDER BY id")
      .all(id).map((r): SessionEvent => ({ sessionId: id, gameTime: r.game_time, text: r.text }));
  },
};
