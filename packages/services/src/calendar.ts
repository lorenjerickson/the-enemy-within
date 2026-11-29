import type { Timer } from "@tew/domain";
import type { CampaignScope } from "./scope.ts";

/** A timer as it's saved: the campaign comes from the scope. */
export type TimerSpec = Omit<Timer, "campaignId">;

/**
 * A campaign's clock and timers, as stored (the calendar service, A3, holds the rules over them).
 * Contract: contracts/calendar.ts; SQLite: apps/web/lib/db/calendarRepository.ts.
 */
export interface CalendarRepository {
  /** Game minutes since the campaign began (0 if it never moved). */
  gameTime(scope: CampaignScope): number;
  /** Sets the clock; it never goes below 0. */
  setGameTime(scope: CampaignScope, minutes: number): void;
  /** The campaign's timers, by name. */
  timers(scope: CampaignScope): Timer[];
  /** Replaces all the campaign's timers (scripts load them all, change them and save them back). */
  saveTimers(scope: CampaignScope, timers: TimerSpec[]): void;
}

/** Game minutes kept to a millionth, so a round's 0.1-minute steps add up exactly. */
const exact = (minutes: number) => Math.round(minutes * 1e6) / 1e6;

/** A campaign's clock and timers: what play and scripts do with game time. */
export interface CalendarService {
  /** Game minutes since the campaign began. */
  now(scope: CampaignScope): number;
  /** Moves the clock on (a round, the GM passing time) and returns the new time. */
  advance(scope: CampaignScope, minutes: number): number;
  /** When something lasting this many minutes from now ends (an improvisation, a hazard's duration). */
  later(scope: CampaignScope, minutes: number): number;
  /** Sets the clock outright (scripts); never below 0. */
  setTime(scope: CampaignScope, minutes: number): void;
  timers(scope: CampaignScope): Timer[];
  /** Replaces all the campaign's timers (scripts). */
  saveTimers(scope: CampaignScope, timers: TimerSpec[]): void;
}

export function calendarService(repo: CalendarRepository): CalendarService {
  return {
    now: (scope) => repo.gameTime(scope),
    advance(scope, minutes) {
      const to = Math.max(0, exact(repo.gameTime(scope) + minutes));
      repo.setGameTime(scope, to);
      return to;
    },
    later: (scope, minutes) => exact(repo.gameTime(scope) + minutes),
    setTime: (scope, minutes) => repo.setGameTime(scope, minutes),
    timers: (scope) => repo.timers(scope),
    saveTimers: (scope, timers) => repo.saveTimers(scope, timers),
  };
}
