import type { GameSession, SessionEvent, SessionId, SessionMember, UserId } from "@tew/domain";
import type { CalendarService } from "./calendar.ts";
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

/** How long after a player's last check-in they still count as present. */
export const PRESENCE_MS = 15_000;

/** The wall clock (real time, not game time): passed in so tests can set it. */
export type Clock = { now(): Date };
export const systemClock: Clock = { now: () => new Date() };

/** A campaign's game nights: opening and running them, who's here, and the log. */
export interface GameSessionsService {
  sessions(scope: CampaignScope): GameSession[];
  session(scope: CampaignScope, id: SessionId): GameSession | undefined;
  /** The session being played, if one is running. */
  open(scope: CampaignScope): GameSession | undefined;
  /** Opens a session now, at the campaign's game time, with a snapshot of the game state. */
  start(scope: CampaignScope, startState: string): GameSession;
  /** The GM begins play: the lobby closes. */
  begin(scope: CampaignScope, id: SessionId): void;
  end(scope: CampaignScope, id: SessionId, summary: string): void;

  members(scope: CampaignScope, id: SessionId): SessionMember[];
  /** The GM plays for a player ("gm"), keeps one out ("removed"), or undoes either (null). */
  setMember(scope: CampaignScope, id: SessionId, userId: UserId, status: SessionMember["status"] | null): void;
  /** Players the GM plays for in this session. */
  playedByGm(scope: CampaignScope, id: SessionId): UserId[];
  /** Whether the GM kept this player out of the session. */
  isRemoved(scope: CampaignScope, id: SessionId, userId: UserId): boolean;
  /** A player's page checking in: they're present. */
  markPresent(scope: CampaignScope, id: SessionId, userId: UserId): void;
  /** Players present now (checked in within PRESENCE_MS), not counting anyone the GM kept out. */
  present(scope: CampaignScope, id: SessionId): UserId[];

  /** Notes something in the running session's log (if one is running), at the campaign's game time. */
  log(scope: CampaignScope, text: string): void;
  events(scope: CampaignScope, id: SessionId): SessionEvent[];
}

export function gameSessionsService(repo: GameSessionRepository, calendar: CalendarService, clock: Clock = systemClock): GameSessionsService {
  const withStatus = (scope: CampaignScope, id: SessionId, status: SessionMember["status"]) =>
    repo.members(scope, id).filter((m) => m.status === status).map((m) => m.userId);
  return {
    sessions: (scope) => repo.sessions(scope),
    session: (scope, id) => repo.session(scope, id),
    open: (scope) => repo.open(scope),
    start: (scope, startState) => repo.start(scope, { startedAt: clock.now().toISOString(), gameTime: calendar.now(scope), startState }),
    begin: (scope, id) => repo.begin(scope, id, clock.now().toISOString()),
    end: (scope, id, summary) => repo.end(scope, id, clock.now().toISOString(), summary),
    members: (scope, id) => repo.members(scope, id),
    setMember: (scope, id, userId, status) => repo.setMember(scope, id, userId, status),
    playedByGm: (scope, id) => withStatus(scope, id, "gm"),
    isRemoved: (scope, id, userId) => withStatus(scope, id, "removed").includes(userId),
    markPresent: (scope, id, userId) => repo.markPresent(scope, id, userId, clock.now().getTime()),
    present(scope, id) {
      const removed = new Set(withStatus(scope, id, "removed"));
      return repo.presentSince(scope, id, clock.now().getTime() - PRESENCE_MS).filter((u) => !removed.has(u));
    },
    log(scope, text) {
      const open = repo.open(scope);
      if (open) repo.addEvent(scope, open.id, { gameTime: calendar.now(scope), text });
    },
    events: (scope, id) => repo.events(scope, id),
  };
}
