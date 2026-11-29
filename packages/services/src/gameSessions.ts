import type { GameSession, SessionEvent, SessionId, SessionMember, UserId } from "@tew/domain";
import type { CampaignScope } from "./scope.ts";

/**
 * A campaign's game nights, as stored: opening, beginning and ending them, who the GM plays or left out, who's here, and
 * the log. Times are passed in (the service reads the clocks), so any implementation behaves the same.
 * Contract: contracts/gameSessions.ts.
 */
export interface GameSessionRepository {
  /** The campaign's sessions, most recent first, numbered from 1 in the order they were opened. */
  sessions(scope: CampaignScope): GameSession[];
  session(scope: CampaignScope, id: SessionId): GameSession | undefined;
  /** The session not yet ended, if there is one (the most recent). */
  open(scope: CampaignScope): GameSession | undefined;
  /** Opens a session (in its lobby until it begins). */
  start(scope: CampaignScope, at: { startedAt: string; gameTime: number; startState: string }): GameSession;
  /** Play begins: the lobby closes. Beginning again keeps the first time. */
  begin(scope: CampaignScope, id: SessionId, at: string): void;
  end(scope: CampaignScope, id: SessionId, at: string, summary: string): void;

  /** Players the GM plays for ("gm") or left out ("removed"). */
  members(scope: CampaignScope, id: SessionId): SessionMember[];
  /** Sets a player's part in a session, or (null) clears it. */
  setMember(scope: CampaignScope, id: SessionId, userId: UserId, status: SessionMember["status"] | null): void;
  /** A player's page checked in at this time (ms). */
  markPresent(scope: CampaignScope, id: SessionId, userId: UserId, atMs: number): void;
  /** Players who checked in after this time (ms). */
  presentSince(scope: CampaignScope, id: SessionId, sinceMs: number): UserId[];

  /** Adds a line to a session's log. */
  addEvent(scope: CampaignScope, id: SessionId, event: { gameTime: number; text: string }): void;
  /** A session's log, in the order it was written. */
  events(scope: CampaignScope, id: SessionId): SessionEvent[];
}
