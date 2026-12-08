import { db } from "@/lib/db/connection";
import { getGameTime } from "@/lib/db/calendar";
import type { RunScope } from "@tew/services/scope";
import "@/lib/db/runState"; // its run_id columns

export interface GameSession {
  id: number;
  number: number; // 1 for the first session
  started_at: string;
  game_time: number;
  began_at: string | null; // null while it's in its lobby
  ended_at: string | null; // null while it's running
  start_state: string | null;
  summary: string | null;
}

/** A run's sessions (P5b-7d-1), most recent first, numbered from 1 within the run. */
export function listGameSessions(run: RunScope): GameSession[] {
  return db
    .prepare<[number], GameSession>(
      "SELECT id, started_at, game_time, began_at, ended_at, start_state, summary, ROW_NUMBER() OVER (ORDER BY id) AS number FROM game_sessions WHERE run_id = ? ORDER BY id DESC"
    )
    .all(run.runId);
}

/** The run's session being played, if one is running. */
export function getOpenGameSession(run: RunScope): GameSession | undefined {
  return listGameSessions(run).find((s) => !s.ended_at);
}

/** The GM begins play: the lobby closes. */
export function beginGameSession(run: RunScope, id: number): void {
  db.prepare<[string, number, number]>("UPDATE game_sessions SET began_at = COALESCE(began_at, ?) WHERE id = ? AND run_id = ?").run(new Date().toISOString(), id, run.runId);
}

/** A player's page checking in: they're present. */
export function markPresent(run: RunScope, sessionId: number, userId: number, atMs = Date.now()): void {
  db.prepare<[number, number, number, number]>(
    "INSERT INTO session_presence (run_id, session_id, user_id, last_seen) VALUES (?, ?, ?, ?) ON CONFLICT (session_id, user_id) DO UPDATE SET last_seen = excluded.last_seen"
  ).run(run.runId, sessionId, userId, atMs);
}

export function sessionMembers(run: RunScope, sessionId: number): { user_id: number; status: "gm" | "removed" }[] {
  return db.prepare<[number, number], { user_id: number; status: "gm" | "removed" }>("SELECT user_id, status FROM session_members WHERE session_id = ? AND run_id = ?").all(sessionId, run.runId);
}

/** The GM adds a player to the session to play for them ("gm"), keeps one out ("removed"), or undoes either (null). */
export function setSessionMember(run: RunScope, sessionId: number, userId: number, status: "gm" | "removed" | null): void {
  if (status === null) db.prepare<[number, number]>("DELETE FROM session_members WHERE session_id = ? AND user_id = ?").run(sessionId, userId);
  else db.prepare("INSERT INTO session_members (run_id, session_id, user_id, status) VALUES (?, ?, ?, ?) ON CONFLICT (session_id, user_id) DO UPDATE SET status = excluded.status").run(run.runId, sessionId, userId, status);
}

export function addSessionEvent(run: RunScope, sessionId: number, gameTime: number, text: string): void {
  db.prepare<[number, number, number, string]>("INSERT INTO session_events (run_id, session_id, game_time, text) VALUES (?, ?, ?, ?)").run(run.runId, sessionId, gameTime, text);
}

/** One of the run's sessions (another run's isn't found). */
export function getGameSession(run: RunScope, id: number): GameSession | undefined {
  return listGameSessions(run).find((s) => s.id === id);
}

/** Starts a session of the run, at a game time, with a snapshot of the game state. Returns its id. */
export function startGameSession(run: RunScope, at: { startedAt: string; gameTime: number; startState: string }): number {
  return Number(
    db.prepare<[number, string, number, string]>("INSERT INTO game_sessions (run_id, started_at, game_time, start_state) VALUES (?, ?, ?, ?)")
      .run(run.runId, at.startedAt, at.gameTime, at.startState).lastInsertRowid
  );
}
